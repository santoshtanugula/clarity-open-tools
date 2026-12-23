/**
 * Reads the plain text of a CV and works out its parts: contact details,
 * sections, roles with their dates, and the achievement lines under each role.
 *
 * Everything here is a fixed rule. Nothing is guessed: when a detail cannot be
 * read (a city, a date, a role), it is left out so the screens can say so.
 *
 * Every pattern is bounded (no open-ended repeats inside repeats), so even a
 * very long or deliberately awkward text is read in a fraction of a second.
 */

/** Text beyond this length is ignored. A real CV is a small fraction of it. */
const MAX_CHARS = 200_000;
/** A single line longer than this is cut. No CV line is ever this long. */
const MAX_LINE_CHARS = 2_000;

export type SectionKind =
  | "summary"
  | "experience"
  | "education"
  | "skills"
  | "projects"
  | "certifications"
  | "awards"
  | "achievements"
  | "other";

export interface ContactDetails {
  email: string | undefined;
  phone: string | undefined;
  /** The LinkedIn address as written, when a full link is present. */
  linkedin: string | undefined;
  /** True when the word "LinkedIn" appears near the top without a readable link. */
  linkedinMentioned: boolean;
  /** Only filled when a city is plainly stated near the top. */
  city: string | undefined;
}

export interface CvSection {
  kind: SectionKind;
  /** The heading as written, without a trailing colon. */
  heading: string;
  lines: string[];
}

export interface CvRole {
  /** The title and company line or lines, as written, joined with commas. */
  heading: string;
  /** Start and end exactly as written, or undefined when no date could be read. */
  startDate: string | undefined;
  endDate: string | undefined;
  bullets: string[];
}

export interface ParsedCv {
  /** The lines above the first heading: usually the name and contact details. */
  preamble: string[];
  contact: ContactDetails;
  hasSummary: boolean;
  sections: CvSection[];
  roles: CvRole[];
  /** Every achievement line: role bullets first, then project and achievement sections. */
  achievements: string[];
  /** False when no "Experience" style heading was found and roles were read by dates alone. */
  experienceHeadingFound: boolean;
  /** True when the text was too long and only the first part was read. */
  truncated: boolean;
}

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

const MONTH_NAMES = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];
const MONTH =
  "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const YEAR = "(?:19|20)\\d{2}";
const DAY = "(?:0?[1-9]|[12]\\d|3[01])";
const MONTH_NUMBER = "(?:0?[1-9]|1[0-2])";
/** One date: "Apr 2019", "1 April 2019", "Apr'19", "04/2019", "01/04/2019", "2019-04" or "2019". */
const ONE_DATE =
  `(?:(?:${DAY}(?:st|nd|rd|th)?\\s)?${MONTH}\\.?,?\\s{0,2}'?(?:${YEAR}|\\d{2})(?!\\d)` +
  `|(?:${DAY}[/.-])?${MONTH_NUMBER}\\s?[/.]\\s?${YEAR}` +
  `|${YEAR}[-/.](?:0[1-9]|1[0-2])(?!\\d)` +
  `|${YEAR})`;
const STILL_HERE = "(?:present|current(?:ly)?|till\\s?date|to\\s?date|till\\snow|now|ongoing|date)";
const BETWEEN = "\\s{0,3}(?:-{1,2}|–|—|to|till|until|upto|up\\sto)\\s{0,3}";
const DATE_RANGE = new RegExp(
  `(?<![A-Za-z0-9/.-])(${ONE_DATE})${BETWEEN}(${ONE_DATE}|${STILL_HERE})(?![A-Za-z0-9])`,
  "i",
);
const STILL_HERE_ONLY = new RegExp(`^${STILL_HERE}$`, "i");

export interface DateRange {
  /** Start and end exactly as written. */
  start: string;
  end: string;
  /** Where the range sits in the line. */
  index: number;
  length: number;
}

/** Finds the first "start to end" date range in a line, or null. */
export function findDateRange(line: string): DateRange | null {
  const m = DATE_RANGE.exec(line.slice(0, MAX_LINE_CHARS));
  if (!m || m[1] === undefined || m[2] === undefined) return null;
  return { start: m[1], end: m[2], index: m.index, length: m[0].length };
}

/**
 * Turns a date as written into a count of months (year × 12 + month), so two
 * dates can be compared. A bare year is read as January when it starts a role
 * and December when it ends one, so that no gap is made up between
 * "2015 - 2017" and "2018 - 2020". Returns null when the date cannot be read.
 */
