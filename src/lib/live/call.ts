/**
 * The live interview: one spoken conversation from hello to goodbye.
 *
 * She speaks, then listens until the person has finished, then either picks up on what they
 * said or moves on. Nothing needs a tap. They can talk over her, ask her to repeat, take
 * time to think, skip a question or stop. No score is shown before the end.
 *
 * Everything it needs from the browser is passed in, so tests can play a whole interview in
 * no time. Words stay in memory, for as long as the page is open.
 */
import { countWords } from "@/lib/interview/delivery";
import { CLOSING_QUESTION, fillRole, type Question, type RoundId } from "@/lib/interview/questions";
import {
  recordingFor,
  type AskedQuestion,
  type RecordedAnswer,
} from "@/lib/interview/useInterview";
import { AI_LIMITS } from "@/lib/ai/types";

import type { Ears, Heard } from "./ears";
import {
  bridgeFor,
  followupByRules,
  followupsFor,
  PICKS,
  type Format,
  type Manner,
} from "./interviewer";
import { LIVE_LINES, liveLine, type LiveLineId, type SpokenLine } from "./lines";
import type { Mouth } from "./mouth";
import type { Brain, BrainMove } from "./own-brain";
import { intentOf, pauseNeeded } from "./turns";

export interface CallConfig {
  round: RoundId;
  role: string;
  manner: Manner;
  format: Format;
  minutes: number;
  questions: readonly Question[];
  /** True when this call goes back to one or more questions from the last one. */
  again?: boolean | undefined;
}

export interface CallAdapters {
  mouth: Mouth;
  /** Null when the person types their answers. */
  ears: Ears | null;
  /** The person's own AI, when they connected one. */
  brain: Brain | null;
  now: () => number;
}

export type CallPhase = "idle" | "speaking" | "listening" | "thinking" | "ended";

/** Something said in the call. `at` is in seconds from the start. */
export interface Said {
  who: "her" | "you";
  text: string;
  at: number;
  /** For her lines: a main question, or a follow-up that the answer left her to ask. */
  kind?: "question" | "followup" | undefined;
  ai?: boolean | undefined;
}

/** One question and everything that was said about it. */
export interface Moment {
  question: AskedQuestion;
  at: number;
  until: number;
  said: Said[];
  /** How often they asked to hear it again. */
  repeats: number;
  skipped: boolean;
}

export interface CallResult {
  answers: RecordedAnswer[];
  moments: Moment[];
  setup: { round: RoundId; role: string };
  seconds: number;
  /** True when the person ended it before the last question. */
  early: boolean;
}

export interface CallState {
  phase: CallPhase;
  /** A quiet word about what is happening, such as "Take your time". */
  hint: string | null;
  /** What she is saying, or said last. */
  line: string;
  /** The person's words so far in this turn. */
  words: string;
  talking: boolean;
  muted: boolean;
  typing: boolean;
  startedAt: number;
  /** The question being talked about, counting from 1. 0 before the first. */
  number: number;
  of: number;
  quote: AskedQuestion["quote"];
  result: CallResult | null;
}

const IDLE: CallState = {
  phase: "idle",
  hint: null,
  line: "",
  words: "",
  talking: false,
  muted: false,
  typing: false,
  startedAt: 0,
  number: 0,
  of: 0,
  quote: undefined,
  result: null,
};

export const TICK_MS = 100;
export const WAITS = {
  /** Silence after a question before the screen says there is no hurry. */
  hint: 5_000,
  /** Before she offers to ask it again. */
  offer: 12_000,
  /** After "let me think", before she says anything. */
  thinking: 30_000,
  /** The answer is late: a short "okay" keeps the line alive. */
  ack: 1_600,
  /** How long to wait for the last words to be written down. */
  lateWords: 9_000,
  /** Someone talks over her for this long before she stops. */
  interrupt: 350,
  /** How early the AI starts thinking, as a share of the pause that ends a turn. */
  early: 0.55,
} as const;

class Ended extends Error {}

type Hearing =
  | { why: "answer"; text: string; seconds: number | null }
  | { why: "silence" }
  /** She was talked over by a cough or a "mm-hm". */
  | { why: "nothing" };

const asked = (question: Question, role: string): AskedQuestion => ({
  id: question.id,
  text: fillRole(question.text, role),
  lookFor: question.lookFor,
  style: question.style,
  ...(question.quote ? { quote: question.quote } : {}),
});

