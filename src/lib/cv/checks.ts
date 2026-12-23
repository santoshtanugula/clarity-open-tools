/**
 * The "Fix first" list and the overall summary for a CV.
 *
 * Each check is a fixed rule that either fires on the person's own text or
 * stays silent. Where a check quotes the CV, the quote is taken from the CV as
 * it was read. Where the reading itself may be at fault (a detail we could not
 * find, a date we could not read), the wording says "we could not find" rather
 * than "you did not write".
 */
import { lineScore, type LineScore } from "./line-score";
import { monthIndex, type CvRole, type ParsedCv } from "./parse";

export type CheckLevel = "fix" | "improve";

export interface CheckItem {
  id: string;
  level: CheckLevel;
  title: string;
  detail?: string;
  /** Up to three quotes from the CV that show where the problem is. */
  examples?: string[];
}

export const MAX_PAGES = 2;
/** About two printed lines of a CV. */
const LONG_LINE_CHARS = 230;
export const GAP_MONTHS = 6;

const WEAK_OPENER =
  /^(responsible for|responsibilities include|worked on|working on|involved in|part of|helped|assisted|handled|participated in|duties)/i;
const HAS_NUMBER =
  /\d|\b(one|two|three|four|five|six|seven|eight|nine|ten|dozen|hundred|thousand|million|billion|lakh|crore)\b/i;

/** True when a line opens with a duty ("Responsible for…") instead of something done. */
export const weakOpener = (text: string) => WEAK_OPENER.test(text.trim());

/** True when a line holds a figure: a digit or a number word. */
export const hasNumber = (text: string) => HAS_NUMBER.test(text);

const wordsOf = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .split(" ")
    .filter((w) => w.length > 2);

/** The share of the shorter line's words that also appear in the other line (0 to 1). */
export function overlap(a: string, b: string): number {
  const first = new Set(wordsOf(a));
  const second = new Set(wordsOf(b));
  if (!first.size || !second.size) return 0;
  let shared = 0;
  first.forEach((w) => {
    if (second.has(w)) shared++;
  });
  return shared / Math.min(first.size, second.size);
}

const STILL_HERE =
  /^(present|current|currently|now|till date|tilldate|to date|todate|till now|ongoing|date)$/i;
export const isCurrent = (end: string | undefined) => STILL_HERE.test((end ?? "").trim());

/** Verbs in their plain or -ing form, which read as present tense once a role has ended. */
const PRESENT_TENSE =
  /^(manage|lead|drive|own|handle|build|develop|deliver|oversee|run|support|coordinate|ensure|design|create|implement|maintain|prepare|monitor|work|partner|define|execute|establish|track|analy[sz]e|mentor|train|negotiate)s?\b|^\w{1,40}ing\b/i;

const clip = (text: string, max = 90) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const listed = (parts: string[]) => parts.join(", ").replace(/, ([^,]*)$/, " and $1");
const roleName = (role: CvRole) => role.heading || "A role";

/**
 * Runs every check on a CV that has been read. `pages` is the page count when
 * it is known (PDF files) and null when it is not (Word files and pasted text).
 * Things to fix come before things to improve.
 */
