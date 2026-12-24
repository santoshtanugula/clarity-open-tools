/**
 * Job fit without any AI: a word-level comparison of a job description
 * against a CV that has already been read.
 *
 * It works in three steps. First the requirement lines are pulled out of the
 * job description, each marked as a must-have or a nice-to-have. Then, for
 * each line, its key terms are looked for in the CV, and any "N years" is
 * compared with the experience added up from the CV's role dates. Last, the
 * results are turned into a score and one of four verdicts by fixed rules.
 *
 * The check only knows about words. It will miss things a person would see
 * at once, which is why every result shows the words it found and did not
 * find, and why the person can overrule any line.
 */
import { withCapitals } from "./capitals";
import {
  nearSkill,
  oneIsEnough,
  showsSkill,
  skillsIn,
  skillsShown,
  type Skill,
  type SkillsShown,
} from "./skills";
import { jobLines, UNKNOWN_HEADING } from "./job-lines";
import { isTimeAway, TITLE_WORD } from "./lines";
import { isBulletLine, monthIndex, type CvRole, type ParsedCv } from "./parse";

const MAX_JOB_CHARS = 60_000;
const MAX_LINE_CHARS = 600;
const MAX_REQUIREMENTS = 40;

export type RequirementKind = "must" | "nice";
/** Where a requirement line came from in the job description. */
export type RequirementSource = "requirements" | "preferred" | "responsibilities" | "keywords";
export type RequirementStatus = "met" | "missing" | "unknown";

export interface JobRequirement {
  id: string;
  text: string;
  kind: RequirementKind;
  source: RequirementSource;
}

export interface YearsCheck {
  needed: number;
  /** Months of experience added up from the CV, or null when no dates could be read. */
  months: number | null;
  /** True or false when we can tell, null when we cannot. */
  ok: boolean | null;
}

export interface RequirementResult extends JobRequirement {
  /** Key terms from this line that appear in the CV. */
  found: string[];
  /** Key terms from this line that do not appear in the CV. */
  notFound: string[];
  years: YearsCheck | null;
  status: RequirementStatus;
  /** A tool the line asks for that is not in the CV, and one of the same kind that is. */
  near?: { asked: string; have: string };
}

export interface Experience {
  months: number;
  /** False when some roles had no readable dates, so the total may be too low. */
  complete: boolean;
}

export interface FitAnalysis {
  requirements: RequirementResult[];
  /** False when the job description had no clear requirements section. */
  hadSections: boolean;
  experience: Experience | null;
}

// ---------------------------------------------------------------------------
// Words
// ---------------------------------------------------------------------------

/** Past forms that the simple endings below cannot reach. */
const IRREGULAR: Record<string, string> = {
  led: "lead",
  built: "build",
  ran: "run",
  grew: "grow",
  drove: "drive",
  sold: "sell",
  bought: "buy",
  won: "win",
  wrote: "write",
  written: "write",
  took: "take",
  made: "make",
  held: "hold",
  taught: "teach",
  oversaw: "oversee",
  brought: "bring",
  spent: "spend",
  began: "begin",
  kept: "keep",
  met: "meet",
  paid: "pay",
  sent: "send",
  undertook: "undertake",
  /** Canva is a design tool, and Canvas is where courses are kept. */
  canvas: "canvas",
  analysis: "analys",
  analyses: "analys",
  analyse: "analys",
  analyze: "analys",
  analysed: "analys",
  analyzed: "analys",
  analysing: "analys",
  analyzing: "analys",
  analyst: "analys",
  analysts: "analys",
  analytics: "analys",
  analytical: "analys",
};

/** "Organise" and "organize", "labour" and "labor" are one word. */
const americanSpelling = (w: string) =>
  w
    .replace(/(?<=[a-z]{3}[lntrdmg])is(?=(?:e|ed|es|er|ers|ing|ation|ations)$)/, "iz")
    .replace(/(?<=[a-z]{2}[bvlmn])our(?=s?$|ed$|ing$)/, "or")
    .replace(/(?<=[a-z]{3})tre(?=s?$)/, "ter")
    .replace(/^programme(?=s?$)/, "program");

const hasVowel = (s: string) => /[aeiouy]/.test(s);

/** Endings tried in turn, each with the shortest word it may be taken from. */
const ENDINGS: [string, number][] = [
  ["ship", 7],
  ["ation", 8],
  ["ion", 6],
  ["ment", 7],
  ["er", 5],
  ["or", 6],
  ["ical", 7],
  ["ic", 6],
  ["at", 6],
  ["e", 5],
  ["y", 6],
];

/**
 * A light stemmer: brings plurals, -ing and -ed forms, and a few common
 * endings (-ment, -er, -ion) to one shared form, so that "managed a team"
 * answers "team management". It is deliberately simple and only has to be
 * consistent between the job description and the CV.
 */
