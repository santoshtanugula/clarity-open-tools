/**
 * The person's own AI as the interviewer. After each pause it is given what was said, and
 * chooses to dig further or move on, in its own words. If it is slow, fails, or says
 * something unfit to be said, the call goes on with the recorded lines and the fixed rules.
 */
import type { OwnAi } from "@/lib/ai/own-ai";
import { runOwn } from "@/lib/ai/own-client";
import { speak } from "@/lib/ai/own-voice";
import type { AiErrorCode, Turn, TurnInput } from "@/lib/ai/types";
import { countWords } from "@/lib/interview/delivery";

import { isLiveLine, liveLine, type LiveLineId, type SpokenLine } from "./lines";

export type BrainMove =
  | { move: "ask"; line: SpokenLine; id: LiveLineId | null }
  /** Asks the same thing in simpler words. Without a line, the question is said again. */
  | { move: "repeat"; line: SpokenLine | null }
  | { move: "next"; line: SpokenLine | null };

export interface Brain {
  /** Null when the AI has nothing usable, so that the rules decide. */
  decide(input: TurnInput): Promise<BrainMove | null>;
}

/** For the whole turn, words and voice. Longer than this and the silence feels broken. */
export const THINK_MS = 7_000;

const PRAISE =
  /\b(?:great|excellent|impressive|fantastic|amazing|awesome|wonderful|brilliant|perfect|well done|good (?:answer|job|example|point|question)|love (?:that|it))\b/i;

/** Whether the AI's words can be said aloud by an interviewer. */
export function sayable(turn: Turn, task: TurnInput["task"]): boolean {
  const { say } = turn;
  const questions = say.match(/\?/g)?.length ?? 0;
  if (/[[\]{}<>*_#|]|https?:/.test(say) || PRAISE.test(say)) return false;
  if (task === "their_question") return questions === 0 && countWords(say) <= 45;
  if (turn.move !== "next")
    return questions === 1 && /\?["”']?$/.test(say) && countWords(say) <= 32;
  return questions === 0 && countWords(say) <= 18;
}

export function ownBrain(
  own: OwnAi & { key: string },
  {
    voice,
    onProblem,
    run = runOwn,
    say = speak,
  }: {
    /** True when the person switched the live voice on. Otherwise it only picks recorded lines. */
    voice: boolean;
    onProblem?: (code: AiErrorCode) => void;
    run?: typeof runOwn;
    say?: typeof speak;
  },
): Brain {
  let voiceWorks = voice;
  /** After two failures in a row the call stops asking, so that it is not slow every time. */
  let failures = 0;
  /** The same for a voice that keeps coming too late. */
  let lateVoices = 0;

  const spoken = async (text: string): Promise<SpokenLine | null> => {
    if (!voiceWorks) return null;
    const result = await say(own.key, text);
    if (result.ok) return { text, clip: URL.createObjectURL(result.value), ai: true };
    if (result.problem !== "failed") voiceWorks = false;
    return null;
  };

  return {
    async decide(input) {
      if (failures >= 2) return null;
      let timer: ReturnType<typeof setTimeout> | undefined;
      // One limit for everything: a second try, another free model and the voice all count.
      const late = new Promise<"late">((resolve) => {
        timer = setTimeout(() => resolve("late"), THINK_MS);
      });
      try {
        return await turnBy(late, input);
      } finally {
        clearTimeout(timer);
      }
    },
  };

  async function turnBy(late: Promise<"late">, input: TurnInput): Promise<BrainMove | null> {
    const result = await Promise.race([
      run("interview_turn", input, own, undefined, THINK_MS),
      late,
    ]);
    if (result === "late") {
      failures += 1;
      onProblem?.("failed");
      return null;
    }
    if (!result.ok) {
      failures += 1;
      onProblem?.(result.code);
      return null;
    }
    failures = 0;
    const turn = result.data;
    const move = input.followupsLeft > 0 || turn.move === "repeat" ? turn.move : "next";
    // A number it made up was taken out, which leaves a hole that cannot be said.
    const voiced =
      !result.adjusted && move === turn.move && sayable(turn, input.task)
        ? await Promise.race([spoken(turn.say), late])
        : null;
    if (voiced === "late") {
      lateVoices += 1;
      if (lateVoices >= 2) voiceWorks = false;
    } else if (voiced) lateVoices = 0;
    const ownWords = voiced === "late" ? null : voiced;
    if (move !== "ask") return { move, line: ownWords };
    const id = isLiveLine(turn.pick) && input.picks.some((p) => p.id === turn.pick);
    const pick = id ? (turn.pick as LiveLineId) : null;
    if (ownWords) return { move, line: ownWords, id: pick };
    return pick ? { move, line: liveLine(pick), id: pick } : null;
  }
}