export function checkCv(cv: ParsedCv, pages: number | null, now: Date = new Date()): CheckItem[] {
  const items: CheckItem[] = [];
  const roles = cv.roles;
  const lines = cv.achievements.map((l) => l.trim()).filter(Boolean);

  if (pages !== null && pages > MAX_PAGES) {
    items.push({
      id: "length",
      level: "fix",
      title: `Your CV runs to ${pages} pages. Keep it to ${MAX_PAGES}.`,
      detail: "Cut older roles to 2 or 3 lines each, and drop lines that repeat.",
    });
  }

  const contact = cv.contact;
  const notFound = [
    contact.phone ? "" : "phone",
    contact.email ? "" : "email",
    contact.linkedin ? "" : "LinkedIn link",
    contact.city ? "" : "city",
  ].filter(Boolean);
  if (notFound.length) {
    const needsFix = !contact.phone || !contact.email;
    const linkNote =
      !contact.linkedin && contact.linkedinMentioned
        ? " We saw the word LinkedIn but no link. Write the link out in full, because a link hidden behind a word is often lost."
        : "";
    items.push({
      id: "contact",
      level: needsFix ? "fix" : "improve",
      title: `We could not find your ${listed(notFound)} at the top of your CV.`,
      detail: `Recruiters call before they email, and many filter by city. If it is there and we missed it, ignore this.${linkNote}`,
    });
  }

  if (!cv.hasSummary) {
    items.push({
      id: "summary",
      level: "improve",
      title: "Add a 2 to 3 line summary at the top.",
      detail: "Say who you are, your years and field, and the role you want next.",
    });
  }

  const weak = lines.filter(weakOpener);
  if (weak.length) {
    items.push({
      id: "weak",
      level: "fix",
      title: `${weak.length} ${plural(weak.length, "line starts", "lines start")} with a duty ("Responsible for", "Worked on").`,
      detail: "Start with what you did (Led, Built, Cut, Grew) and end with the result.",
      examples: weak.slice(0, 3).map((t) => clip(t)),
    });
  }

  if (lines.length >= 4) {
    const bare = lines.filter((l) => !hasNumber(l));
    if (bare.length / lines.length > 0.5) {
      items.push({
        id: "numbers",
        level: "improve",
        title: `${bare.length} of ${lines.length} lines have no number.`,
        detail:
          "Add how much, how many or by what %: revenue, cost, team size, clients, time saved.",
        examples: bare.slice(0, 3).map((t) => clip(t)),
      });
    }
  }

  const repeats = lines.filter((line, i) =>
    lines.slice(0, i).some((earlier) => overlap(earlier, line) >= 0.8),
  );
  if (repeats.length) {
    items.push({
      id: "repeats",
      level: "fix",
      title: `${repeats.length} ${plural(repeats.length, "line repeats", "lines repeat")} another one.`,
      detail: "Merge them into one stronger line.",
      examples: repeats.slice(0, 3).map((t) => clip(t)),
    });
  }

  const long = lines.filter((l) => l.length > LONG_LINE_CHARS);
  if (long.length) {
    items.push({
      id: "long",
      level: "improve",
      title: `${long.length} ${plural(long.length, "line is", "lines are")} longer than two lines.`,
      detail: "Keep each line to one idea, and two lines at most.",
      examples: long.slice(0, 2).map((t) => clip(t)),
    });
  }

  // Dates. A bare year ending a role counts as December, so that
  // "2015 - 2017" followed by "2018 - 2020" is not reported as a gap.
  const dated = roles.map((role) => ({
    role,
    start: monthIndex(role.startDate, now, "start"),
    end: monthIndex(role.endDate, now, "end"),
  }));

  const undated = dated.filter((d) => d.start === null);
  if (undated.length) {
    items.push({
      id: "undated",
      level: "fix",
      title: `${undated.length} ${plural(undated.length, "role has", "roles have")} no start date we could read.`,
      detail:
        "Write dates as month and year, such as Apr 2019 – Mar 2022. If this is not a separate role, ignore this.",
      examples: undated.slice(0, 3).map((d) => clip(roleName(d.role))),
    });
  }

  const backwards = dated.filter((d) => d.start !== null && d.end !== null && d.end < d.start);
  if (backwards.length) {
    items.push({
      id: "backwards",
      level: "fix",
      title: "An end date comes before its start date.",
      examples: backwards.slice(0, 3).map((d) => clip(roleName(d.role))),
    });
  }

  const first = dated[0];
  const firstCurrent = dated.findIndex((d) => isCurrent(d.role.endDate));
  const current = firstCurrent > 0 ? dated[firstCurrent] : undefined;
  if (
    first &&
    current &&
    first.start !== null &&
    current.start !== null &&
    current.start > first.start
  ) {
    items.push({
      id: "order",
      level: "fix",
      title: "Your current role is not listed first.",
      detail: "List roles newest first.",
      examples: [clip(roleName(current.role))],
    });
  }

  // Gaps: walk the roles from oldest to newest, remembering how far the
  // roles seen so far reach, so that overlapping roles never look like a gap.
  const spans = dated
    .filter(
      (d): d is typeof d & { start: number; end: number } =>
        d.start !== null && d.end !== null && d.end >= d.start,
    )
    .sort((a, b) => a.start - b.start);
  const gaps: string[] = [];
  let reach = spans[0];
  for (const span of spans.slice(1)) {
    if (!reach) break;
    const months = span.start - reach.end;
    if (months > GAP_MONTHS) {
      gaps.push(
        `${months} months between ${clip(roleName(reach.role), 60)} and ${clip(roleName(span.role), 60)}`,
      );
    }
    if (span.end > reach.end) reach = span;
  }
  if (gaps.length) {
    items.push({
      id: "gaps",
      level: "improve",
      title: `${gaps.length === 1 ? "A gap" : `${gaps.length} gaps`} of more than ${GAP_MONTHS} months between roles.`,
      detail: "Be ready to explain it, or add a line for what you did (study, a break, a project).",
      examples: gaps.slice(0, 3),
    });
  }

  const tense = dated
    .filter((d) => d.end !== null && !isCurrent(d.role.endDate))
    .flatMap((d) => d.role.bullets.filter((b) => PRESENT_TENSE.test(b.trim())));
  if (tense.length) {
    items.push({
      id: "tense",
      level: "improve",
      title: `${tense.length} ${plural(tense.length, "line", "lines")} in past roles ${plural(tense.length, "is", "are")} in present tense.`,
      detail: "Use past tense for roles you have left: Managed, Led, Built.",
      examples: tense.slice(0, 3).map((t) => clip(t)),
    });
  }

  return [...items.filter((i) => i.level === "fix"), ...items.filter((i) => i.level === "improve")];
}

