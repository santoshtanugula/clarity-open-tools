/**
 * Words that belong together in a job line ("project budgets"), and whether a CV shows them.
 * The fit check and the coloured keywords both ask here, so they can never disagree.
 */
import { stripBullet } from "./parse";
import { stem, STOP } from "./words";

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
export const phrasePattern = (words: string[]) =>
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
export interface CvLine {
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
export const partsOf = (word: string) =>
  word
    .replace(/\b([A-Z]{1,2})\/([A-Z]{1,2})\b/g, "$1$2")
    .split(/[-./\s]+/)
    .filter(Boolean);

const tokensOf = (line: string): Token[] =>
  partsOf(line.replace(/[^A-Za-z0-9+#/]+/g, " ")).map((raw) => ({ raw, stem: stem(raw) }));

export interface Phrase {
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

export type KeywordStatus = "same" | "close" | "missing";

/** How something the job asks for shows in the CV. */
export interface Shown {
  status: KeywordStatus;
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
export const NOT_SHOWN: Shown = { status: "missing", cvLine: null, cvWords: [], lacking: [] };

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

/** The CV as lines of words, ready to be searched. `text` has its capitals put right already. */
export const cvLines = (text: string): CvLine[] =>
  text
    .split("\n")
    .map((l) => stripBullet(l.trim()))
    .filter(Boolean)
    .map((line) => ({ text: line, tokens: tokensOf(line) }));

/**
 * Every phrase of a job line and how the CV shows it. `rest` is the line with its years,
 * degrees and named skills taken out, because those are checked on their own.
 */
export function phrasesShown(
  line: string,
  rest: string,
  cv: CvLine[],
): (Phrase & { shown: Shown })[] {
  const phrases = phrasesOf(rest).map((phrase) => ({
    ...phrase,
    shown: phraseShown(phrase.words, line.startsWith(phrase.words[0] ?? ""), cv),
  }));
  // "Manage projects, or recruit nurses, or train staff": with one shown, the others are not asked.
  const orElse = (a: Phrase, b: Phrase) => {
    const [, verbs] =
      /^\s?(?:\/|,?\s(?:or|and\/or)\s)\s?((?:[a-z]+\s){0,2})$/i.exec(rest.slice(a.end, b.start)) ??
      [];
    return verbs !== undefined && verbs.split(/\s/).every((v) => !v || PLAIN.has(v.toLowerCase()));
  };
  const groups: (typeof phrases)[] = [];
  for (const phrase of phrases) {
    const group = groups[groups.length - 1];
    const last = group?.[group.length - 1];
    if (group && last && orElse(last, phrase)) group.push(phrase);
    else groups.push([phrase]);
  }
  return groups.flatMap((group) => {
    const shown = group.filter((p) => p.shown.status !== "missing");
    return shown.length ? shown : group;
  });
}
