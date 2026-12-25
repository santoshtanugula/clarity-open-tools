/**
 * What the interviewer does after each answer: dig further, or move on. These rules run the
 * call on their own. When a person has connected their own AI, it chooses instead, and the
 * rules take over whenever it is slow, fails or says something we cannot use.
 */
import { analyseAnswer, countWords } from "@/lib/interview/delivery";
import type { AskedQuestion } from "@/lib/interview/useInterview";

import type { LiveLineId } from "./lines";

/** How the interviewer behaves. */
export type Manner = "friendly" | "quiet" | "tough";
/** A person's interview, or the automated first call many companies now use. */
export type Format = "person" | "screening";

export const MAX_FOLLOWUPS: Record<Manner, number> = { friendly: 2, quiet: 1, tough: 3 };
export const followupsFor = (manner: Manner, format: Format) =>
  format === "screening" ? 1 : MAX_FOLLOWUPS[manner];

/** The recording of each follow-up that nextQuestion() can choose, by its words. */
const FOLLOWUPS: Readonly<Record<string, LiveLineId>> = {
  "Can you give me one real example of that?": "live-example",
  "What was your own part in that?": "live-own-part",
  "So what did you do about it?": "live-did-what",
  "And what came of it?": "live-came-of-it",
  "What would you do differently now?": "live-differently",
  "Where have you used that lesson since?": "live-lesson-used",
  "What did you learn from it?": "live-learned",
  "How did you measure that result?": "live-measured",
  "How big was the difference?": "live-how-big",
};

const TOUGH: Partial<Record<LiveLineId, LiveLineId>> = {
  "live-example": "live-tough-example",
  "live-own-part": "live-tough-own-part",
  "live-came-of-it": "live-tough-came-of-it",
  "live-measured": "live-tough-measured",
};

/** Good to ask, but tiring to hear after every story. */
const ONCE_A_CALL: readonly LiveLineId[] = [
  "live-measured",
  "live-tough-measured",
  "live-how-big",
  "live-learned",
  "live-lesson-used",
  "live-more",
  "live-tough-sure",
];

export interface MoveRequest {
  question: AskedQuestion;
  /** The answer so far, with what was said to earlier follow-ups. */
  text: string;
  /** Follow-ups already asked about this question. */
  asked: readonly LiveLineId[];
  /** Follow-ups asked anywhere in this call. */
  askedInCall: readonly LiveLineId[];
  followupsLeft: number;
  manner: Manner;
}

/** The follow-up the rules would ask, or null to move on. */
export function followupByRules(request: MoveRequest): LiveLineId | null {
  const { question, text, asked, askedInCall, followupsLeft, manner } = request;
  if (followupsLeft <= 0) return null;
  const words = countWords(text);
  const choose = (id: LiveLineId): LiveLineId | null => {
    const line = (manner === "tough" && TOUGH[id]) || id;
    if (asked.includes(id) || asked.includes(line)) return null;
    if (ONCE_A_CALL.includes(line) && askedInCall.includes(line)) return null;
    return line;
  };
  if (question.style === "brief") return words < 4 ? choose("live-more") : null;
  if (words < 15) return choose("live-more");
  if (question.style === "explain") {
    // An introduction or a view needs an example only when it has nothing solid in it.
    const { number } = analyseAnswer(text, null, "explain");
    if (words < 45 && !number && !question.id.endsWith("-opener")) return choose("live-example");
    return manner === "tough" && asked.length === 0 ? choose("live-tough-sure") : null;
  }
  const next = analyseAnswer(text, null, "story").next;
  const line = next && FOLLOWUPS[next.text];
  return line ? choose(line) : null;
}

const BRIDGES: Record<Manner, readonly LiveLineId[]> = {
  friendly: ["live-on-clear", "live-on-thanks", "live-on-understood"],
  quiet: ["live-ack-okay"],
  tough: ["live-ack-right", "live-ack-okay"],
};

/** What she says before the next question. An automated call says nothing. */
export function bridgeFor(manner: Manner, format: Format, turn: number): LiveLineId | null {
  if (format === "screening") return null;
  const lines = BRIDGES[manner];
  return lines[turn % lines.length] ?? null;
}

/** The recorded follow-ups an AI may choose from, when it cannot speak its own words. */
export const PICKS: readonly LiveLineId[] = [
  ...new Set(Object.values(FOLLOWUPS)),
  "live-more",
  "live-hardest",
  "live-why-that-way",
  "live-disagreed",
  "live-first-step",
  "live-considered",
  "live-mattered",
  "live-connect-role",
];

// ── The length of a call ────────────────────────────────────────────────────────

export const LENGTHS = [
  { minutes: 5, questions: 3 },
  { minutes: 12, questions: 6 },
  { minutes: 25, questions: 10 },
] as const;
export type Minutes = (typeof LENGTHS)[number]["minutes"];

export const questionsFor = (minutes: number) =>
  LENGTHS.find((length) => length.minutes === minutes)?.questions ?? 6;