export function monthIndex(
  raw: string | undefined,
  now: Date = new Date(),
  bareYearAs: "start" | "end" = "start",
): number | null {
  const s = (raw ?? "").trim().toLowerCase().slice(0, 40);
  if (!s) return null;
  if (STILL_HERE_ONLY.test(s)) return now.getFullYear() * 12 + now.getMonth();

  const named = MONTH_NAMES.findIndex((m) => s.includes(m));
  const fullYear = /(19|20)\d{2}/.exec(s);
  if (!fullYear) {
    // "Apr'19": a month name with a two-digit year.
    const short = /[a-z.,]\s{0,2}'?(\d{2})$/.exec(s);
    if (named < 0 || !short) return null;
    const twoDigits = Number(short[1]);
    const century = twoDigits <= (now.getFullYear() % 100) + 1 ? 2000 : 1900;
    return (century + twoDigits) * 12 + named;
  }
  const year = Number(fullYear[0]);
  if (named >= 0) return year * 12 + named;
  const yearFirst = /^(?:19|20)\d{2}[-/.](0[1-9]|1[0-2])$/.exec(s);
  if (yearFirst) return year * 12 + Number(yearFirst[1]) - 1;
  const monthFirst = /(?:^|[/.-])(0?[1-9]|1[0-2])\s?[/.]\s?(?:19|20)\d{2}$/.exec(s);
  if (monthFirst) return year * 12 + Number(monthFirst[1]) - 1;
  return year * 12 + (bareYearAs === "end" ? 11 : 0);
}

// ---------------------------------------------------------------------------
// Lines, bullets and headings
// ---------------------------------------------------------------------------

/**
 * Marks that start a bullet: the usual dots, dashes and arrows, the odd
 * symbols that PDF fonts turn bullets into, a lone "o", and "1." or "2)".
 */