// ---------------------------------------------------------------------------
// Line scores and the overall summary
// ---------------------------------------------------------------------------

export interface ScoredLine extends LineScore {
  text: string;
}

/** Scores every achievement line, keeping the order they appear in the CV. */
export function scoreLines(achievements: string[]): ScoredLine[] {
  return achievements.map((text) => ({ text, ...lineScore(text) }));
}

/** A line scoring this much or more is counted as strong. */
export const STRONG_LINE = 7;
/** Below this many lines an average would mislead, so none is shown. */
export const MIN_LINES_FOR_SCORE = 3;

export interface OverallScored {
  kind: "scored";
  /** The average line score, times 10 and rounded: a number out of 100. */
  score: number;
  label: "Average line strength";
  explanation: string;
  linesChecked: number;
  strongLines: number;
  headline: string;
  advice: string;
}

export interface OverallTooFew {
  kind: "too-few";
  linesChecked: number;
  headline: string;
  message: string;
}

export type Overall = OverallScored | OverallTooFew;

/** The six things a line is scored on, most useful first, as a gap that lines can share. */
const SHARED_GAPS: { startsWith: string; phrase: string }[] = [
  { startsWith: "Start with what you did", phrase: "do not start with what you did" },
  { startsWith: "Add a number", phrase: "have no number" },
  { startsWith: "Show before and after", phrase: "do not show a before and after" },
  { startsWith: "Say what changed", phrase: "do not say what changed because of the work" },
  { startsWith: "Say how many", phrase: "do not say how many people, users or stores" },
  { startsWith: "Say who it was for", phrase: "do not say who the work was for" },
];

export function overallSummary(lines: ScoredLine[], cv: ParsedCv): Overall {
  const count = lines.length;

  if (count < MIN_LINES_FOR_SCORE) {
    const roles = cv.roles.length;
    const headings = cv.sections.map((s) => s.heading).filter(Boolean);
    if (count === 0 && roles === 0) {
      return {
        kind: "too-few",
        linesChecked: 0,
        headline: "We could not find lines to score.",
        message:
          "We could not find any achievement lines or roles in this text. If your CV has them, paste the text with each achievement on its own line.",
      };
    }
    const found = `We found ${count} achievement ${plural(count, "line", "lines")} under ${roles} ${plural(roles, "role", "roles")}`;
    const sections = headings.length ? `, and these sections: ${headings.join(", ")}.` : ".";
    return {
      kind: "too-few",
      linesChecked: count,
      headline: "Too few lines for a fair number.",
      message: `${found}${sections} That is too few to give a fair number. If your CV has more, paste the text with each achievement on its own line.`,
    };
  }

  const total = lines.reduce((sum, line) => sum + line.score, 0);
  const score = Math.round((total / count) * 10);
  const strongLines = lines.filter((l) => l.score >= STRONG_LINE).length;

  const headline =
    score >= 70
      ? "Strong lines. Keep them this clear."
      : score >= 50
        ? "A good foundation. Make the impact clearer."
        : "The experience is there. The lines do not show it yet.";

  // Point at the most useful thing that more than half the lines lack.
  let advice =
    "Most lines already show what you did and how much. Work through the weakest lines below.";
  for (const gap of SHARED_GAPS) {
    const lacking = lines.filter((l) => l.missing.some((m) => m.startsWith(gap.startsWith))).length;
    if (lacking / count > 0.5) {
      advice = `${lacking} of ${count} lines ${gap.phrase}. Start there.`;
      break;
    }
  }

  return {
    kind: "scored",
    score,
    label: "Average line strength",
    explanation: `This is the average of your ${count} line scores, shown out of 100. Each line is scored out of 10 by the fixed rules listed under it.`,
    linesChecked: count,
    strongLines,
    headline,
    advice,
  };
}