export function stem(word: string): string {
  let w = word.toLowerCase().slice(0, 40);
  if (Object.hasOwn(IRREGULAR, w)) return IRREGULAR[w] ?? w;
  if (w.length <= 3) return w;
  w = americanSpelling(w);

  if (w.endsWith("ies") && w.length > 4) w = `${w.slice(0, -3)}y`;
  else if (/(sses|shes|ches|xes)$/.test(w)) w = w.slice(0, -2);
  else if (w.endsWith("s") && !/(ss|us|is)$/.test(w)) w = w.slice(0, -1);
  if (Object.hasOwn(IRREGULAR, w)) return IRREGULAR[w] ?? w;

  if (w.endsWith("ing") && w.length > 5 && hasVowel(w.slice(0, -3))) w = w.slice(0, -3);
  else if (w.endsWith("ed") && w.length > 4 && hasVowel(w.slice(0, -2))) w = w.slice(0, -2);

  for (let pass = 0; pass < 4; pass++) {
    const ending = ENDINGS.find(
      ([end, min]) => w.endsWith(end) && w.length >= min && hasVowel(w.slice(0, -end.length)),
    );
    if (!ending) break;
    w = w.slice(0, -ending[0].length);
  }
  // "plann" (from planned) and "plan" must meet, so a doubled last letter is halved.
  if (w.length > 3 && w[w.length - 1] === w[w.length - 2]) w = w.slice(0, -1);
  return w;
}

/**
 * Words that say nothing about the job itself: everyday words, and the filler
 * that fills job descriptions ("strong", "proven", "experience", "skills").
 */
const COMMON_WORDS = `annum exceed a an the and or but of in on at to for with by from as is are was were be been being am
will would should shall can could may might must have has had having do does did done you your yours we our us
they their them he she it its this that these those who whom whose what which when where why how all any some
such other others another etc eg ie per via within across into onto over under about above below between among
through throughout during before after also including include includes included well more most less least than
then not no nor both either neither each every if else while up out off new own able ability abilities strong
strongly excellent good great proven demonstrated demonstrable demonstrate solid deep sound exceptional
outstanding relevant related similar equivalent preferred preferably prefer required require requires
requirement requirements minimum maximum plus bonus nice desirable desired ideally ideal experience experienced
experiences expertise knowledge understanding understand familiarity familiar exposure background track record
skills skill skilled working work works worked role roles position positions candidate candidates applicant
year years yrs yr level levels high highly hands like using use used ensure ensuring various multiple several
many much key effectively effective successfully successful need needs needed looking look someone person
people environment fast paced team teams large small big complex senior junior mid full part time day days
based responsibility responsibilities responsible duties duty degree field discipline institute institution
university college exp reputed recognised recognized premier tier accredited qualification qualifications qualified
attitude mindset passion passionate motivated self starter player oriented orientation driven comfortable
willing willingness eager keen proactive dynamic best better just only very really quite one first second
least there here get gets got inter min proficient proficiency proficiently procedure procedures know knows knowing make makes take takes come comes help helps join joining advantage optional
added would great have having mandatory essential must should excellent communication interpersonal
please note apply applying job jobs opportunity company organisation organization firm business unit`;
/** Words kept even though the list above would drop them. "business" and "communication" carry meaning. */
const KEEP = new Set(["business", "communication", "people", "one"]);
export const STOP = new Set(
  COMMON_WORDS.split(/\s+/)
    .filter((w) => w && !KEEP.has(w))
    .flatMap((w) => [w, stem(w)]),
);

