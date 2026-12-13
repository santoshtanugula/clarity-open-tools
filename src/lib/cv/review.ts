/**
 * Runs the whole CV check on plain text: read the parts, score each line,
 * run the checks and work out the summary. Everything happens in memory, in
 * the browser, and nothing is kept once the page is closed.
 */
import {
  checkCv,
  overallSummary,
  scoreLines,
  type CheckItem,
  type Overall,
  type ScoredLine,
} from "./checks";
import { parseCv, type ParsedCv } from "./parse";

export interface CvReview {
  /** The text that was checked, kept so the job-fit check can look for words in it. */
  text: string;
  /** Page count when the CV came from a PDF, otherwise null. */
  pages: number | null;
  parsed: ParsedCv;
  /** Achievement lines with their scores, in the order they appear in the CV. */
  lines: ScoredLine[];
  checks: CheckItem[];
  overall: Overall;
}

export function reviewCv(text: string, pages: number | null, now: Date = new Date()): CvReview {
  const parsed = parseCv(text);
  const lines = scoreLines(parsed.achievements);
  return {
    text,
    pages,
    parsed,
    lines,
    checks: checkCv(parsed, pages, now),
    overall: overallSummary(lines, parsed),
  };
}