export function createCall(config: CallConfig, adapters: CallAdapters) {
  const { mouth, brain, now } = adapters;
  let ears = adapters.ears;
  let state: CallState = {
    ...IDLE,
    typing: ears === null,
    of: config.questions.length,
  };
  const subscribers = new Set<() => void>();
  let over = false;
  let leaving = false;
  let typed: string | null = null;
  let doneTapped = false;
  let current: Moment | null = null;
  const answers: RecordedAnswer[] = [];
  const moments: Moment[] = [];
  const askedInCall: LiveLineId[] = [];

  const set = (changes: Partial<CallState>) => {
    const changed = (Object.keys(changes) as (keyof CallState)[]).some(
      (key) => changes[key] !== state[key],
    );
    if (!changed) return;
    state = { ...state, ...changes };
    for (const notify of subscribers) notify();
  };

  const seconds = () => Math.max(0, (now() - state.startedAt) / 1_000);
  const alive = () => {
    if (over || leaving) throw new Ended();
  };
  const tick = async () => {
    await new Promise((resolve) => setTimeout(resolve, TICK_MS));
    alive();
  };

  const note = (said: Omit<Said, "at">) => current?.said.push({ ...said, at: seconds() });

  // ── Speaking ──────────────────────────────────────────────────────────────────

  /**
   * Says the lines one after another. Stops at once when the person talks over her, and
   * returns true. What they said is then still there to be heard.
   */
  const say = async (
    lines: readonly (SpokenLine | null)[],
    { kind, keep = false }: { kind?: Said["kind"]; keep?: boolean } = {},
  ): Promise<boolean> => {
    if (!keep) ears?.mark();
    for (const line of lines) {
      if (!line) continue;
      alive();
      set({ phase: "speaking", line: line.text, hint: null, words: "", talking: false });
      note({ who: "her", text: line.text, kind, ai: line.ai });
      ears?.saying(line.text);
      let ended = false;
      const speaking = mouth.say(line).then(() => {
        ended = true;
      });
      let talkingSince: number | null = null;
      while (!ended) {
        await Promise.race([speaking, tick()]);
        alive();
        const heard = ears?.heard();
        const overHer = Boolean(
          !state.muted &&
          heard?.talking &&
          (ears?.kind === "own" || countWords(`${heard.words} ${heard.interim}`) >= 2),
        );
        talkingSince = overHer ? (talkingSince ?? now()) : null;
        if (
          typed !== null ||
          (!ended && talkingSince !== null && now() - talkingSince >= WAITS.interrupt)
        ) {
          mouth.stop();
          await speaking;
          ears?.saying(null);
          set({ hint: typed === null ? "Stopped for you" : null });
          return true;
        }
      }
      if (line.clip?.startsWith("blob:")) URL.revokeObjectURL(line.clip);
    }
    ears?.saying(null);
    // Someone who has already begun to answer is not cut off.
    if (!ears?.heard().talking) ears?.mark();
    return false;
  };

  const line = (id: LiveLineId) => liveLine(id);

  // ── Listening ─────────────────────────────────────────────────────────────────

  /** Waits until the person has finished speaking, or has said nothing for long enough. */
  const hear = async ({
    patience = WAITS.offer as number,
    hints = true,
    onPause,
  }: {
    patience?: number;
    hints?: boolean;
    /** Told what was said as soon as a pause looks like the end of the turn. */
    onPause?: ((text: string) => void) | undefined;
  } = {}): Promise<Hearing> => {
    const interrupted = state.hint === "Stopped for you";
    set({ phase: "listening", hint: interrupted ? "Go ahead" : null, words: "", talking: false });
    doneTapped = false;
    let from = now();
    let before = from;
    let speculated = "";
    const extra = config.manner === "quiet" ? 700 : 0;

    for (;;) {
      await tick();
      const time = now();
      // The phone was locked, or another app was in front. That was no silence.
      if (time - before > 3_000) from += time - before;
      before = time;

      if (typed !== null) {
        const text = typed;
        typed = null;
        set({ words: "" });
        return { why: "answer", text, seconds: null };
      }
      if (state.muted) {
        from = time;
        continue;
      }
      const heard: Heard | undefined = ears?.heard();
      if (!heard) {
        // Typing takes as long as it takes.
        set({ talking: false });
        if (time - from > WAITS.hint && hints) set({ hint: "Take your time" });
        continue;
      }
      const whole = [heard.words, heard.interim].filter(Boolean).join(" ");
      set({ words: whole, talking: heard.talking });

      if (heard.lastVoiceAt === null) {
        doneTapped = false;
        const quiet = time - from;
        if (quiet >= patience) return { why: "silence" };
        if (hints && quiet >= WAITS.hint) set({ hint: "Take your time" });
        continue;
      }
      set({ hint: null });
      const quiet = heard.talking && !doneTapped ? 0 : time - heard.lastVoiceAt;
      const needed = doneTapped ? 0 : pauseNeeded(whole, extra + (ears?.lagMs ?? 0));
      if (
        onPause &&
        heard.pending === 0 &&
        quiet >= needed * WAITS.early &&
        whole !== speculated &&
        countWords(whole) >= 12
      ) {
        speculated = whole;
        onPause(whole);
      }
      if (quiet < needed) continue;
      if ((heard.pending > 0 || heard.talking) && quiet < needed + WAITS.lateWords) {
        if (doneTapped) set({ phase: "thinking" });
        // The words are still on their way.
        if (heard.pending > 0) continue;
      }
      if (!whole) {
        // It was only a noise.
        ears?.mark();
        doneTapped = false;
        from = time;
        if (interrupted) return { why: "nothing" };
        continue;
      }
      const spoke = heard.lastVoiceAt - (heard.firstVoiceAt ?? heard.lastVoiceAt);
      return { why: "answer", text: whole, seconds: Math.max(1, spoke / 1_000) };
    }
  };

  // ── Deciding what to say next ─────────────────────────────────────────────────

  interface Thought {
    text: string;
    move: Promise<BrainMove | null>;
  }
  let thought: Thought | null = null;

  const think = (
    text: string,
    question: AskedQuestion,
    followupsLeft: number,
    task: "interview" | "their_question" = "interview",
  ): Thought | null => {
    if (!brain) return null;
    if (thought?.text === text) return thought;
    const said = (current?.said ?? []).map((s) => ({
      who: s.who === "her" ? ("you" as const) : ("candidate" as const),
      text: s.text.slice(0, AI_LIMITS.turnLine),
    }));
    const move = brain
      .decide({
        round: config.round,
        role: config.role.slice(0, AI_LIMITS.role),
        manner: config.manner,
        question: question.text,
        about: question.quote?.text.slice(0, AI_LIMITS.requirement),
        said: [
          ...said,
          { who: "candidate" as const, text: text.slice(0, AI_LIMITS.turnLine) },
        ].slice(-AI_LIMITS.turnLines),
        earlier: answers.slice(-4).map((a) => ({
          question: a.question.text,
          answer: a.text.slice(0, AI_LIMITS.turnEarlier),
        })),
        followupsLeft,
        task,
        picks: PICKS.map((id) => ({ id, text: LIVE_LINES[id] })),
      })
      .catch(() => null);
    thought = { text, move };
    return thought;
  };

  /** Waits for the AI. When it is slow, she says a short "okay" so the line does not go dead. */
  const settle = async (move: Promise<BrainMove | null>): Promise<BrainMove | null> => {
    set({ phase: "thinking", hint: null, talking: false });
    const from = now();
    let answer: { move: BrainMove | null } | null = null;
    void move.then((result) => {
      answer = { move: result };
    });
    let acked = config.format === "screening" || config.manner === "quiet";
    while (!answer) {
      await tick();
      if (!acked && !answer && now() - from >= WAITS.ack) {
        acked = true;
        await say([line("live-ack-okay")]);
        set({ phase: "thinking" });
      }
    }
    return (answer as { move: BrainMove | null }).move;
  };

  // ── One question ──────────────────────────────────────────────────────────────

  const ask = async (question: AskedQuestion, opening: readonly (SpokenLine | null)[]) => {
    const closing = question.id === CLOSING_QUESTION.id;
    const spokenQuestion: SpokenLine = closing
      ? line("live-your-turn")
      : { text: question.text, clip: recordingFor(question.id) };
    current = { question, at: seconds(), until: 0, said: [], repeats: 0, skipped: false };
    moments.push(current);
    const moment = current;
    set({ number: moments.length, quote: question.quote });

    const parts: { text: string; seconds: number | null }[] = [];
    const followups: LiveLineId[] = [];
    let count = 0;
    const limit = closing ? 0 : followupsFor(config.manner, config.format);
    let latest = spokenQuestion;
    let patience: number = WAITS.offer;
    let offered = false;
    let bridge: SpokenLine | null = null;
    thought = null;

    /** Keeps the answer up to date after every part, so that leaving halfway loses nothing. */
    const at = answers.length;
    const keep = () => {
      const timed = parts.every((part) => part.seconds !== null);
      answers[at] = {
        question,
        text: parts.map((part) => part.text).join(" "),
        seconds:
          timed && parts.length > 0
            ? parts.reduce((sum, part) => sum + (part.seconds ?? 0), 0)
            : null,
        ...(ears && !ears.hearsFillers ? { fillersUnknown: true as const } : {}),
      };
      moment.until = seconds();
    };
    keep();

    let interrupted = await say([...opening, spokenQuestion], { kind: "question" });
    for (;;) {
      const soFar = parts.map((part) => part.text).join(" ");
      const heard = await hear({
        patience,
        onPause: closing
          ? undefined
          : (text) => {
              if (intentOf(text) === null) think(text, question, limit - count);
            },
      });
      patience = WAITS.offer;
      const wasInterrupted = interrupted;
      interrupted = false;

      if (heard.why === "nothing") {
        interrupted = await say([latest]);
        continue;
      }
      if (heard.why === "silence") {
        if (parts.length > 0 || offered) {
          if (parts.length === 0) {
            moment.skipped = true;
            bridge = line("live-leave-it");
          }
          break;
        }
        offered = true;
        interrupted = await say([line("live-ask-again")]);
        continue;
      }

      const { text } = heard;
      const intent = intentOf(text);
      if (intent === "stop") {
        leaving = true;
        note({ who: "you", text });
        alive();
      }
      if (intent === "repeat" || (offered && intent === "yes" && parts.length === 0)) {
        note({ who: "you", text });
        moment.repeats += 1;
        interrupted = await say([line("live-of-course"), latest]);
        continue;
      }
      if (intent === "wait") {
        note({ who: "you", text });
        interrupted = await say([line("live-take-time")]);
        patience = WAITS.thinking;
        continue;
      }
      if (intent === "skip") {
        note({ who: "you", text });
        moment.skipped = parts.length === 0;
        bridge = line("live-skip");
        break;
      }
      // "Mm-hm" or "okay" while she was speaking: she stopped, so she says it again.
      if (wasInterrupted && intent === "yes" && !closing) {
        interrupted = await say([latest]);
        continue;
      }

      parts.push({ text, seconds: heard.seconds });
      keep();

      if (closing) {
        if (intent !== "no" && countWords(text) > 2) {
          const idea = think(text, question, 0, "their_question");
          note({ who: "you", text });
          const reply = idea ? await settle(idea.move) : null;
          await say([reply?.line ?? line("live-cannot-answer")]);
        } else note({ who: "you", text });
        break;
      }

      const left = timeLeft() < 25 ? 0 : limit - count;
      const idea = think(text, question, left);
      note({ who: "you", text });
      const move = idea ? await settle(idea.move) : null;
      thought = null;
      if (move?.move === "repeat" && moment.repeats < 3) {
        // It was no answer after all.
        parts.pop();
        keep();
        moment.repeats += 1;
        latest = move.line ?? latest;
        interrupted = await say([move.line ? null : line("live-of-course"), latest]);
        continue;
      }
      if (move?.move === "next") {
        bridge = move.line;
        break;
      }
      const whole = [soFar, text].filter(Boolean).join(" ");
      const id =
        move?.move === "ask"
          ? move.id
          : followupByRules({
              question,
              text: whole,
              asked: followups,
              askedInCall,
              followupsLeft: left,
              manner: config.manner,
            });
      const next = move?.move === "ask" && left > 0 ? move.line : id && left > 0 ? line(id) : null;
      if (!next) break;
      count += 1;
      if (id) {
        followups.push(id);
        askedInCall.push(id);
      }
      latest = next;
      offered = false;
      interrupted = await say([next], { kind: "followup" });
    }
    keep();
    current = null;
    return bridge;
  };

  const timeLeft = () => config.minutes * 60 - seconds();
  /** Room for one more question and answer. */
  const ROOM = 60;

  // ── The whole call ────────────────────────────────────────────────────────────

  const greet = async () => {
    const hello = config.again
      ? "live-hello-again"
      : config.format === "screening"
        ? "live-hello-screening"
        : "live-hello";
    await say([line(hello)]);
    let heard = await hear({ patience: 7_000, hints: false });
    if (heard.why === "silence" && ears) {
      await say([line("live-cannot-hear")]);
      set({ hint: "Can’t hear you? You can also type." });
      heard = await hear({ patience: 9_000, hints: false });
    }
    if (heard.why === "answer" && intentOf(heard.text) === "stop") leaving = true;
    alive();
  };

  const finish = (early: boolean) => {
    // A question that was only just asked when they left tells nothing.
    if (early && answers.length > 1 && !answers[answers.length - 1]?.text) {
      answers.pop();
      moments.pop();
    }
    const last = moments[moments.length - 1];
    if (last) last.until = Math.max(last.until, seconds());
    set({
      phase: "ended",
      hint: null,
      talking: false,
      result: {
        answers: [...answers],
        moments: [...moments],
        setup: { round: config.round, role: config.role },
        seconds: seconds(),
        early,
      },
    });
  };

  const close = () => {
    over = true;
    ears?.close();
    mouth.close();
  };

  const run = async () => {
    set({ startedAt: now() });
    const questions = config.questions.map((question) => asked(question, config.role));
    try {
      await greet();
      let bridge: SpokenLine | null = line("live-begin");
      for (const [i, question] of questions.entries()) {
        const closing = question.id === CLOSING_QUESTION.id;
        const isLast = i === questions.length - 1;
        // Out of time: go straight to their own questions, or to the goodbye.
        if (i > 0 && !closing && !config.again && timeLeft() < ROOM) continue;
        const rushed = i > 0 && !closing && !isLast && timeLeft() < ROOM * 2;
        const before: SpokenLine | null =
          bridge ?? toLine(bridgeFor(config.manner, config.format, i));
        bridge = await ask(question, [before, rushed ? line("live-last-one") : null]);
      }
      set({ quote: undefined });
      await say([bridge ?? null, line("live-bye")]);
      finish(false);
    } catch (error) {
      if (!(error instanceof Ended)) throw error;
      if (over) return;
      // They asked to stop. Say goodbye, then show what there is.
      leaving = false;
      mouth.stop();
      ears?.saying(null);
      set({ phase: "speaking", line: LIVE_LINES["live-bye-early"], hint: null });
      await mouth.say(line("live-bye-early"));
      if (!over) finish(true);
    } finally {
      if (state.phase === "ended") close();
    }
  };

  const toLine = (id: LiveLineId | null) => (id ? line(id) : null);

  return {
    getState: () => state,
    subscribe(notify: () => void) {
      subscribers.add(notify);
      return () => {
        subscribers.delete(notify);
      };
    },
    run,
    /** The recordings this call will need, the first ones first. */
    clips: () => callClips(config),
    level: () => ears?.level() ?? null,
    /** "I'm done": for a noisy room, where silence never comes. */
    done() {
      doneTapped = true;
    },
    submit(text: string) {
      if (text.trim()) typed = text.trim();
    },
    setMuted(muted: boolean) {
      ears?.mute(muted);
      set({ muted });
    },
    /** Changes how the person answers, such as when the microphone stops working. */
    setEars(next: Ears | null) {
      if (over || state.phase === "ended") {
        next?.close();
        return;
      }
      ears?.close();
      ears = next;
      ears?.mute(state.muted);
      if (state.phase === "speaking") ears?.saying(state.line);
      set({ typing: next === null });
    },
    /** Hangs up. The answers so far are kept. */
    leave() {
      leaving = true;
    },
    /** Leaves the page: everything stops and nothing is kept. */
    close,
  };
}

export type Call = ReturnType<typeof createCall>;

export function callClips(config: CallConfig): string[] {
  const ids: string[] = [
    config.again
      ? "live-hello-again"
      : config.format === "screening"
        ? "live-hello-screening"
        : "live-hello",
    "live-begin",
    ...config.questions.map((question) => question.id),
    ...Object.keys(LIVE_LINES).filter(
      (id) => !id.startsWith("live-hello") && (config.manner === "tough" || !/tough/.test(id)),
    ),
  ];
  return [...new Set(ids)].filter((id) => recordingFor(id)).map((id) => `/voice/${id}.mp3`);
}