const BULLET_MARK =
  /^(?:[•*·▪◦‣▸►■□●○◆◇❖➢➤✓✔→⁃∙‧»§\uE000-\uF8FF]\s{0,3}|[-–—](?:\s{1,3}|(?=[A-Za-z₹$(]))|o\s(?=[A-Z])|\(?\d{1,2}[.)]\s{1,3})(?=\S)/u;
const LONE_BULLET = /^(?:[•*·▪◦‣▸►■□●○◆◇❖➢➤✓✔→⁃∙‧»§\uE000-\uF8FF–—-]|o)$/u;

export const isBulletLine = (line: string) => BULLET_MARK.test(line);

/** Removes a leading bullet mark, if there is one. */
export const stripBullet = (line: string) => line.replace(BULLET_MARK, "").trim();

const PAGE_FURNITURE =
  /^(?:page\s?\d{1,3}(?:\s?(?:of|\/)\s?\d{1,3})?|\d{1,2}\s?(?:of|\/)\s?\d{1,2}|\d{1,2})$/i;

/** Tidies the raw text into trimmed lines. Blank lines are kept as "". */
function toLines(text: string): string[] {
  const cleaned = text
    .replace(/\r\n?/g, "\n")
    .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, "")
    .replace(/[\t\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, " ")
    .replace(/[\u2010\u2011\u2212]/g, "-")
    .replace(/[\u2018\u2019]/g, "'");
  const lines = cleaned
    .split("\n")
    .map((raw) => raw.slice(0, MAX_LINE_CHARS).replace(/ {2,}/g, " ").trim());
  const out: string[] = [];
  let pendingMark = "";
  for (const line of lines) {
    if (PAGE_FURNITURE.test(line)) continue;
    if (LONE_BULLET.test(line)) {
      // A bullet mark stranded on its own line belongs to the text that follows.
      pendingMark = "• ";
      continue;
    }
    if (line === "") {
      if (!pendingMark) out.push("");
      continue;
    }
    out.push(pendingMark && !isBulletLine(line) ? pendingMark + line : line);
    pendingMark = "";
  }
  return out;
}

const HEADING_NAMES: Record<SectionKind, string[]> = {
  summary: [
    "summary",
    "professional summary",
    "career summary",
    "executive summary",
    "profile summary",
    "summary of qualifications",
    "profile",
    "professional profile",
    "career profile",
    "personal profile",
    "about me",
    "about",
    "objective",
    "career objective",
    "professional objective",
    "overview",
    "career overview",
    "professional overview",
    "personal statement",
  ],
  experience: [
    "experience",
    "work experience",
    "professional experience",
    "relevant experience",
    "career experience",
    "employment experience",
    "industry experience",
    "work history",
    "employment",
    "employment history",
    "employment details",
    "career history",
    "professional history",
    "professional background",
    "my journey",
    "career journey",
    "my career",
    "where i have worked",
    "where i've worked",
    "work experience and achievements",
    "experience and achievements",
    "professional experience and achievements",
    "organisational experience",
    "organizational experience",
  ],
  education: [
    "education",
    "academics",
    "academic background",
    "academic profile",
    "academic details",
    "academic qualifications",
    "academic qualification",
    "educational qualifications",
    "educational qualification",
    "educational background",
    "education and qualifications",
    "education and training",
    "qualifications",
    "scholastics",
  ],
  skills: [
    "skills",
    "key skills",
    "core skills",
    "technical skills",
    "professional skills",
    "functional skills",
    "it skills",
    "soft skills",
    "skill set",
    "skills summary",
    "skills and tools",
    "skills and expertise",
    "core competencies",
    "key competencies",
    "competencies",
    "areas of expertise",
    "expertise",
    "tools",
    "tools and technologies",
    "technologies",
  ],
  projects: [
    "projects",
    "key projects",
    "selected projects",
    "major projects",
    "project experience",
    "academic projects",
    "personal projects",
    "project details",
  ],
  certifications: [
    "certifications",
    "certification",
    "certificates",
    "licenses and certifications",
    "licences and certifications",
    "certifications and courses",
    "certifications and training",
    "courses",
    "courses and certifications",
    "training",
    "trainings",
    "training and certifications",
    "professional development",
    "professional certifications",
  ],
  awards: [
    "awards",
    "honours",
    "honors",
    "awards and honours",
    "awards and honors",
    "awards and recognition",
    "awards and recognitions",
    "recognition",
    "honours and awards",
    "honors and awards",
    "awards and achievements",
  ],
  achievements: [
    "achievements",
    "key achievements",
    "major achievements",
    "notable achievements",
    "career achievements",
    "professional achievements",
    "selected achievements",
    "accomplishments",
    "key accomplishments",
    "career highlights",
    "key highlights",
    "highlights",
    "achievements and awards",
  ],
  other: [
    "languages",
    "languages known",
    "interests",
    "hobbies",
    "hobbies and interests",
    "interests and hobbies",
    "references",
    "publications",
    "volunteering",
    "volunteer experience",
    "volunteer work",
    "personal details",
    "personal information",
    "personal profile details",
    "declaration",
    "contact",
    "contact details",
    "contact information",
    "extracurricular activities",
    "extra curricular activities",
    "additional information",
    "other information",
    "strengths",
    "memberships",
    "affiliations",
  ],
};

const HEADING_LOOKUP = new Map<string, SectionKind>();
const SQUASHED_LOOKUP = new Map<string, SectionKind>();
(Object.keys(HEADING_NAMES) as SectionKind[]).forEach((kind) => {
  HEADING_NAMES[kind].forEach((name) => {
    HEADING_LOOKUP.set(name, kind);
    SQUASHED_LOOKUP.set(name.replace(/ /g, ""), kind);
  });
});

/** Sub-headings people put inside a role. They never start a new section. */
const ROLE_SUBHEADINGS = new Set([
  "responsibilities",
  "key responsibilities",
  "roles and responsibilities",
  "role and responsibilities",
  "job responsibilities",
  "duties",
  "key result areas",
  "kra",
  "kras",
  "key contributions",
  "contributions",
  "key deliverables",
  "deliverables",
  "impact",
  "key impact",
  "role",
  "scope",
]);

/** Lower-case letters and single spaces only, with "&" read as "and". */
function headingKey(line: string): string {
  return line
    .replace(/\([^()]{0,40}\)/g, " ")
    .replace(/&/g, " and ")
    .replace(/[^A-Za-z ]/g, " ")
    .replace(/ {2,}/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * Says which kind of section a line is the heading of, or null when the line
 * is not a heading. A heading is a short line that starts with a capital and
 * is one of the usual names, in capitals or Title Case, with or without a colon.
 */
export function headingKind(line: string): SectionKind | null {
  if (!line || line.length > 60) return null;
  // A bulleted line is never a heading, unless it is a heading dressed up with dashes on both sides.
  if (isBulletLine(line) && !/[-–—=_*]$/.test(line)) return null;
  const firstLetter = /[A-Za-z]/.exec(line);
  if (!firstLetter || firstLetter[0] !== firstLetter[0].toUpperCase()) return null;
  const key = headingKey(line);
  if (!key) return null;
  // "E X P E R I E N C E": letters spaced out for show.
  if (/^(?:[a-z] ){3,40}[a-z]$/.test(key))
    return SQUASHED_LOOKUP.get(key.replace(/ /g, "")) ?? null;
  return HEADING_LOOKUP.get(key) ?? null;
}

const INLINE_HEADING = /^([A-Z][A-Za-z& ]{2,34}):\s+(\S.{0,1990})$/;

/** "Skills: Excel, SAP" is a heading that shares its line with the content. */
function inlineHeading(line: string): { kind: SectionKind; heading: string; rest: string } | null {
  const m = INLINE_HEADING.exec(line);
  if (!m || m[1] === undefined || m[2] === undefined) return null;
  const kind = HEADING_LOOKUP.get(headingKey(m[1]));
  return kind ? { kind, heading: m[1].trim(), rest: m[2].trim() } : null;
}

/** "Client: Contoso Foods", "Key Responsibilities:": a label, not an achievement. */
const LABEL_LINE = /^[A-Z][A-Za-z/&' ]{1,30}:(?:\s|$)/;

function isSubHeading(line: string): boolean {
  if (LABEL_LINE.test(line)) return true;
  if (line.length > 60) return false;
  return ROLE_SUBHEADINGS.has(headingKey(line)) || headingKind(line) !== null;
}

const words = (line: string) => line.split(" ").filter(Boolean);

const COMPANY_ENDINGS = /(?:ltd|inc|co|corp|pvt|llp|llc|plc)\.$/i;

/**
 * True for a line that reads like a title or company name ("Senior Manager,
 * Northwind Retail") rather than a sentence: short, no full stop at the end,
 * and most of its longer words start with a capital.
 */
export function looksLikeTitle(line: string): boolean {
  if (!line || line.length > 110) return false;
  if (/[.!?;]$/.test(line) && !COMPANY_ENDINGS.test(line)) return false;
  if (!/^[A-Z0-9(]/.test(line)) return false;
  const all = words(line);
  if (all.length > 14) return false;
  const long = all.filter((w) => /[A-Za-z]{4,}/.test(w));
  if (long.length === 0) return all.length <= 4;
  const capitalised = long.filter((w) => /^[^A-Za-z]{0,2}[A-Z]/.test(w)).length;
  return capitalised / long.length >= 0.6;
}

const JOINING_END =
  /(?:[,/&-]|\b(?:the|a|an|of|for|to|in|on|at|by|with|and|or|from|across|into|over|under|between|through|per|as|that|which|while|their|our|its))$/i;

/**
 * True when `next` carries on the sentence in `previous`, as happens when a
 * PDF wraps a long bullet onto a second line.
 */
function continues(previous: string, next: string, wrapWidth: number): boolean {
  if (!previous || !next) return false;
  if (/^[a-z0-9₹$%(]/.test(next)) return true;
  if (JOINING_END.test(previous.slice(-12))) return true;
  // A line that ran right up to the edge of the page and did not finish its sentence.
  return previous.length >= 0.85 * wrapWidth && !/[.!?:]$/.test(previous);
}

/** The usual width of a full line in this text, used to spot wrapped lines. */
export function usualWrapWidth(lines: string[]): number {
  const lengths = lines.filter((l) => l.length > 0 && l.length <= 300).map((l) => l.length);
  if (lengths.length < 8) return Infinity;
  lengths.sort((a, b) => a - b);
  const width = lengths[Math.floor(lengths.length * 0.9)] ?? Infinity;
  return width >= 60 ? width : Infinity;
}

// ---------------------------------------------------------------------------
// Roles
// ---------------------------------------------------------------------------

const TITLE_SEPARATOR = /[,|@]|\s[-–—]\s|\sat\s/;
const EDGE_PUNCTUATION = /^[\s|,;:()[\]·•–—-]+|[\s|,;:()[\]·•–—-]+$/g;

/** What is left of a role's date line once the dates are taken out. */
function textAroundDates(line: string, range: DateRange): string {
  const before = line.slice(0, range.index);
  const after = line.slice(range.index + range.length);
  return `${before} ${after}`
    .replace(/\(\s?\d[^()]{0,30}\)/g, " ")
    .replace(/ {2,}/g, " ")
    .replace(EDGE_PUNCTUATION, "")
    .trim();
}

/** A date range only marks a role when the rest of the line is a title, not a sentence. */
function roleDates(line: string): { range: DateRange; rest: string } | null {
  if (line.length > 160) return null;
  const range = findDateRange(line);
  if (!range) return null;
  const rest = textAroundDates(line, range);
  if (rest === "") return { range, rest };
  if (/[.!?]$/.test(rest) && !COMPANY_ENDINGS.test(rest)) return null;
  if (looksLikeTitle(rest) || words(rest).length <= 8) return { range, rest };
  return null;
}

interface RolesFound {
  roles: CvRole[];
  /** Bullets that sit before any role, so belong to none. */
  loose: string[];
}

const MIN_BULLET_WORDS = 3;

/** Reads the roles, their dates and their bullets out of the lines of an experience section. */
function readRoles(lines: string[], wrapWidth: number): RolesFound {
  type LineKind = "blank" | "bullet" | "date" | "text";
  const kinds: LineKind[] = [];
  const dated: ({ range: DateRange; rest: string } | null)[] = [];
  lines.forEach((line, i) => {
    dated[i] = null;
    if (line === "") kinds[i] = "blank";
    else if (isBulletLine(line)) kinds[i] = "bullet";
    else {
      dated[i] = roleDates(line);
      kinds[i] = dated[i] ? "date" : "text";
    }
  });

  // A role's heading is its date line plus the title or company lines beside
  // it. Whether those sit above or below the dates is read off the first role
  // and then assumed for the rest of the section.
  const firstDate = kinds.indexOf("date");
  const lineAbove = firstDate > 0 ? (lines[firstDate - 1] ?? "") : "";
  const headingAbove =
    firstDate > 0 &&
    kinds[firstDate - 1] === "text" &&
    looksLikeTitle(lineAbove) &&
    !isSubHeading(lineAbove);

  /** For each line: the index of the date line whose heading it belongs to, or -1. */
  const headingOf: number[] = lines.map(() => -1);
  kinds.forEach((kind, i) => {
    if (kind !== "date") return;
    headingOf[i] = i;
    const restWords = words(dated[i]?.rest ?? "").length;
    if (headingAbove) {
      const most = restWords >= 2 ? 1 : 2;
      for (let j = i - 1, taken = 0; j >= 0 && taken < most; j--, taken++) {
        const line = lines[j] ?? "";
        if (
          kinds[j] !== "text" ||
          headingOf[j] !== -1 ||
          !looksLikeTitle(line) ||
          isSubHeading(line)
        )
          break;
        const above = j > 0 ? (lines[j - 1] ?? "") : "";
        const aboveIsRunning = j > 0 && (kinds[j - 1] === "bullet" || kinds[j - 1] === "text");
        if (aboveIsRunning && headingOf[j - 1] === -1 && continues(above, line, Infinity)) break;
        headingOf[j] = i;
      }
    } else {
      for (let j = i + 1, taken = 0; j < lines.length && taken < 2; j++, taken++) {
        const line = lines[j] ?? "";
        if (kinds[j] !== "text" || !looksLikeTitle(line) || isSubHeading(line)) break;
        headingOf[j] = i;
      }
    }
  });

  interface Draft {
    parts: string[];
    range: DateRange | null;
    marked: string[];
    plain: string[][];
  }
  const drafts: Draft[] = [];
  const loose: string[] = [];
  let current: Draft | null = null;
  let openBullet = -1; // index into the list the open bullet lives in, or -1
  let openList: string[] | null = null;
  let previousLine = "";
  let blankSinceBullet = false;
  let plainRun: string[] | null = null;

  const closeBullet = () => {
    openBullet = -1;
    openList = null;
  };

  lines.forEach((line, i) => {
    const kind = kinds[i];
    if (kind === "blank") {
      blankSinceBullet = true;
      plainRun = null;
      return;
    }

    const owner = headingOf[i] ?? -1;
    if (owner !== -1) {
      // Part of a dated role's heading. The first such line opens the role.
      const startsBlock = i === 0 || headingOf[i - 1] !== owner;
      if (startsBlock) {
        current = { parts: [], range: dated[owner]?.range ?? null, marked: [], plain: [] };
        drafts.push(current);
      }
      const part = kind === "date" ? (dated[i]?.rest ?? "") : line;
      if (part && current) current.parts.push(part);
      closeBullet();
      plainRun = null;
      previousLine = line;
      return;
    }

    if (kind === "bullet") {
      const list: string[] = current ? current.marked : loose;
      list.push(stripBullet(line));
      openBullet = list.length - 1;
      openList = list;
      blankSinceBullet = false;
      plainRun = null;
      previousLine = line;
      return;
    }

    // An ordinary line of text.
    if (isSubHeading(line)) {
      closeBullet();
      plainRun = null;
      previousLine = "";
      return;
    }
    if (openList && openBullet >= 0) {
      const carriesOn = blankSinceBullet
        ? /^[a-z]/.test(line)
        : continues(previousLine, line, wrapWidth);
      if (carriesOn) {
        openList[openBullet] = `${openList[openBullet] ?? ""} ${line}`;
        blankSinceBullet = false;
        previousLine = line;
        return;
      }
    }
    // A "Title, Company" line straight above bullets, with no dates we can read.
    const nextKind = kinds[i + 1];
    const nextNextKind = kinds[i + 2];
    const leadsToBullets =
      nextKind === "bullet" ||
      (nextKind === "text" && nextNextKind === "bullet" && looksLikeTitle(lines[i + 1] ?? ""));
    const previousWasTitle =
      current !== null &&
      current.range === null &&
      current.marked.length === 0 &&
      current.plain.length === 0;
    if (
      looksLikeTitle(line) &&
      leadsToBullets &&
      (TITLE_SEPARATOR.test(line) || previousWasTitle)
    ) {
      if (previousWasTitle && current) current.parts.push(line);
      else {
        current = { parts: [line], range: null, marked: [], plain: [] };
        drafts.push(current);
      }
      closeBullet();
      plainRun = null;
      previousLine = line;
      return;
    }
    closeBullet();
    if (current) {
      if (plainRun && continues(previousLine, line, wrapWidth) && !/[.!?]$/.test(previousLine)) {
        plainRun.push(line);
      } else {
        plainRun = [line];
        current.plain.push(plainRun);
      }
    }
    previousLine = line;
  });

  const longEnough = (text: string) => words(text).length >= MIN_BULLET_WORDS;
  let roles: (CvRole & { range: DateRange | null })[] = drafts.map((d) => {
    // With no bullet marks under a role, each sentence-like line is a bullet.
    const fromPlain = d.plain
      .map((run) => run.join(" "))
      .filter((t) => words(t).length >= 4 && !looksLikeTitle(t));
    const bullets = (d.marked.length ? d.marked : fromPlain).filter(longEnough);
    return {
      heading: d.parts.join(", "),
      startDate: d.range?.start,
      endDate: d.range?.end,
      bullets,
      range: d.range,
    };
  });

  // "Northwind Retail 2014 – Present" followed by the roles held there: the
  // company line is a heading for those roles, not a role of its own.
  roles = roles.filter((role, i) => {
    const next = roles[i + 1];
    if (role.bullets.length > 0 || !next || !role.range || !next.range) return true;
    const now = new Date();
    const start = monthIndex(role.startDate, now, "start");
    const end = monthIndex(role.endDate, now, "end");
    const nextStart = monthIndex(next.startDate, now, "start");
    const nextEnd = monthIndex(next.endDate, now, "end");
    if (start === null || end === null || nextStart === null || nextEnd === null) return true;
    return !(start <= nextStart && nextEnd <= end);
  });

  return {
    roles: roles.map(({ heading, startDate, endDate, bullets }) => ({
      heading,
      startDate,
      endDate,
      bullets,
    })),
    loose: loose.filter(longEnough),
  };
}

/** The lines of a section with wrapped lines joined back together, and nothing left out. */
export function joinWrapped(
  lines: string[],
  wrapWidth: number,
): { text: string; bullet: boolean }[] {
  const out: { text: string; bullet: boolean }[] = [];
  let previousLine = "";
  for (const line of lines) {
    const bullet = isBulletLine(line);
    const last = out[out.length - 1];
    const sentence = last && (last.bullet || words(previousLine).length >= 6);
    if (!bullet && sentence && !isSubHeading(line) && continues(previousLine, line, wrapWidth))
      last.text = `${last.text} ${line}`;
    else out.push({ text: bullet ? stripBullet(line) : line, bullet });
    previousLine = line;
  }
  return out;
}

/** Marked bullets (with wrapped lines joined) from a section that is not split into roles. */
function markedBullets(lines: string[], wrapWidth: number): string[] {
  const out: string[] = [];
  let open = false;
  let previousLine = "";
  for (const line of lines) {
    if (line === "") {
      open = false;
    } else if (isBulletLine(line)) {
      out.push(stripBullet(line));
      open = true;
    } else if (open && !isSubHeading(line) && continues(previousLine, line, wrapWidth)) {
      out[out.length - 1] = `${out[out.length - 1] ?? ""} ${line}`;
    } else {
      open = false;
    }
    previousLine = line;
  }
  return out.filter((t) => words(t).length >= MIN_BULLET_WORDS);
}

// ---------------------------------------------------------------------------
// Contact details
// ---------------------------------------------------------------------------

export const EMAIL = /[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]{1,63}(?:\.[A-Za-z0-9-]{1,63}){1,4}/;
export const LINKEDIN =
  /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/(?:in|pub)\/[A-Za-z0-9\-_%.]{2,100}\/?/i;
const PHONE_CANDIDATE = /(?:\(\+?\d{1,3}\)\s?|\+)?\d[\d\s().-]{7,17}\d/g;
const MOBILE_ANYWHERE = /(?:\+\d{1,3}[\s-]?)?(?<!\d)[6-9]\d{4}[\s-]?\d{5}(?!\d)/;

export function phoneIn(line: string): string | undefined {
  if (!/\d/.test(line)) return undefined;
  for (const m of line.matchAll(PHONE_CANDIDATE)) {
    const candidate = m[0];
    const digits = candidate.replace(/\D/g, "").length;
    if (digits < 10 || digits > 13) continue;
    if (findDateRange(candidate) || /(?:19|20)\d{2}-(?:0[1-9]|1[0-2])\b/.test(candidate)) continue;
    return candidate.trim();
  }
  return undefined;
}

const CITIES = [
  "Mumbai",
  "Navi Mumbai",
  "Thane",
  "Pune",
  "New Delhi",
  "Delhi",
  "Gurugram",
  "Gurgaon",
  "Noida",
  "Greater Noida",
  "Ghaziabad",
  "Faridabad",
  "Bengaluru",
  "Bangalore",
  "Hyderabad",
  "Secunderabad",
  "Chennai",
  "Kolkata",
  "Ahmedabad",
  "Gandhinagar",
  "Surat",
  "Vadodara",
  "Rajkot",
  "Jaipur",
  "Jodhpur",
  "Udaipur",
  "Lucknow",
  "Kanpur",
  "Varanasi",
  "Prayagraj",
  "Agra",
  "Meerut",
  "Chandigarh",
  "Mohali",
  "Ludhiana",
  "Amritsar",
  "Jalandhar",
  "Dehradun",
  "Indore",
  "Bhopal",
  "Gwalior",
  "Jabalpur",
  "Raipur",
  "Nagpur",
  "Nashik",
  "Aurangabad",
  "Kolhapur",
  "Panaji",
  "Kochi",
  "Cochin",
  "Thiruvananthapuram",
  "Trivandrum",
  "Kozhikode",
  "Thrissur",
  "Coimbatore",
  "Madurai",
  "Tiruchirappalli",
  "Salem",
  "Mysuru",
  "Mysore",
  "Mangaluru",
  "Mangalore",
  "Hubballi",
  "Belagavi",
  "Visakhapatnam",
  "Vizag",
  "Vijayawada",
  "Guntur",
  "Warangal",
  "Bhubaneswar",
  "Cuttack",
  "Patna",
  "Ranchi",
  "Jamshedpur",
  "Dhanbad",
  "Guwahati",
  "Siliguri",
  "Durgapur",
  "Shimla",
  "Jammu",
  "Srinagar",
  "Puducherry",
  "Pondicherry",
  "Dubai",
  "Abu Dhabi",
  "Sharjah",
  "Doha",
  "Riyadh",
  "Muscat",
  "Singapore",
  "Kuala Lumpur",
  "Hong Kong",
  "London",
  "New York",
  "San Francisco",
  "Toronto",
  "Sydney",
  "Melbourne",
  "Colombo",
  "Dhaka",
  "Kathmandu",
];
const CITY_NAME = new RegExp(`(?<![A-Za-z])(?:${CITIES.join("|")})(?![A-Za-z])`, "i");
const STATES =
  "Maharashtra|Karnataka|Tamil Nadu|Telangana|Kerala|Gujarat|Rajasthan|Uttar Pradesh|West Bengal|Haryana|Punjab|Madhya Pradesh|Andhra Pradesh|Odisha|Bihar|Assam|Goa|Jharkhand|Chhattisgarh|Uttarakhand|Himachal Pradesh";
const CITY_BEFORE_PLACE = new RegExp(
  `([A-Z][a-z]{2,20}(?: [A-Z][a-z]{2,20})?),\\s?(?:India|${STATES})(?![A-Za-z])`,
);
const CITY_AFTER_LABEL =
  /(?:location|city|based in|based at|current location)\s?[:-]?\s([A-Z][a-z]{2,20}(?: [A-Z][a-z]{2,20})?)/i;
const STATE_ONLY = new RegExp(`^(?:India|${STATES})$`, "i");

export function cityIn(line: string): string | undefined {
  if (words(line).length > 14) return undefined;
  const named = CITY_NAME.exec(line);
  if (named) return named[0];
  const labelled = CITY_AFTER_LABEL.exec(line)?.[1] ?? CITY_BEFORE_PLACE.exec(line)?.[1];
  return labelled && !STATE_ONLY.test(labelled) ? labelled : undefined;
}

/** A part of the CV that holds nothing but contact details. */
export const CONTACT_HEADING =
  /^\s*(contact|contact (me|info|information|details)|get in touch)\W*$/i;

function readContact(top: string[], all: string[]): ContactDetails {
  const first = <T>(lines: string[], read: (line: string) => T | undefined): T | undefined => {
    for (const line of lines) {
      const found = read(line);
      if (found !== undefined) return found;
    }
    return undefined;
  };
  const emailIn = (line: string) => (line.includes("@") ? EMAIL.exec(line)?.[0] : undefined);
  const linkedinIn = (line: string) =>
    /linkedin/i.test(line) ? LINKEDIN.exec(line)?.[0] : undefined;
  const mobileIn = (line: string) =>
    /\d{5}/.test(line) ? MOBILE_ANYWHERE.exec(line)?.[0].trim() : undefined;

  const linkedin = first(top, linkedinIn) ?? first(all, linkedinIn);
  return {
    email: first(top, emailIn) ?? first(all, emailIn),
    phone: first(top, phoneIn) ?? first(all, mobileIn),
    linkedin,
    linkedinMentioned: linkedin === undefined && top.some((line) => /linkedin/i.test(line)),
    city: first(top, cityIn),
  };
}

// ---------------------------------------------------------------------------
// The whole CV
// ---------------------------------------------------------------------------

/** Kinds of section whose lines are never searched for roles. */
const NOT_EXPERIENCE: SectionKind[] = ["education", "skills", "certifications", "awards", "other"];

export function parseCv(text: string): ParsedCv {
  const source = String(text ?? "");
  const truncated = source.length > MAX_CHARS;
  const lines = toLines(truncated ? source.slice(0, MAX_CHARS) : source);
  const wrapWidth = usualWrapWidth(lines);

  // Split into the lines before the first heading and one block per heading.
  const preamble: string[] = [];
  const blocks: CvSection[] = [];
  let current: CvSection | null = null;
  const bulletsSinceRoleLine = (sectionLines: string[]) => {
    for (let i = sectionLines.length - 1; i >= 0; i--) {
      const line = sectionLines[i] ?? "";
      if (isBulletLine(line)) return true;
      if (roleDates(line)) return false;
    }
    return false;
  };
  for (const line of lines) {
    const target: string[] = current ? current.lines : preamble;
    if (line === "") {
      target.push(line);
      continue;
    }
    const kind = headingKind(line);
    if (kind) {
      // "Key Achievements" straight under a role's title is part of that role.
      const insideRole =
        current?.kind === "experience" &&
        (kind === "achievements" || kind === "projects") &&
        !bulletsSinceRoleLine(current.lines);
      if (insideRole) {
        target.push(line);
        continue;
      }
      current = { kind, heading: line.replace(/\s?:$/, ""), lines: [] };
      blocks.push(current);
      continue;
    }
    if (current?.kind !== "experience") {
      const inline = inlineHeading(line);
      if (inline) {
        current = { kind: inline.kind, heading: inline.heading, lines: [inline.rest] };
        blocks.push(current);
        continue;
      }
    }
    target.push(line);
  }

  const experience = blocks.filter((b) => b.kind === "experience");
  const experienceHeadingFound = experience.length > 0;

  let roles: CvRole[] = [];
  let loose: string[] = [];
  if (experienceHeadingFound) {
    for (const block of experience) {
      const found = readRoles(block.lines, wrapWidth);
      roles = roles.concat(found.roles);
      loose = loose.concat(found.loose);
    }
  } else {
    // No experience heading: look for roles by their dates in everything that
    // is not plainly education, skills and the like.
    const rest = [...preamble];
    for (const block of blocks) {
      if (block.kind === "summary") rest.push("", ...block.lines);
    }
    const found = readRoles(rest, wrapWidth);
    roles = found.roles;
    loose = found.loose;
  }

  const extra = blocks
    .filter((b) => b.kind === "achievements" || b.kind === "projects")
    .flatMap((b) => markedBullets(b.lines, wrapWidth));
  const achievements = [...roles.flatMap((r) => r.bullets), ...loose, ...extra];

  // Contact details are read from the top of the CV: the lines before the
  // first heading, or the first few lines when the CV opens with a heading.
  const topLines = preamble.filter(Boolean).length >= 2 ? preamble.slice(0, 25) : lines.slice(0, 6);
  // A sidebar often keeps them under a heading of their own.
  const own = blocks.filter((b) => CONTACT_HEADING.test(b.heading)).flatMap((b) => b.lines);
  const contact = readContact([...topLines, ...own].filter(Boolean), lines);

  // A summary is a summary section with words in it, or an opening paragraph.
  const wordCount = (ls: string[]) => ls.reduce((n, l) => n + words(l).length, 0);
  const summaryWords = wordCount(
    blocks.filter((b) => b.kind === "summary").flatMap((b) => b.lines),
  );
  const openingProse = preamble.filter(
    (l) =>
      words(l).length >= 8 &&
      !isBulletLine(l) &&
      !l.includes("@") &&
      !/linkedin|https?:/i.test(l) &&
      !roleDates(l) &&
      !looksLikeTitle(l),
  );
  const hasSummary = summaryWords >= 5 || wordCount(openingProse) >= 15;

  return {
    preamble: preamble.filter(Boolean),
    contact,
    hasSummary,
    sections: blocks.map((b) => ({ ...b, lines: b.lines.filter(Boolean) })),
    roles,
    achievements,
    experienceHeadingFound,
    truncated,
  };
}
