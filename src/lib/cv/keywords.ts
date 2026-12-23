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
  stem,
  STOP,
  termsOf,
  type FitAnalysis,
  type RequirementKind,
} from "./fit";
import { stripBullet } from "./parse";
import { keyOf, nearSkill, showsSkill } from "./skills";

export type KeywordStatus = "same" | "close" | "missing";

export interface JobKeyword {
  id: string;
  /** The keyword as the job post writes it. */
  text: string;
  /** "must" when any must-have line asks for it. */
  kind: RequirementKind;
  status: KeywordStatus;
  /** How many times the job post says it. */
  mentions: number;
  /** The CV line that shows it, when there is one. */
  cvLine: string | null;
  /** For "close": what the CV has, and which of the job's words it lacks. */
  cvWords: string[];
  lacking: string[];
  /** The job names several and wants one: every name in that list. */
  oneOf?: string[];
  /** For "missing": another tool of the same kind that the CV does have. */
  near?: string;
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
/** Longer runs of words are cut into pairs: nobody searches a CV for a five-word phrase. */
const MAX_PHRASE_WORDS = 3;

/** Verbs that start most job lines and say nothing on their own, in every plain form. */
const PLAIN_VERBS =
  `manage lead drive own deliver build create develop support handle improve increase reduce achieve
execute implement coordinate collaborate maintain monitor oversee provide perform prepare review run set establish
identify partner participate contribute define act serve meet grow close keep track write present enable optimize
optimise ensure conduct guide mentor work bring show demonstrate influence align engage assist facilitate handle
translate resolve solve champion shape turn move start know love value welcome offer hold report interact liaise`.split(
    /\s+/,
  );
/** Other words that are too general to be a keyword when they stand alone or at an edge. */
const PLAIN_WORDS =
  `down up overdue end timely regular weekly monthly daily quarterly annual overall area areas range goal goals
result results success outcome outcomes objective objectives activity activities issue issues need needs way ways
thing things opportunity opportunities member members internal external appropriate necessary effective efficient
efficiently clear clearly right key core main major world class leading high quality hoc continuous ongoing
direct directly closely together related exposure basis hand term long short wide broad variety number different
current future existing latest complete accurate accurately independently independent space sector industry
industries south north east west setting settings similar size scale tight deadline deadlines detail details thinking thinker problem
problems location india remote hybrid onsite office travel lakh lakhs crore crores day days week weeks month months year
years two three four five six seven eight nine ten exp ug pg valid`.split(/\s+/);

const PLAIN_NOUNS = new Set(PLAIN_WORDS);
export const PLAIN = new Set([
  ...PLAIN_WORDS,
  ...PLAIN_VERBS.flatMap((v) => {
    const base = v.replace(/e$/, "");
    const last = v[v.length - 1] ?? "";
    return [v, `${v}s`, `${base}ing`, `${base}ed`, `${v}${last}ing`, `${v}${last}ed`];
  }),
  ...["led", "built", "ran", "grew", "drove", "held", "written", "known", "shown"],
]);

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Finds a phrase as whole words, whatever the capitals and spacing. */
const phrasePattern = (words: string[]) =>
  new RegExp(
    `(?<![A-Za-z0-9])${words.map((w) => escape(w)).join("\\s{1,3}")}(?![A-Za-z0-9+#])`,
    "gi",
  );
const singular = (word: string) => {
  const w = word.toLowerCase();
  return w.length > 3 && w.endsWith("s") && !/(ss|us|is)$/.test(w) ? w.slice(0, -1) : w;
};

interface Token {
  raw: string;
  stem: string;
}
interface CvLine {
  text: string;
  tokens: Token[];
}

/**
 * Words of a line. A hyphen holds a word together ("last-mile", "month-end"), and so does
 * a slash between one or two capitals ("A/B", "CI/CD"); any other slash means "or".
 */
const PHRASE_WORD =
  /[A-Z]{1,2}\/[A-Z]{1,2}(?![A-Za-z])|[A-Za-z][A-Za-z0-9+#]{0,39}(?:[-.][A-Za-z0-9+#]{1,39}){0,4}/g;
/** Hyphens and spaces are the same thing to a reader: "last mile" shows "last-mile". */
const partsOf = (word: string) =>
  word
    .replace(/\b([A-Z]{1,2})\/([A-Z]{1,2})\b/g, "$1$2")
    .split(/[-./\s]+/)
    .filter(Boolean);

const tokensOf = (line: string): Token[] =>
  partsOf(line.replace(/[^A-Za-z0-9+#/]+/g, " ")).map((raw) => ({ raw, stem: stem(raw) }));

interface Phrase {
  words: string[];
  start: number;
  end: number;
}

/** Runs of neighbouring words that mean something, without general words at either end. */
function phrasesOf(line: string): Phrase[] {
  const runs: { word: string; at: number }[][] = [];
  let lastEnd = -1;
  let open = false;
  for (const m of line.matchAll(PHRASE_WORD)) {
    const word = m[0];
    const parts = partsOf(word);
    const acronym = /^[A-Z][A-Z0-9+#/]+$/.test(word);
    const keep =
      (word.length >= 3 || acronym) &&
      parts.some((p) => !STOP.has(p.toLowerCase()) && !STOP.has(stem(p)));
    const touching = open && /^ {1,2}$/.test(line.slice(lastEnd, m.index));
    if (keep && touching) runs[runs.length - 1]?.push({ word, at: m.index });
    else if (keep) runs.push([{ word, at: m.index }]);
    open = keep;
    lastEnd = m.index + word.length;
  }
  const out: Phrase[] = [];
  const keepRun = (run: { word: string; at: number }[]) => {
    const [first, last] = [run[0], run[run.length - 1]];
    if (first && last)
      out.push({
        words: run.map((r) => r.word),
        start: first.at,
        end: last.at + last.word.length,
      });
  };
  for (const run of runs) {
    let from = 0;
    let to = run.length;
    while (from < to && PLAIN.has((run[from]?.word ?? "").toLowerCase())) from++;
    while (to > from && PLAIN_NOUNS.has((run[to - 1]?.word ?? "").toLowerCase())) to--;
    const kept = run.slice(from, to);
    if (!kept.length) continue;
    // "Kerala Nursing Council registration": a name is not cut in two.
    const isOneName = kept.length <= 5 && kept.slice(0, 3).every((r) => /^[A-Z][a-z]/.test(r.word));
    if (kept.length <= MAX_PHRASE_WORDS || isOneName) keepRun(kept);
    else for (let i = 0; i < kept.length; i += 2) keepRun(kept.slice(i, i + 2));
  }
  return out;
}

type Shown = Omit<JobKeyword, "id" | "text" | "kind" | "mentions">;
const NOT_SHOWN: Shown = { status: "missing", cvLine: null, cvWords: [], lacking: [] };

/** True when the job writes this word like a name ("SAP", "Salesforce"), so nothing else will do. */
const isName = (word: string, first: boolean) =>
  /^[A-Z][A-Z0-9+#]+$/.test(word) || (!first && /^[A-Z]/.test(word));

/** How one phrase shows in the CV. `written` is the phrase as the job writes it. */
function phraseShown(written: string[], startsLine: boolean, cv: CvLine[]): Shown {
  const wanted = written
    .flatMap(partsOf)
    .map((w) => ({ raw: w, plain: singular(w), stem: stem(w) }));

  for (const line of cv) {
    const at = line.tokens.findIndex((_, i) =>
      wanted.every((w, j) => singular(line.tokens[i + j]?.raw ?? "") === w.plain),
    );
    if (at >= 0) return { status: "same", cvLine: line.text, cvWords: [], lacking: [] };
  }

  // Not in the job's words. Find the line that shows most of it.
  let best: { line: CvLine; words: string[] } | null = null;
  const anywhere = new Map<string, string>();
  for (const line of cv) {
    const words: string[] = [];
    for (const w of wanted) {
      const hit = line.tokens.find((t) => t.stem === w.stem);
      if (!hit) continue;
      words.push(hit.raw);
      if (!anywhere.has(w.stem)) anywhere.set(w.stem, hit.raw);
    }
    if (words.length && (!best || words.length > best.words.length)) best = { line, words };
  }
  if (!best) return NOT_SHOWN;
  const lacking = wanted.filter((w) => !anywhere.has(w.stem)).map((w) => w.raw);
  const shown: Shown = {
    status: "close",
    cvLine: best.line.text,
    cvWords: [...new Set(anywhere.values())],
    lacking,
  };
  if (!lacking.length) return shown;
  // One word out of two is a different thing: "supply chain" does not show "cold chain".
  const mostOfIt = lacking.length * 3 <= wanted.length;
  const nameLacking = lacking.some((w) => isName(w, startsLine && w === wanted[0]?.raw));
  return mostOfIt && !nameLacking ? shown : NOT_SHOWN;
}

/** Marks every keyword of an analysed job post against the CV. */
export function matchKeywords(
  jobText: string,
  analysis: FitAnalysis,
  cvText: string,
): KeywordMatch {
  const job = jobText.slice(0, MAX_JOB_CHARS);
  const index = indexCv(cvText);
  const cv: CvLine[] = index.text
    .split("\n")
    .map((l) => stripBullet(l.trim()))
    .filter(Boolean)
    .map((text) => ({ text, tokens: tokensOf(text) }));

  const byKey = new Map<string, JobKeyword & { pattern: RegExp }>();
  const add = (key: string, words: string[], kind: RequirementKind, shown: Shown) => {
    const known = byKey.get(key);
    if (known) {
      if (kind === "must") known.kind = "must";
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
      add(`special:${key}`, words, requirement.kind, shown);
    }
    const phrases = phrasesOf(terms.rest).map((phrase) => ({
      ...phrase,
      shown: phraseShown(phrase.words, requirement.text.startsWith(phrase.words[0] ?? ""), cv),
    }));
    phrases.forEach((phrase, i) => {
      // "Instructional design or teaching": with one of the two shown, the other is not asked.
      const either = (a: Phrase | undefined, b: Phrase | undefined) =>
        a && b && /^\s?(?:\/|,?\s(?:or|and\/or)\s)\s?$/i.test(terms.rest.slice(a.end, b.start));
      const other = [phrases[i - 1], phrases[i + 1]].some(
        (near, j) =>
          near &&
          near.shown.status !== "missing" &&
          (j === 0 ? either(near, phrase) : either(phrase, near)),
      );
      if (phrase.shown.status === "missing" && other) return;
      const key = phrase.words.flatMap(partsOf).map(stem).join(" ");
      add(key, phrase.words, requirement.kind, phrase.shown);
    });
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
    .map(({ pattern: _pattern, ...keyword }) => ({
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
  const { text, status, cvWords, lacking, oneOf, near } = keyword;
  const choice = oneOf && `The job asks for any one of ${listOf(oneOf)}, so one is enough.`;
  if (status === "same")
    return choice
      ? `Your CV uses the job’s own words. ${choice}`
      : "Your CV uses the job’s own words.";
  if (status === "missing" && near)
    return `“${text}” is not in your CV, but “${near}” is, and it does the same kind of work. Say in an interview how you would move across. Add “${text}” only if you have used it.`;
  if (status === "missing" && choice)
    return `“${text}” is not in your CV. ${choice} Add the one you have used.`;
  if (status === "missing")
    return `“${text}” is not in your CV. If you have done this, add it in the job’s words. If not, get ready to be asked about it.`;
  const said = cvWords.map((w) => `“${w}”`).join(" and ");
  if (lacking.length)
    return `Your CV says ${said}, but not ${lacking.map((w) => `“${w}”`).join(" or ")}. If it is true for you, write “${text}”.`;
  return `Your CV says ${said}. The job says “${text}”. Use the job’s words if they are true for you.`;
}

// ---------------------------------------------------------------------------
// The job's title
// ---------------------------------------------------------------------------

const TITLE_LABEL =
  /^(?:job title|title|position|role|designation|job role)\s{0,2}[:–-]\s{0,3}(.{2,80})$/i;
export const TITLE_WORD =
  /\b(manager|lead|leader|engineer|analyst|director|head|consultant|executive|specialist|designer|developer|officer|associate|architect|president|vp|avp|svp|partner|scientist|accountant|coordinator|administrator|recruiter|writer|editor|controller|strategist|owner|representative|advis[eo]r|buyer|planner|supervisor|counsel|marketer|auditor|trainer|teacher|professor|nurse|pharmacist|programmer|tester|clerk|cashier|assistant|intern|trainee|tutor|lecturer|principal|founder|chef|doctor|physician|therapist|lawyer|operator|technician|electrician|mechanic|journalist|photographer|producer|agent|superintendent|driver|rider|receptionist|telecaller|cook|waiter|steward|welder|plumber|carpenter|salesman|saleswoman|salesperson|storekeeper|guard|housekeeper|beautician|chief|c[efomt]o)\b/i;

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