export const WORD = /(?<![A-Za-z0-9])[A-Za-z][A-Za-z0-9+#]{0,39}/g;

interface KeyWord {
  /** The word as shown to the person. */
  shown: string;
  stem: string;
  /** True when this word directly follows the previous kept word in the text. */
  followsPrevious: boolean;
}

/** The meaningful words of a piece of text, in order, without repeats. */
function keyWords(text: string): KeyWord[] {
  const out: KeyWord[] = [];
  const seen = new Set<string>();
  let lastEnd = -1;
  let lastKept = false;
  for (const m of text.matchAll(WORD)) {
    const raw = m[0];
    const start = m.index ?? 0;
    const acronym = raw.length >= 2 && raw === raw.toUpperCase() && /[A-Z]/.test(raw);
    const lower = raw.toLowerCase();
    const s = stem(lower);
    const keep = (raw.length >= 3 || acronym) && !STOP.has(lower) && !STOP.has(s);
    const touching = lastEnd >= 0 && /^[ ]{1,2}$/.test(text.slice(lastEnd, start));
    if (keep && !seen.has(s)) {
      seen.add(s);
      out.push({ shown: acronym ? raw : lower, stem: s, followsPrevious: lastKept && touching });
      lastKept = true;
    } else {
      lastKept = false;
    }
    lastEnd = start + raw.length;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Degrees and obvious synonyms
// ---------------------------------------------------------------------------

export type DegreeLevel = "bachelor" | "master" | "doctorate" | "professional";

export interface Degree {
  id: string;
  level: DegreeLevel;
  /** True for "a bachelor's degree" or "a master's degree" with no subject named. */
  anyOfLevel?: boolean;
  /** Short degree names are matched with their capitals, so "be" and "ca" are never read as degrees. */
  pattern: RegExp;
}

export const DEGREES: Degree[] = [
  {
    id: "mba",
    level: "master",
    pattern:
      /\bM\.?B\.?A\b\.?|\bPGDM\b|\bPGDBM\b|\bPGDBA\b|\bPGPM?\b|[Mm]aster of [Bb]usiness [Aa]dministration|[Pp]ost[- ]?[Gg]raduate [Dd]iploma in (?:[Bb]usiness )?[Mm]anagement/g,
  },
  {
    id: "btech",
    level: "bachelor",
    pattern:
      /\bB\.? ?Tech\b\.?|\bB\.E\b\.?|\bBE\b|[Bb]achelor of (?:[Tt]echnology|[Ee]ngineering)/g,
  },
  {
    id: "mtech",
    level: "master",
    pattern: /\bM\.? ?Tech\b\.?|\bM\.E\b\.?|[Mm]aster of (?:[Tt]echnology|[Ee]ngineering)/g,
  },
  {
    id: "ca",
    level: "professional",
    pattern: /\bCA\b|\bC\.A\b\.?|\bACA\b|\bFCA\b|[Cc]hartered [Aa]ccountant/g,
  },
  { id: "cfa", level: "professional", pattern: /\bCFA\b|[Cc]hartered [Ff]inancial [Aa]nalyst/g },
  { id: "cs", level: "professional", pattern: /\bACS\b|\bFCS\b|[Cc]ompany [Ss]ecretary/g },
  {
    id: "cma",
    level: "professional",
    pattern: /\bCMA\b|\bICWA\b|[Cc]ost (?:and [Mm]anagement )?[Aa]ccountant/g,
  },
  { id: "llb", level: "bachelor", pattern: /\bLL\.?B\b\.?|[Bb]achelor of [Ll]aws?/g },
  { id: "phd", level: "doctorate", pattern: /\bPh\.? ?D\b\.?|[Dd]octorate/g },
  { id: "mcom", level: "master", pattern: /\bM\.? ?Com\b\.?|[Mm]aster of [Cc]ommerce/g },
  { id: "bcom", level: "bachelor", pattern: /\bB\.? ?Com\b\.?|[Bb]achelor of [Cc]ommerce/g },
  { id: "msc", level: "master", pattern: /\bM\.? ?Sc\b\.?|[Mm]aster of [Ss]cience/g },
  { id: "bsc", level: "bachelor", pattern: /\bB\.? ?Sc\b\.?|[Bb]achelor of [Ss]cience/g },
  { id: "mca", level: "master", pattern: /\bMCA\b|[Mm]aster of [Cc]omputer [Aa]pplications/g },
  { id: "bca", level: "bachelor", pattern: /\bBCA\b|[Bb]achelor of [Cc]omputer [Aa]pplications/g },
  {
    id: "bba",
    level: "bachelor",
    pattern: /\bBBA\b|\bBBM\b|\bBMS\b|[Bb]achelor of [Bb]usiness [A-Za-z]{1,20}/g,
  },
  { id: "ma", level: "master", pattern: /\bM\.A\b\.?|[Mm]aster of [Aa]rts/g },
  { id: "ba", level: "bachelor", pattern: /\bB\.A\b\.?|[Bb]achelor of [Aa]rts/g },
  {
    id: "any-master",
    level: "master",
    anyOfLevel: true,
    pattern:
      /[Mm]aster['’]?s(?: degree)?|[Mm]aster degree|[Pp]ost[- ]?[Gg]raduat(?:e|ion)(?: degree)?|\bPG\b/g,
  },
  {
    id: "any-bachelor",
    level: "bachelor",
    anyOfLevel: true,
    pattern: /[Bb]achelor['’]?s?(?: degree)?|\b[Gg]raduate(?: degree)?\b|\b[Gg]raduation\b/g,
  },
];

const LEVEL_RANK: Record<DegreeLevel, number> = {
  professional: 0,
  bachelor: 1,
  master: 2,
  doctorate: 3,
};

/** A pair of patterns: how a skill is asked for, and what counts as showing it in a CV. */
export interface Synonym {
  asked: RegExp;
  shown: RegExp;
  /**
   * What the person must have done before the skill may be written into their CV. A mention is
   * enough for a match, but "sent vendor invoices" is not vendor management.
   */
  done?: RegExp;
}

/** "a", "12", "all our key": what may stand between a verb and who it was done to. */
const WHO =
  "(?:(?:a|an|the|all|our|my|key|senior|external|internal|multiple|several|cross[- ]functional|third[- ]party|over|\\d{1,5}\\+?) ){0,4}";
const didTo = (verbs: string, whom: string) =>
  new RegExp(`\\b(?:${verbs}) ${WHO}(?:${whom})\\b`, "i");
const RAN =
  "manag(?:e|es|ed|ing)|le(?:d|ad|ads|ading)|oversaw|oversee(?:s|ing)?|head(?:s|ed|ing)?|supervis(?:e|es|ed|ing)";

/** Wordings that need a pattern. Plain second names live in skills.ts. */
const SYNONYMS: Synonym[] = [
  {
    asked:
      /stakeholder management|stakeholder engagement|managing stakeholders|manage stakeholders/gi,
    shown: /stakeholder/i,
    done: didTo(`${RAN}|engag(?:e|es|ed|ing)`, "stakeholders?"),
  },
  {
    asked:
      /people management|people leadership|team management|team handling|handling (?:a |large |small )?teams?|team leadership|man[- ]management|managing (?:a |large |small )?teams?|leading (?:a |large |small )?teams?|lead (?:a |large |small )?teams?|manage (?:a |large |small )?teams?/gi,
    shown:
      /team of \d|(?:managed|led|leading|managing|headed|built|grew) (?:a |the |an? )?(?:\d{1,4}[- ]\w{1,12} )?team|\d{1,4}\+? (?:direct )?reports|people management|team management|team lead|(?:managed|led|mentored|supervised|handled|handling) (?:a team|(?:\d{1,4}|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty) )/i,
    done: didTo(
      `${RAN}|mentor(?:s|ed|ing)?`,
      "(?:\\w{2,14} )?teams?(?! (?:meeting|event|building|outing|lunch))|people|staff|engineers|developers|analysts|designers|nurses|teachers|technicians|agents|executives|recruiters|accountants|associates|(?:direct )?reports(?= *(?:[.,;]|$|and|across|in))",
    ),
  },
  {
    asked: /cross[- ]functional/gi,
    shown: /cross[- ]functional|across (?:functions|teams|departments)/i,
  },
  {
    asked: /vendor management|supplier management/gi,
    shown: /vendor|supplier/i,
    done: didTo(RAN, "vendors?|suppliers?"),
  },
];

// ---------------------------------------------------------------------------
// Years of experience
// ---------------------------------------------------------------------------

const NUMBER_WORDS = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
  "twenty",
];
const YEARS_ASKED = new RegExp(
  `(?<![\\w.])(\\d{1,2}|${NUMBER_WORDS.slice(1).join("|")})\\s?\\+?\\s?(?:(?:-|–|to)\\s?\\d{1,2}\\s?\\+?\\s?)?(?:years?|yrs?)(?![a-z])\\.?`,
  "i",
);

function yearsAsked(text: string): { needed: number; rest: string } | null {
  const m = YEARS_ASKED.exec(text);
  if (!m || m[1] === undefined) return null;
  const word = NUMBER_WORDS.indexOf(m[1].toLowerCase());
  const needed = word >= 0 ? word : Number(m[1]);
  if (!Number.isFinite(needed) || needed < 1 || needed > 45) return null;
  return { needed, rest: `${text.slice(0, m.index)} | ${text.slice(m.index + m[0].length)}` };
}

/**
 * Adds up the months worked from the role dates, counting overlapping roles
 * once. Returns null when no role has dates that can be read.
 */
export function experienceMonths(roles: CvRole[], now: Date = new Date()): Experience | null {
  const spans: [number, number][] = [];
  let complete = true;
  for (const role of roles) {
    if (isTimeAway(role.heading)) continue;
    const start = monthIndex(role.startDate, now, "start");
    const end = monthIndex(role.endDate, now, "end");
    if (start === null || end === null || end < start) complete = false;
    else spans.push([start, end]);
  }
  if (!spans.length) return null;
  spans.sort((a, b) => a[0] - b[0]);
  let months = 0;
  let reach = -Infinity;
  for (const [start, end] of spans) {
    const from = Math.max(start, reach + 1);
    if (end >= from) months += end - from + 1;
    reach = Math.max(reach, end);
  }
  return { months, complete };
}

// ---------------------------------------------------------------------------
// Key terms of one requirement
// ---------------------------------------------------------------------------

export interface SpecialTerm {
  /** The term as written in the job description. */
  label: string;
  degree?: Degree;
  synonym?: Synonym;
  skill?: Skill;
  /** Other skills in the same "A, B or C" list, where any one is enough. */
  orElse?: Skill[];
  /** Other degrees in an "M.Com or CA" list, where any one is enough. */
  orDegree?: Degree[];
}

export interface Terms {
  years: number | null;
  specials: SpecialTerm[];
  words: KeyWord[];
  /** The line with the years, degrees and synonyms taken out. */
  rest: string;
}

/** Breaks one requirement line into the things that can be looked for in a CV. */
export function termsOf(text: string): Terms {
  let rest = text;
  const asked = yearsAsked(rest);
  if (asked) rest = asked.rest;

  const specials: SpecialTerm[] = [];
  const takeOut = (pattern: RegExp, make: (label: string) => SpecialTerm) => {
    let first = "";
    rest = rest.replace(pattern, (match) => {
      if (!first) first = match.trim();
      return "|".padEnd(match.length);
    });
    if (first) specials.push(make(first));
  };
  for (const degree of DEGREES) takeOut(degree.pattern, (label) => ({ label, degree }));
  // A post that names several degrees takes any of them, unless it says "and".
  const degrees = specials.flatMap((s) => (s.degree ? [s.degree] : []));
  if (degrees.length > 1 && /\bor\b|\//i.test(text)) {
    for (const special of specials) special.orDegree = degrees.filter((d) => d !== special.degree);
  }
  for (const synonym of SYNONYMS) takeOut(synonym.asked, (label) => ({ label, synonym }));

  const mentions = skillsIn(rest);
  const lists = oneIsEnough(rest, mentions);
  const taken = new Set<string>();
  for (const mention of mentions) {
    const { skill, said, index } = mention;
    rest = rest.slice(0, index) + "|".padEnd(said.length) + rest.slice(index + said.length);
    if (taken.has(skill.id)) continue;
    taken.add(skill.id);
    const list = lists.find((l) => l.includes(mention));
    const orElse = list?.map((m) => m.skill).filter((s) => s !== skill);
    specials.push(orElse?.length ? { label: said, skill, orElse } : { label: said, skill });
  }

  return { years: asked?.needed ?? null, specials, words: keyWords(rest), rest };
}

/**
 * "Clear written communication", "Fluent English": nobody shows these by naming them, so a CV
 * without the words lacks nothing. With anything else beside them, the line is read as usual.
 */
const SAID_OF_EVERYONE = new Set(
  "communication communicate communicator written write writing verbal verbally oral spoken speaking speak english fluent fluency fluently clear clearly articulate listening listener presentation"
    .split(" ")
    .map(stem),
);

const hasSomethingToCheck = (terms: Terms) =>
  terms.years !== null ||
  terms.specials.length > 0 ||
  terms.words.some((w) => !SAID_OF_EVERYONE.has(w.stem));

// ---------------------------------------------------------------------------
// Requirement lines from the job description
// ---------------------------------------------------------------------------

export type JobSection = RequirementSource | "ignore" | "none";

/** Words a section heading in a job description is built from. */
const HEADING_WORDS = new Set(
  `key required requirements requirement minimum basic essential essentials job role roles core your the our main
primary desired preferred after additional technical professional educational education qualifications qualification
skills skill experience and what whats you youll will ll need bring we are were re looking for must have haves
should nice good to bonus plus points responsibilities responsibility duties do be doing who about us company
benefits perks offer why join in this is a an ideal candidate profile competencies knowledge abilities day
needs jd overview summary description eligibility criteria it takes expect from expected desirable advantage mandatory
functional behavioural behavioral accountabilities result areas deliverables tasks scope of work location
compensation salary how apply expertise attributes traits personal other general specific position purpose
objectives team life at culture values tools technologies tech stack on hands great would make success
successful looks like get getting succeed with qualities equal opportunity opportunities employer employment
diversity inclusion commitment disclaimer privacy notice rewards own from ask want`.split(/\s+/),
);

const headingKeyOf = (line: string) =>
  line
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z ]/g, " ")
    .replace(/ {2,}/g, " ")
    .trim();

const NICE_HEADING =
  /\b(preferred|nice to haves?|good to haves?|bonus|plus|pluses|desirable|desired|advantage|optional|additional (skills|qualifications)|would be great)\b/;
const IGNORED_HEADING =
  /\b(about us|about the company|about company|who we are|benefits|perks|what we offer|why join|why us|compensation|salary|location|how to apply|our values|our culture|life at|company overview|whats in it for you|what you ?(?:ll|will)? get|equal opportunity|equal opportunities|equal employment opportunity|diversity|our commitment|disclaimer|privacy notice|rewards)\b/;
const DUTIES_HEADING =
  /\b(responsibilit(y|ies)|duties|what you ?(will|ll)? ?(do|be doing|own)|^you ?(?:ll|will)? ?(?:own|do|be doing)|what youll (do|be doing|own)|the role|your role|about the role|role overview|role summary|role description|job description|^jd$|job summary|day to day|accountabilities|key result areas|deliverables|tasks|scope of work|position purpose)\b/;
const MUST_HEADING =
  /\b(requirements?|required|qualifications?|must haves?|skills|eligibility|essentials?|mandatory|competencies|candidate profile|ideal candidate|who you are|about you|what you ?(will|ll)? ?(need|bring)|what youll (need|bring)|what we (?:need|ask|expect|want)|what we are looking for|what were looking for|what we are after|what were after|who we are looking for|what it takes|you should have|you have|experience|education|expertise|your profile)\b/;

/** Says which kind of section a job description heading opens, or null when the line is not a heading. */
export function jobHeading(line: string): JobSection | null {
  if (line.length > 70 || /[.,;]$/.test(line)) return null;
  const key = headingKeyOf(line);
  if (!key) return null;
  const parts = key.split(" ");
  if (/^(?:we |you )?needs?$/.test(key)) return "requirements";
  if (parts.length > 9 || !parts.every((w) => HEADING_WORDS.has(w))) return null;
  if (key === "desired candidate profile") return "requirements";
  if (NICE_HEADING.test(key)) return "preferred";
  if (IGNORED_HEADING.test(key)) return "ignore";
  if (DUTIES_HEADING.test(key)) return "responsibilities";
  if (MUST_HEADING.test(key)) return "requirements";
  return null;
}

/** A line that calls itself optional, whatever section it sits in. */
const NICE_LINE =
  /\b(preferred|preferably|nice to have|good to have|bonus|desirable|desired|advantage|advantageous|ideally|optional|(?:a|an added|big|huge|definite|be a|is a) plus)\b|\bplus[.!)]?$/i;
/** "8 years in marketing, ideally beauty": only the end of the line is optional. */
const NICE_ENDING = /^(?=(?:\S+ ){3}).{12,300},\s(?:ideally|preferably)\b/i;
/** With no sections to go by, these words mark a line as a requirement. */
const MUST_LINE = /\bmust\b|\brequired?\b|\bminimum\b|\bat least\b|\bmandatory\b|\bessential\b/i;

/** "£34,000 - £37,000 per annum", "$21.50/hr": what they pay, not what they ask. */
const MONEY = /(?:[£$€₹]|\b(?:Rs|INR|USD|AED|GBP|EUR)\b\.?)\s?\d/i;
const PAY_WORDS =
  /\b(?:salary|pay|ctc|stipend|wages?|rate|range|from|up|to|per|an?|annum|p\.?a|hour|hourly|hr|hrs|day|week|month|year|yr|yearly|annually|monthly|lakhs?|lpa|lac|k|rs|inr|usd|aed|gbp|eur|gross|net|plus|and|bonus|tips|benefits|depending|on|experience|doe|ote|basic)\b/gi;
const isPay = (line: string) => MONEY.test(line) && !/[a-z]{2}/i.test(line.replace(PAY_WORDS, " "));

/**
 * "NEBOSH IGC, minimum 5 years in construction, valid driving licence": several things asked in
 * one breath. A list of names ("Excel, SAP, Tally") or a choice ("A, B or C") stays whole.
 */
function askedInOneBreath(text: string): string[] {
  const parts = text.split(/[,;]\s(?![^()]{0,120}\))/).map((p) => p.replace(/^and\s/i, "").trim());
  const long = parts.filter((p) => p.split(" ").length >= 3).length;
  const whole =
    parts.length < 3 ||
    long < 2 ||
    long * 2 < parts.length ||
    /\bor\b/i.test(text) ||
    parts.some((p) => !p || p.split(" ").length > 9);
  return whole ? [text] : parts;
}

