/**
 * Turns the recorded answers into the results shown on screen, and into plain text for
 * the "Copy my answers" button. Everything is worked out in the browser.
 */

import { analyseAnswer, summarise, type AnswerAnalysis, type OverallSummary } from "./delivery";
import { scorecardLines, type Scorecard } from "./scorecard";
import type { StoryPart } from "./structure";
import { fullQuestion } from "./questions";
import { quoteFeedback } from "./tailored";
import type { RecordedAnswer } from "./useInterview";

export interface ReportItem {
  answer: RecordedAnswer;
  analysis: AnswerAnalysis;
  /** How the answer compares with the CV line it was about, when a rule fired. */
  againstCv: ReturnType<typeof quoteFeedback>;
}

export interface InterviewReport {
  items: ReportItem[];
  summary: OverallSummary;
}

export function buildReport(answers: readonly RecordedAnswer[]): InterviewReport {
  const items = answers.map((answer) => ({
    answer,
    analysis: analyseAnswer(answer.text, answer.seconds, answer.question.style),
    againstCv: quoteFeedback(
      answer.question.quote,
      [answer.text, answer.followup?.text].filter(Boolean).join(" "),
    ),
  }));
  return { items, summary: summarise(items.map((item) => item.analysis)) };
}

/** "38 sec", "1 min", "3 min 12 sec". */
export function formatDuration(seconds: number): string {
  const whole = Math.round(seconds);
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  if (minutes === 0) return `${rest} sec`;
  return rest === 0 ? `${minutes} min` : `${minutes} min ${rest} sec`;
}

const fillerWords = (count: number) => `${count} filler ${count === 1 ? "word" : "words"}`;

/** One line of measurements for an answer, for the plain-text copy. */
export function measurements(analysis: AnswerAnalysis): string {
  if (analysis.seconds === null || analysis.wordsPerMinute === null) {
    return `Typed answer · ${analysis.words} words · ${fillerWords(analysis.fillerTotal)}`;
  }
  return [
    formatDuration(analysis.seconds),
    `${analysis.wordsPerMinute} words a minute`,
    fillerWords(analysis.fillerTotal),
  ].join(" · ");
}

export const PART_LABELS: Record<StoryPart, string> = {
  scene: "Background",
  action: "What you did",
  result: "What changed",
};
export const PARTS: readonly StoryPart[] = ["scene", "action", "result"];

/** "Background 22%, What you did 54%, What changed 24%". */
export const shapeAsText = (share: Record<StoryPart, number>) =>
  PARTS.map((part) => `${PART_LABELS[part]} ${share[part]}%`).join(", ");

/** The whole practice as plain text, for pasting into notes or a message. */
export function answersAsText(report: InterviewReport, card?: Scorecard): string {
  const lines = ["My mock interview practice (Clarity Open Tools)", ""];
  if (card) lines.push(...scorecardLines(card), "");
  report.items.forEach(({ answer, analysis, againstCv }, index) => {
    lines.push(`${index + 1}. ${fullQuestion(answer.question)}`);
    lines.push(`My answer: ${answer.text || "(no answer)"}`);
    if (answer.followup) {
      lines.push(`Follow-up: ${answer.followup.question}`);
      lines.push(`My answer: ${answer.followup.text || "(no answer)"}`);
    }
    if (analysis.words > 0) {
      lines.push(measurements(analysis));
      if (againstCv) lines.push(`- ${againstCv.text}`);
      for (const line of analysis.feedback) lines.push(`- ${line.text}`);
      if (analysis.shape) lines.push(`Shape: ${shapeAsText(analysis.shape.share)}`);
      if (analysis.next) lines.push(`They may ask next: ${analysis.next.text}`);
    }
    lines.push(`What a good answer contains: ${answer.question.lookFor}`);
    lines.push("");
  });
  return lines.join("\n").trimEnd() + "\n";
}
