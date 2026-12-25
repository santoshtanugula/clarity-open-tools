/**
 * The job's keywords, each marked by how it shows in the CV:
 *
 * - "same": the CV uses the job's own words.
 * - "close": the CV says it another way, or shows only part of it.
 * - "missing": the CV does not show it.
 *
 * It reads the same requirement lines as the job-fit check (fit.ts), keeps words that
 * belong together as one phrase ("demand forecasting"), and finds where each keyword sits
 * in the job post so the post itself can be coloured in. Like the fit check, it only knows
 * about words, so every result carries the CV line it came from, or says there is none.
 */
import {
  answeredByAnother,
  DEGREES,
  degreeShown,
  indexCv,
  jobHeading,
  termsOf,
  type FitAnalysis,
  type RequirementKind,
} from "./fit";
import {
  cvLines,
  NOT_SHOWN,
  partsOf,
  phrasePattern,
  phrasesShown,
  type KeywordStatus,
  type Shown,
} from "./phrases";
import { stem } from "./words";
import { TITLE_WORD } from "./lines";
import { stripBullet } from "./parse";
import { keyOf, nearSkill, showsSkill } from "./skills";

export type { KeywordStatus } from "./phrases";

export interface JobKeyword extends Shown {
  id: string;
  /** The keyword as the job post writes it. */
  text: string;
  /** "must" when any must-have line asks for it. */
  kind: RequirementKind;
  /** How many times the job post says it. */
  mentions: number;
  /** True when it is missing, but every line that asks for it is met by its other words. */
  inPart?: boolean;
}

/** A stretch of the job post: plain text, or one keyword. */
export interface JobPiece {
  text: string;
  keywordId: string | null;
}

export interface KeywordMatch {
  keywords: JobKeyword[];
  /** The whole job post, cut into pieces so the keywords can be coloured. */
  pieces: JobPiece[];
  counts: Record<KeywordStatus, number>;
}

const MAX_KEYWORDS = 40;
const MAX_JOB_CHARS = 60_000;

/** Marks every keyword of an analysed job post against the CV. */
export function matchKeywords(
  jobText: string,
  analysis: FitAnalysis,
  cvText: string,
): KeywordMatch {
  const job = jobText.slice(0, MAX_JOB_CHARS);
  const index = indexCv(cvText);
  const cv = cvLines(index.text);

  /** `askedBy` holds every line that asks for it, also when they spell it differently. */
  const byKey = new Map<
    string,
    JobKeyword & { pattern: RegExp; askedBy: FitAnalysis["requirements"] }
  >();
  const add = (
    key: string,
    words: string[],
    requirement: FitAnalysis["requirements"][number],
    shown: Shown,
  ) => {
    const { kind } = requirement;
    const known = byKey.get(key);
    if (known) {
      if (kind === "must") known.kind = "must";
      known.askedBy.push(requirement);
      return;
    }
    if (byKey.size >= MAX_KEYWORDS) return;
    byKey.set(key, {
      id: `k${byKey.size + 1}`,
      text: words.join(" "),
      kind,
      mentions: 0,
      ...shown,
      pattern: phrasePattern(words),
      askedBy: [requirement],
    });
  };

  const lineAt = (at: number) => {
    const start = index.text.lastIndexOf("\n", at) + 1;
    const end = index.text.indexOf("\n", at);
    return stripBullet(index.text.slice(start, end < 0 ? undefined : end).trim());
  };

  for (const requirement of analysis.requirements) {
    const terms = termsOf(requirement.text);
    for (const special of terms.specials) {
      if (answeredByAnother(special, index)) continue;
      const words = special.label.split(/\s+/);
      const literal = cv.find((l) => phrasePattern(words).test(l.text));
      let shown: Shown = NOT_SHOWN;
      const skill = special.skill && showsSkill(special.skill, index.skills);
      if (literal && (skill || !special.skill))
        shown = { status: "same", cvLine: literal.text, cvWords: [], lacking: [] };
      else if (special.degree && degreeShown(special.degree, index)) {
        // Its own line first. "A bachelor's degree" may be shown by any named degree.
        const line =
          cv.find((l) => l.text.search(special.degree!.pattern) >= 0) ??
          cv.find((l) =>
            DEGREES.some((d) => d.level !== "professional" && l.text.search(d.pattern) >= 0),
          );
        shown = { status: "same", cvLine: line?.text ?? null, cvWords: [], lacking: [] };
      } else if (skill) {
        const line = lineAt(skill.index);
        shown =
          keyOf(skill.said) === keyOf(special.label)
            ? { status: "same", cvLine: line, cvWords: [], lacking: [] }
            : { status: "close", cvLine: line, cvWords: [skill.said], lacking: [] };
      } else if (special.skill) {
        const near = nearSkill(special.skill, index.skills);
        if (near) shown = { ...NOT_SHOWN, near: near.said };
      } else if (special.synonym) {
        const pattern = special.synonym.shown;
        const line = cv.find((l) => pattern.test(l.text));
        const said = line && pattern.exec(line.text)?.[0]?.trim();
        if (line && said)
          shown = { status: "close", cvLine: line.text, cvWords: [said], lacking: [] };
      }
      if (special.orDegree) {
        const names = terms.specials.filter((s) => s.degree).map((s) => s.label);
        shown = { ...shown, oneOf: names };
      } else if (special.orElse) {
        const names = terms.specials.filter(
          (s) => s === special || (s.skill && special.orElse?.includes(s.skill)),
        );
        shown = { ...shown, oneOf: names.map((s) => s.label) };
      }
      const key =
        special.degree?.id ??
        special.skill?.id ??
        special.label.toLowerCase().replace(/[^a-z0-9&]/g, "");
      add(`special:${key}`, words, requirement, shown);
    }
    for (const phrase of phrasesShown(requirement.text, terms.rest, cv)) {
      const key = phrase.words.flatMap(partsOf).map(stem).join(" ");
      add(key, phrase.words, requirement, phrase.shown);
    }
  }

  // A line can be met while one phrase in it is not shown. That phrase is part of a must-have,
  // not a must-have the CV lacks.
  for (const keyword of byKey.values()) {
    if (keyword.status !== "missing") continue;
    const asking = keyword.askedBy.filter((r) => r.kind === keyword.kind);
    if (asking.every((r) => r.status === "met")) keyword.inPart = true;
  }

  // Where each keyword sits in the post. Longer keywords win where two overlap.
  const spots: { start: number; end: number; id: string }[] = [];
  for (const keyword of byKey.values()) {
    for (const m of job.matchAll(keyword.pattern)) {
      keyword.mentions += 1;
      spots.push({ start: m.index, end: m.index + m[0].length, id: keyword.id });
    }
  }
  spots.sort((a, b) => a.start - b.start || b.end - a.end);
  const pieces: JobPiece[] = [];
  let at = 0;
  for (const spot of spots) {
    if (spot.start < at) continue;
    if (spot.start > at) pieces.push({ text: job.slice(at, spot.start), keywordId: null });
    pieces.push({ text: job.slice(spot.start, spot.end), keywordId: spot.id });
    at = spot.end;
  }
  if (at < job.length) pieces.push({ text: job.slice(at), keywordId: null });

  const keywords = [...byKey.values()]
    .map(({ pattern: _pattern, askedBy: _askedBy, ...keyword }) => ({
      ...keyword,
      mentions: Math.max(1, keyword.mentions),
    }))
    .sort(
      (a, b) => Number(b.kind === "must") - Number(a.kind === "must") || b.mentions - a.mentions,
    );
  const counts: Record<KeywordStatus, number> = { same: 0, close: 0, missing: 0 };
  for (const keyword of keywords) counts[keyword.status] += 1;
  return { keywords, pieces, counts };
}

