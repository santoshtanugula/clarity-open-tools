/**
 * What the notes after a call say first: the one thing to fix, and what happened at each
 * question. Every line comes from the call itself or from a rule that fired on an answer.
 */
import { formatDuration, type InterviewReport } from "@/lib/interview/report";
import type { Level, Scorecard } from "@/lib/interview/scorecard";

import type { CallResult, Moment } from "./call";

export interface MomentNote {
  index: number;
  moment: Moment;
  /** What happened, in a few words. */
  title: string;
  level: Level | null;
  /** How long this question took, in seconds. */
  length: number;
}

export interface OneThing {
  index: number;
  title: string;
  text: string;
}

const followupsOf = (moment: Moment) =>
  moment.said.filter((said) => said.who === "her" && said.kind === "followup");

const titleOf = (moment: Moment, level: Level | null): string => {
  const followups = followupsOf(moment).length;
  if (moment.skipped || level === null) return "You left this one";
  if (followups === 0) return level >= 3 ? "Told in one go" : "She moved on";
  return followups === 1 ? "She had to ask once more" : `She had to ask ${followups} more times`;
};

export function momentNotes(result: CallResult, card: Scorecard): MomentNote[] {
  return result.moments.map((moment, index) => {
    const answer = card.answers.find((a) => a.index === index);
    const level = answer && !answer.skipped ? answer.level : null;
    return {
      index,
      moment,
      level,
      title: titleOf(moment, level),
      length: Math.max(1, moment.until - moment.at),
    };
  });
}

/** The weakest answer that was given, with the fix for it. Null when nothing needs fixing. */
export function oneThing(result: CallResult, card: Scorecard): OneThing | null {
  const weakest = [...card.answers]
    .filter((a) => !a.skipped && a.fix && a.level < 4)
    .sort((a, b) => a.score - b.score)[0];
  const moment = weakest && result.moments[weakest.index];
  if (!weakest?.fix || !moment) return null;
  const [first] = followupsOf(moment);
  return {
    index: weakest.index,
    title: weakest.fix,
    text: first
      ? `At ${formatClock(first.at)} she had to ask “${first.text}” Say it before she asks.`
      : `This was your answer to “${moment.question.text}”`,
  };
}

export const formatClock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

export const callSummary = (result: CallResult, { summary }: InterviewReport) =>
  [
    formatDuration(result.seconds),
    `${summary.answered} of ${result.moments.length} answered`,
    ...(result.early ? ["ended early"] : []),
  ].join(", ");
