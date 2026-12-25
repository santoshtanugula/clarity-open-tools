/**
 * Turn-taking: when has a person finished, and what did they ask for? Pure rules, so that
 * they can be tested on written examples.
 */
import { countWords } from "@/lib/interview/delivery";

/** A sentence that stops on one of these has not finished: "I spoke to the vendor and…" */
const UNFINISHED =
  /(?:\b(?:and|but|so|or|because|then|the|a|an|to|of|with|for|my|our|their|his|her|that|which|who|was|were|is|are|i|we|um|uh|erm|like|in|on|at|from|by|if|when|also|basically|actually)|,)$/i;

export const PAUSE_MS = {
  /** After a finished sentence. People pause for about a second inside an answer. */
  finished: 1_800,
  /** After a few words: they are still getting going. */
  few: 2_600,
  /** In the middle of a sentence: they are looking for a word. */
  unfinished: 3_800,
} as const;

/** How long a silence means "I have finished", judged by what was said just before it. */
export function pauseNeeded(said: string, extraMs = 0): number {
  const text = said.trim();
  if (UNFINISHED.test(text)) return PAUSE_MS.unfinished + extraMs;
  // "Yes, I can hear you" and "Can you repeat that?" are whole turns, however short.
  if (intentOf(text) !== null) return 900 + extraMs;
  return (countWords(text) < 12 ? PAUSE_MS.few : PAUSE_MS.finished) + extraMs;
}

export type Intent = "repeat" | "wait" | "skip" | "stop" | "yes" | "no";

const REPEAT =
  /\b(?:(?:can|could|would|will) you (?:\w+ ){0,4}(?:again|once more)|(?:say|ask|tell me) (?:that|it|this|the question|me)?\s?(?:once )?(?:again|another way)|repeat|rephrase|pardon|come again|(?:did not|didn't|could not|couldn't|can't) (?:quite )?(?:hear|catch|get|understand) (?:you|that|it|the question)|what was the question|what do you mean|explain the question)\b/i;
const WAIT =
  /\b(?:let me think|(?:give|allow) me (?:a|one|some|two)?\s?(?:moment|second|seconds|minute|minutes|time)|(?:just )?(?:a|one) (?:moment|second|minute|sec)|hold on|need a (?:moment|minute|second))\b/i;
const SKIP =
  /\b(?:skip (?:this|that|it)|skip|pass on (?:this|that)|next question|(?:can|could|let's|shall) (?:we |us )?move on|no answer (?:to|for) (?:this|that))\b/i;
const STOP =
  /\b(?:(?:end|stop|finish|close) (?:the |this )?(?:interview|call|session)|(?:i )?(?:want|need) to stop)\b/i;
const YES =
  /^(?:(?:um|uh|oh|hi|hello|hey)[, ]+)*(?:yes|yeah|yep|yup|sure|okay|ok|please|of course|i am|i can|ready|all good|loud and clear|good (?:morning|afternoon|evening))\b/i;
const NO = /^(?:(?:um|uh|oh)[, ]+)*(?:no|nope|nah|not really|nothing)\b/i;

/** What a short remark asks the interviewer to do. Null for an answer. */
export function intentOf(said: string): Intent | null {
  const text = said.trim().replace(/[’‘]/g, "'");
  const words = countWords(text);
  // Longer than this, "let me think" is the start of an answer, not a request.
  if (words === 0 || words > 14) return null;
  if (STOP.test(text) && words <= 10) return "stop";
  if (REPEAT.test(text)) return "repeat";
  if (WAIT.test(text) && words <= 10) return "wait";
  if (SKIP.test(text) && words <= 10) return "skip";
  if (words <= 8 && NO.test(text)) return "no";
  if (words <= 8 && YES.test(text)) return "yes";
  return null;
}

const wordsOf = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/**
 * What the microphone heard, without the interviewer's own voice coming back out of the
 * speaker. Drops the words from the front that belong to what she was saying.
 */
export function withoutEcho(heard: string, saying: string): string {
  const said = new Set(wordsOf(saying));
  if (said.size === 0) return heard.trim();
  const tokens = heard.trim().split(/\s+/).filter(Boolean);
  let cut = 0;
  let misses = 0;
  let hits = 0;
  for (const [i, token] of tokens.entries()) {
    const word = wordsOf(token)[0];
    if (word && !said.has(word)) {
      misses += 1;
      // One misheard word inside the echo is common; two in a row is another person.
      if (misses >= 2) break;
    } else {
      misses = 0;
      hits += 1;
      cut = i + 1;
    }
  }
  // A stray "the" is no echo: leave the words alone unless a run of them matched.
  return (hits >= 3 || cut === tokens.length ? tokens.slice(cut) : tokens).join(" ");
}

// ── Hearing speech in the level of the microphone ───────────────────────────────

export const GATE = {
  /** Quieter than this is never speech, however quiet the room. */
  floor: 0.008,
  /** Speech is this many times louder than the room. */
  over: 3,
  /** While she is talking, some of her voice comes back in, so it takes more. */
  overWhileSpeaking: 6,
  floorWhileSpeaking: 0.03,
  /** This much sound in a row before it counts: a knock or a cough is shorter. */
  startMs: 120,
  /** This much quiet before a stretch of speech is closed. */
  endMs: 550,
} as const;

/** Tells speech from the room by its level. Fed one block of sound at a time. */
export function createGate() {
  let room = 0.004;
  let loudMs = 0;
  let quietMs = 0;
  let talking = false;
  return {
    get talking() {
      return talking;
    },
    /** `level` is the block's RMS, 0 to 1. Returns "start" or "end" when that has changed. */
    push(level: number, ms: number, speaking = false): "start" | "end" | null {
      const over = speaking
        ? Math.max(GATE.floorWhileSpeaking, room * GATE.overWhileSpeaking)
        : Math.max(GATE.floor, room * GATE.over);
      const loud = level > (talking ? over * 0.6 : over);
      if (!loud && !speaking) {
        // Follows the room slowly up and quickly down, so speech does not raise it.
        room += (level - room) * (level < room ? 0.2 : 0.02);
      } else if (loud && !speaking) {
        // A fan or traffic that never stops becomes the room after some seconds.
        room += (level - room) * 0.0015;
      }
      loudMs = loud ? loudMs + ms : 0;
      quietMs = loud ? 0 : quietMs + ms;
      if (!talking && loudMs >= GATE.startMs) {
        talking = true;
        return "start";
      }
      if (talking && quietMs >= GATE.endMs) {
        talking = false;
        return "end";
      }
      return null;
    },
  };
}
