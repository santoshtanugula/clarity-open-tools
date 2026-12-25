/**
 * How a whole CV reads at a glance, worked out from its line scores: one name for the pattern
 * in the lines, a page with every line marked, the strongest line and the one to fix first.
 *
 * Nothing here looks at the words again. Every statement comes from what lineScore found.
 */
import { MIN_LINES_FOR_SCORE, STRONG_LINE, type ScoredLine } from "./checks";
import type { CvReview } from "./review";

export type ReadingId =
  "proof" | "scorekeeper" | "quiet" | "storyteller" | "statistician" | "duties";

export interface Reading {
  id: ReadingId;
  /** Ends the sentence "Your CV reads like …". It describes the CV and never the person. */
  name: string;
  /** What the lines do, and what they leave out. */
  says: string;
}

const READINGS: Record<ReadingId, Omit<Reading, "id">> = {
  proof: { name: "a closing argument", says: "It says what was done, how much, and what changed." },
  scorekeeper: {
    name: "a scorekeeper",
    says: "Plenty of numbers. It rarely says what changed because of them.",
  },
  quiet: {
    name: "a quiet achiever",
    says: "It says what was done. It keeps quiet about how much, and what changed.",
  },
  storyteller: {
    name: "a storyteller",
    says: "It says what changed. It leaves out how much.",
  },
  statistician: {
    name: "a statistician",
    says: "The numbers are there. It is hard to see who did the work.",
  },
  duties: {
    name: "a job description",
    says: "It lists the duties. It hides what was done with them.",
  },
};

/** A pattern counts when at least half of the lines show it. */
const HALF = 0.5;

/** The pattern in these lines. Null when there are too few to call it a pattern. */
export function readingOf(lines: ScoredLine[]): Reading | null {
  if (lines.length < MIN_LINES_FOR_SCORE) return null;
  const most = (what: string) =>
    lines.filter((l) => l.has.includes(what)).length / lines.length >= HALF;
  const did = most("Starts with what you did");
  const numbers = most("Has a number");
  const changed = most("Says what changed");
  const id: ReadingId = !did
    ? numbers
      ? "statistician"
      : "duties"
    : changed
      ? numbers
        ? "proof"
        : "storyteller"
      : numbers
        ? "scorekeeper"
        : "quiet";
  return { id, ...READINGS[id] };
}

export type Mark = "strong" | "nearly" | "weak";
/** Below this, a line shows at most one thing a reader looks for. */
const NEARLY_LINE = 4;

export const markOf = (score: number): Mark =>
  score >= STRONG_LINE ? "strong" : score >= NEARLY_LINE ? "nearly" : "weak";

export interface PageLine {
  score: number;
  mark: Mark;
  /** How wide the line is drawn, from 0.4 to 1. A shape only: it gives no words away. */
  width: number;
  /** True for the first line of a job, so the page shows where each one starts. */
  opens: boolean;
}

/** About how many characters fill one printed line. */
const FULL_LINE = 90;

/** The CV as a page of marked lines, in the order they were written. */
export function pageOf({ lines, parsed }: Pick<CvReview, "lines" | "parsed">): PageLine[] {
  const firsts = new Set(parsed.roles.map((r) => r.bullets[0]).filter(Boolean));
  return lines.map((line, i) => ({
    score: line.score,
    mark: markOf(line.score),
    width: Math.round(Math.min(1, Math.max(0.4, line.text.length / FULL_LINE)) * 100) / 100,
    opens: i > 0 && firsts.has(line.text),
  }));
}

/** The strongest line and the one to fix first. On a tie, the earlier one: it is read first. */
export function bestAndFirst(lines: ScoredLine[]): { best: ScoredLine; first: ScoredLine } | null {
  const [one, ...rest] = lines;
  if (!one || rest.length === 0) return null;
  const best = rest.reduce((top, l) => (l.score > top.score ? l : top), one);
  const first = rest.reduce((low, l) => (l.score < low.score ? l : low), one);
  return best === first ? null : { best, first };
}