/** "Basic English and Kannada", not "The hospital offers meals." */
const isShortPoint = (text: string) => text.length <= 90 && !/[.!?:]$/.test(text);
const SENTENCE_BREAK = /(?<=[.;!?])\s{1,3}(?=[A-Z0-9])/;
const INLINE_HEADING = /^([A-Za-z][A-Za-z'’ -]{2,40}):\s{1,3}(\S.{0,590})$/;

/**
 * Pulls the requirement lines out of a job description. Lines under headings
 * such as "Requirements" or "What you'll need" are must-haves, lines under
 * "Preferred" or "Nice to have" are nice-to-haves, and responsibilities count
 * as nice-to-have signals. A line that itself says "preferred" or "a plus" is
 * a nice-to-have wherever it sits. With no such headings at all, only lines
 * that say must, required, minimum or a number of years are kept.
 */
export function extractRequirements(jobText: string): {
  requirements: JobRequirement[];
  hadSections: boolean;
} {
  const lines = jobLines(String(jobText ?? "").slice(0, MAX_JOB_CHARS), isBulletLine);

  // Group the lines by section, joining a wrapped line back onto the one before.
  const grouped: { section: JobSection; text: string; bullet: boolean; inline?: boolean }[] = [];
  let section: JobSection = "none";
  let canJoin = false;
  for (const { text: line, bullet, experience } of lines) {
    if (!line) {
      canJoin = false;
      continue;
    }
    if (experience) {
      grouped.push({ section: "requirements", text: line, bullet });
      canJoin = false;
      continue;
    }
    // An emoji can mark a heading as well as a point, so a marked line may be either.
    const heading = jobHeading(line) ?? (UNKNOWN_HEADING.test(line) ? "ignore" : null);
    if (!bullet || heading) {
      if (heading) {
        section = heading;
        canJoin = false;
        continue;
      }
      const inline = INLINE_HEADING.exec(line);
      const inlineSection = inline?.[1] ? jobHeading(inline[1]) : null;
      if (inline?.[2] && inlineSection) {
        section = inlineSection;
        grouped.push({ section, text: inline[2].trim(), bullet: false, inline: true });
        canJoin = true;
        continue;
      }
      const last = grouped[grouped.length - 1];
      if (canJoin && last && /^[a-z(]/.test(line) && last.text.length < MAX_LINE_CHARS) {
        last.text = `${last.text} ${line}`;
        continue;
      }
    }
    grouped.push({ section, text: line, bullet });
    canJoin = true;
  }

  const hadSections = grouped.some(
    (g) => g.section === "requirements" || g.section === "preferred",
  );
  const requirements: JobRequirement[] = [];
  const seen = new Set<string>();
  const add = (text: string, kind: RequirementKind, source: RequirementSource) => {
    const tidy = text.trim();
    const key = tidy.toLowerCase();
    if (!tidy || isPay(tidy) || seen.has(key) || requirements.length >= MAX_REQUIREMENTS) return;
    if (!hasSomethingToCheck(termsOf(tidy))) return;
    seen.add(key);
    requirements.push({ id: `r${requirements.length + 1}`, text: tidy, kind, source });
  };

  // A forwarded message names a skill or a degree in one line and the years in the next.
  // Until the first must-have, only such a line counts: the rest is the title, employer or place.
  const isMessage = !hadSections && grouped.length <= 12;
  const namesOneThing = (line: string) =>
    isMessage &&
    !(TITLE_WORD.test(line) && line.split(" ").length <= 6) &&
    termsOf(line).specials.length > 0;
  let inShortList = false;
  for (const group of grouped) {
    if (group.section === "ignore") continue;
    const pieces = group.bullet
      ? [group.text]
      : group.text
          .split(SENTENCE_BREAK)
          .slice(0, 12)
          .flatMap((s) => (group.inline ? askedInOneBreath(s) : [s]));
    for (const piece of pieces) {
      const saysOptional = NICE_LINE.test(piece) && !NICE_ENDING.test(piece);
      if (group.section === "requirements")
        add(piece, saysOptional ? "nice" : "must", "requirements");
      else if (group.section === "preferred") add(piece, "nice", "preferred");
      else if (group.section === "responsibilities") add(piece, "nice", "responsibilities");
      else if (!hadSections) {
        // No requirements section anywhere: fall back to the wording of each line.
        const saysMust = MUST_LINE.test(piece) || yearsAsked(piece) !== null;
        if (saysOptional) add(piece, "nice", "keywords");
        else if (saysMust) {
          add(piece, "must", "keywords");
          inShortList = true;
        } else if (
          (inShortList || namesOneThing(piece)) &&
          group.section === "none" &&
          isShortPoint(piece)
        )
          // A forwarded message: short lines, one thing asked in each.
          add(piece, "nice", "keywords");
      }
    }
  }
  return { requirements, hadSections };
}

// ---------------------------------------------------------------------------
// Matching against the CV
// ---------------------------------------------------------------------------

/** How much of a requirement's key terms must appear in the CV for it to count as met. */
const ENOUGH_TERMS = 0.5;

export interface CvIndex {
  text: string;
  stems: Set<string>;
  /** Pairs of stems that sit side by side in the CV, as "first second". */
  pairs: Set<string>;
  degrees: Set<string>;
  skills: SkillsShown;
  topDegree: number;
}

export function indexCv(cvText: string): CvIndex {
  const text = withCapitals(cvText.slice(0, 200_000));
  const stems = new Set<string>();
  const pairs = new Set<string>();
  let previous = "";
  let previousEnd = -1;
  for (const m of text.matchAll(WORD)) {
    const s = stem(m[0]);
    const start = m.index ?? 0;
    stems.add(s);
    if (previous && /^[ ]{1,2}$/.test(text.slice(previousEnd, start)))
      pairs.add(`${previous} ${s}`);
    previous = s;
    previousEnd = start + m[0].length;
  }
  const degrees = new Set<string>();
  let topDegree = -1;
  for (const degree of DEGREES) {
    degree.pattern.lastIndex = 0;
    if (degree.pattern.test(text)) {
      degrees.add(degree.id);
      if (degree.level !== "professional")
        topDegree = Math.max(topDegree, LEVEL_RANK[degree.level]);
    }
    degree.pattern.lastIndex = 0;
  }
  return { text, stems, pairs, degrees, skills: skillsShown(text), topDegree };
}

export function degreeShown(degree: Degree, cv: CvIndex): boolean {
  if (cv.degrees.has(degree.id)) return true;
  // "A bachelor's degree" is met by any bachelor's degree or anything above it.
  return degree.anyOfLevel === true && cv.topDegree >= LEVEL_RANK[degree.level];
}

/** True when this skill is not in the CV, but another from its "A, B or C" list is. */
export const answeredByAnother = (special: SpecialTerm, cv: CvIndex) =>
  (special.degree !== undefined &&
    special.orDegree !== undefined &&
    !degreeShown(special.degree, cv) &&
    special.orDegree.some((d) => degreeShown(d, cv))) ||
  (special.skill !== undefined &&
    special.orElse !== undefined &&
    showsSkill(special.skill, cv.skills) === null &&
    special.orElse.some((s) => showsSkill(s, cv.skills) !== null));

/** "BPO / contact centre", "Sales or business development": either one is what they ask for. */
function oneChoiceShown(rest: string, cv: CvIndex): boolean {
  const choices = rest.split(/\s?\/\s?|,?\s(?:or|and\/or)\s/i).map(keyWords);
  return (
    choices.length > 1 && choices.some((c) => c.length > 0 && c.every((w) => cv.stems.has(w.stem)))
  );
}

/** "Excel (Python required)" asks for a second thing. "Excel (pivot tables)" does not. */
const asksForMore = (inside: string) =>
  skillsIn(inside).length > 0 ||
  /\b(?:must|required?|mandatory|need(?:ed|s)?|essential)\b/i.test(inside);

function checkRequirement(
  requirement: JobRequirement,
  cv: CvIndex,
  experience: Experience | null,
): RequirementResult {
  const terms = termsOf(requirement.text);
  const found: string[] = [];
  const notFound: string[] = [];

  let near: RequirementResult["near"];
  let degreesAsked = 0;
  let degreesShown = 0;
  // Where one of a list is enough and the CV has it, the rest of the list is not asked for.
  const specials = terms.specials.filter((s) => !answeredByAnother(s, cv));
  for (const special of specials) {
    const shown = special.degree
      ? degreeShown(special.degree, cv)
      : special.skill
        ? showsSkill(special.skill, cv.skills) !== null
        : (special.synonym?.shown.test(cv.text) ?? false);
    if (special.degree) {
      degreesAsked++;
      if (shown) degreesShown++;
    }
    const like = !shown && special.skill ? nearSkill(special.skill, cv.skills) : null;
    if (like) near ??= { asked: special.label, have: like.said };
    (shown ? found : notFound).push(special.label);
  }

  const inCv = terms.words.map((w) => cv.stems.has(w.stem));
  terms.words.forEach((word, i) => {
    const before = terms.words[i - 1];
    const joined =
      inCv[i] &&
      before &&
      inCv[i - 1] &&
      word.followsPrevious &&
      cv.pairs.has(`${before.stem} ${word.stem}`);
    if (joined && found.length) {
      // Both words sit side by side in the CV too, so show them as one phrase.
      found[found.length - 1] = `${found[found.length - 1]} ${word.shown}`;
    } else {
      (inCv[i] ? found : notFound).push(word.shown);
    }
  });

  const total = specials.length + terms.words.length;
  const matched =
    specials.length - notFound.filter((n) => specials.some((s) => s.label === n)).length;
  const wordsMatched = inCv.filter(Boolean).length;
  // "MS Excel (VLOOKUP, pivot tables)": the brackets spell out what is asked for before them.
  const plain = requirement.text
    .replace(/\s\(([^()]{0,120})\)/g, (all, inside: string) => (asksForMore(inside) ? all : ""))
    .trim();
  // "Marketing, ideally in beauty": what comes after "ideally" is not a condition.
  const mainPart = NICE_ENDING.test(requirement.text)
    ? requirement.text.replace(/,\s(?:ideally|preferably)\b.*$/i, "")
    : null;
  const enoughTerms =
    total === 0 ||
    (matched + wordsMatched) / total >= ENOUGH_TERMS ||
    (!specials.length && oneChoiceShown(terms.rest, cv)) ||
    (mainPart !== null &&
      checkRequirement({ ...requirement, text: mainPart }, cv, experience).status === "met") ||
    (matched > 0 &&
      plain !== requirement.text &&
      termsOf(plain).specials.length > 0 &&
      checkRequirement({ ...requirement, text: plain }, cv, experience).status === "met");
  const degreeMissing = degreesAsked > 0 && degreesShown === 0;

  let years: YearsCheck | null = null;
  if (terms.years !== null) {
    const months = experience?.months ?? null;
    let ok: boolean | null = null;
    if (experience) {
      if (experience.months >= terms.years * 12) ok = true;
      // If some roles had no dates, the total is only a lower limit, so we cannot say "not enough".
      else if (experience.complete) ok = false;
    }
    years = { needed: terms.years, months, ok };
  }

  let status: RequirementStatus;
  if (degreeMissing || !enoughTerms || years?.ok === false) status = "missing";
  else if (years && years.ok === null) status = "unknown";
  else status = "met";

  return { ...requirement, found, notFound, years, status, ...(near ? { near } : {}) };
}

/** Compares a job description with a CV that has been read. */
export function analyseFit(
  jobText: string,
  cv: ParsedCv,
  cvText: string,
  now: Date = new Date(),
): FitAnalysis {
  const { requirements, hadSections } = extractRequirements(jobText);
  const index = indexCv(cvText);
  const experience = experienceMonths(cv.roles, now);
  return {
    requirements: requirements.map((r) => checkRequirement(r, index, experience)),
    hadSections,
    experience,
  };
}

// ---------------------------------------------------------------------------
// Score and verdict
// ---------------------------------------------------------------------------

export type Verdict = "Apply now" | "Apply after one fix" | "Stretch" | "Not this one";
/** The person's own correction for one line: "I have this" or "Doesn't apply". */
export type Override = "have" | "na";

const MUST_WEIGHT = 70;
const NICE_WEIGHT = 30;

/** The four verdicts, by score (0 to 100) and the number of must-haves missing. */
export function verdictFor(score: number, mustMissing: number): Verdict {
  if (mustMissing === 0 && score >= 80) return "Apply now";
  if (mustMissing <= 1 && score >= 65) return "Apply after one fix";
  if (mustMissing <= 2 && score >= 50) return "Stretch";
  return "Not this one";
}

export interface FitOutcome {
  /** 0 to 100, or null when there was nothing to check. */
  score: number | null;
  verdict: Verdict | null;
  mustTotal: number;
  mustMet: number;
  mustMissing: RequirementResult[];
  /** Must-haves we could not check either way (for example, years when the dates could not be read). */
  mustUnknown: number;
  niceTotal: number;
  niceMet: number;
  /** The one thing to close first, when there is one. */
  closeFirst: RequirementResult | null;
  message: string;
}

/**
 * Turns the line-by-line results into a score and a verdict, after applying
 * the person's own corrections. "I have this" counts a line as met.
 * "Doesn't apply" takes it out of the count altogether. A line we could not
 * check counts as not met in the score, but is not called missing.
 */
export function fitOutcome(analysis: FitAnalysis, overrides: Record<string, Override>): FitOutcome {
  const statusOf = (r: RequirementResult): RequirementStatus =>
    overrides[r.id] === "have" ? "met" : r.status;
  const counted = analysis.requirements.filter((r) => overrides[r.id] !== "na");
  const must = counted.filter((r) => r.kind === "must");
  const nice = counted.filter((r) => r.kind === "nice");
  const mustMet = must.filter((r) => statusOf(r) === "met").length;
  const niceMet = nice.filter((r) => statusOf(r) === "met").length;
  const mustMissing = must.filter((r) => statusOf(r) === "missing");
  const mustUnknown = must.filter((r) => statusOf(r) === "unknown");
  const base = {
    mustTotal: must.length,
    mustMet,
    mustMissing,
    mustUnknown: mustUnknown.length,
    niceTotal: nice.length,
    niceMet,
  };

  if (must.length + nice.length === 0) {
    return {
      ...base,
      score: null,
      verdict: null,
      closeFirst: null,
      message:
        "There is nothing left to check. Paste the part of the job description that lists what the job needs.",
    };
  }

  let score: number;
  if (must.length && nice.length)
    score = MUST_WEIGHT * (mustMet / must.length) + NICE_WEIGHT * (niceMet / nice.length);
  else if (must.length) score = 100 * (mustMet / must.length);
  else score = 100 * (niceMet / nice.length);
  score = Math.round(score);

  const verdict = verdictFor(score, mustMissing.length);
  const closeFirst =
    mustMissing[0] ?? mustUnknown[0] ?? nice.find((r) => statusOf(r) !== "met") ?? null;

  let message: string;
  if (verdict === "Apply now") {
    message = "Your CV shows the must-haves this job asks for.";
  } else if (verdict === "Apply after one fix") {
    if (!closeFirst)
      message =
        "Your CV shows the must-haves. A little more of the job's wording would lift the match.";
    else if (closeFirst.kind === "nice")
      message = `Your CV shows the must-haves. To strengthen it first: “${closeFirst.text}”`;
    else if (closeFirst.status === "unknown" && !mustMissing.length)
      message = `We could not check one must-have. Confirm it first: “${closeFirst.text}”`;
    else message = `One thing to close first: “${closeFirst.text}”`;
  } else if (verdict === "Stretch") {
    message = mustMissing.length
      ? `${mustMissing.length} ${mustMissing.length === 1 ? "must-have is" : "must-haves are"} not showing in your CV. Apply if you can show ${mustMissing.length === 1 ? "it" : "them"}.`
      : "The must-haves are there, but little else from the job description shows in your CV.";
  } else {
    message =
      "Too many of this job's must-haves are not showing in your CV. If the check missed things you have, mark them below.";
  }

  return { ...base, score, verdict, closeFirst, message };
}