const listOf = (names: string[]) => {
  const quoted = names.map((n) => `“${n}”`);
  return `${quoted.slice(0, -1).join(", ")} or ${quoted[quoted.length - 1]}`;
};

/** One plain sentence on what the check saw, and what to do about it. */
export function keywordNote(keyword: JobKeyword): string {
  const { text, status, cvWords, lacking, oneOf, near, inPart } = keyword;
  const choice = oneOf && `The job asks for any one of ${listOf(oneOf)}, so one is enough.`;
  if (status === "same")
    return choice
      ? `Your CV uses the job’s own words. ${choice}`
      : "Your CV uses the job’s own words.";
  if (status === "missing" && near)
    return `“${text}” is not in your CV, but “${near}” is, and it does the same kind of work. Say in an interview how you would move across. Add “${text}” only if you have used it.`;
  if (status === "missing" && choice)
    return `“${text}” is not in your CV. ${choice} Add the one you have used.`;
  if (status === "missing" && inPart)
    return `Your CV shows the rest of this line, but not “${text}”. If you have done this, add it in the job’s words.`;
  if (status === "missing")
    return `“${text}” is not in your CV. If you have done this, add it in the job’s words. If not, get ready to be asked about it.`;
  const said = cvWords.map((w) => `“${w}”`).join(" and ");
  if (lacking.length)
    return `Your CV says ${said}, but not ${lacking.map((w) => `“${w}”`).join(" or ")}. If it is true for you, write “${text}”.`;
  return `Your CV says ${said}. The job says “${text}”. Use the job’s words if they are true for you.`;
}

export { TITLE_WORD } from "./lines";

// ---------------------------------------------------------------------------
// The job's title
// ---------------------------------------------------------------------------

const TITLE_LABEL =
  /^(?:job title|title|position|role|designation|job role)\s{0,2}[:–-]\s{0,3}(.{2,80})$/i;

/** The role title from the top of a job post, or "" when no line plainly states one. */
export function jobTitle(jobText: string): string {
  const lines = jobText
    .slice(0, 4_000)
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .slice(0, 6);
  const tidy = (line: string) => {
    const parts = line
      .replace(/^(?:urgent(?:ly)? |we(?:['’]| a)re )?hiring\b\s?[!:–-]{1,3}\s?(?:for )?/i, "")
      .split(/\s*(?:,|\||\(|\s[-–—]\s|\s@\s|\sat\s)\s*/i)
      .filter(Boolean);
    const first = parts[0] ?? "";
    // "Director, Operations": one bare word needs the part after it.
    const title = /\s/.test(first) || !parts[1] ? first : `${first}, ${parts[1]}`;
    return title.length <= 80 ? title : "";
  };
  for (const line of lines) {
    const labelled = TITLE_LABEL.exec(line)?.[1];
    if (labelled) return tidy(labelled);
  }
  const first = lines.slice(0, 2).find((l) => TITLE_WORD.test(l));
  if (!first || first.length > 90 || /[.!?;:]$/.test(first) || jobHeading(first)) return "";
  const title = tidy(first);
  return TITLE_WORD.test(title) && title.split(" ").length <= 8 ? title : "";
}
