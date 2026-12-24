/**
 * Writes a cover letter for one job out of the person's own CV.
 *
 * There are three kinds of line in it. "fact" lines are CV lines, said by the person ("Led a
 * team of 24" becomes "I led a team of 24"), or things counted from the CV's own dates and
 * skills; each carries the CV line it came from. "own" is what the person typed themselves.
 * "plain" lines are the greeting and the goodbye, which claim nothing.
 *
 * What the job asks for and the CV does not show is never claimed. It is returned as
 * `notClaimed`, so the screen can say so.
 */
import { draftToText, isJob, latestRole, type CvDraft } from "./draft";
import { analyseFit, experienceMonths, type FitAnalysis } from "./fit";
import { firstPerson } from "./first-person";
import { jobAbout } from "./job-about";
import { matchKeywords, TITLE_WORD, type JobKeyword } from "./keywords";
import { lineScore } from "./line-score";
import { parseCv } from "./parse";
import { skillsIn, skillsShown } from "./skills";
import { listed, NOT_A_SKILL, relevance, wantedSkills } from "./tailor";

/** One CV line that could go in the letter. */
export interface LetterPoint {
  /** The id of the CV line. */
  id: string;
  /** The CV line as written. */
  line: string;
  /** The same, said by the person: "I led a team of 24". */
  said: string;
  /** Where it was done, as the CV names it. Empty when it does not say. */
  company: string;
  /** The job's keywords this line answers. */
  answers: string[];
  points: number;
}

export interface LetterFacts {
  name: string;
  contact: string[];
  title: string;
  company: string;
  /** "I have 9 years of experience and work as …", with the CV lines behind it. */
  opening: { text: string; from: string } | null;
  /** Every line that could be used, best first. */
  points: LetterPoint[];
  /** Skills the job asks for that the CV shows, in the CV's own spelling. */
  skills: { name: string; id: string }[];
  /** A tool asked for that the CV lacks, and one of the same kind that it has. */
  near: { asked: string; have: string } | null;
  notClaimed: string[];
}

/** What the person has chosen or typed. Anything left out is as the rules made it. */
export interface LetterChoices {
  title?: string;
  company?: string;
  to?: string;
  /** Why this company, in the person's own words. */
  why?: string;
  /** Ids of the CV lines used, in order. */
  picks?: string[];
  /** Lines the person has rewritten by hand, by the id of the letter line. */
  edits?: Record<string, string>;
}

export interface LetterLine {
  id: string;
  text: string;
  kind: "plain" | "fact" | "own";
  bullet: boolean;
  /** What in the CV this rests on. */
  from?: string;
  /** For a point: its CV line, so that it can be swapped. */
  pointId?: string;
  /** What the job asks for that this answers. */
  answers?: string[];
}

/** In order. A line is a whole paragraph, or one point of the list. */
export type Letter = LetterLine[];

const USUAL_POINTS = 3;
export const MAX_POINTS = 5;
const LONGEST = 260;
const WEAK =
  /^(?:I (?:am|was) (?:responsible|accountable|in charge|part|involved|helping|assisting|working|participating)|I (?:helped|assisted|worked (?:on|with)|participated|supported))\b/i;
export const STILL = /\b(?:present|current(?:ly)?|now|till date|to date|today|ongoing|date)\b/i;

/** "Accounts Manager, Contoso Foods, Kochi" is a title and a company. */
export function headingParts(heading: string): { title: string; company: string } {
  const isTitle = (p: string) => TITLE_WORD.test(p) && p.split(" ").length <= 7;
  // "Staff Nurse – ICU | Example Hospital, Kochi": the bar parts the two for us.
  const [left = "", right = ""] = heading.split(/\s*\|\s*/);
  const cut = (text: string) =>
    text
      .replace(/\s*\([^()]{0,60}\)/g, "")
      .split(/\s*(?:,|\s[-–—]\s|\sat\s|\s@\s|\s[·•]\s)\s*/)
      .map((p) => p.trim())
      .filter(Boolean);
  if (right) {
    const [title, company] = isTitle(left) ? [left, right] : [right, left];
    return isTitle(title)
      ? { title: unshouted(title), company: named(cut(company)[0] ?? "") }
      : NOBODY;
  }
  const parts = cut(heading);
  const at = parts.findIndex(isTitle);
  if (at < 0) return NOBODY;
  // The company stands right after the title or, when it came first, before it. "Category
  // Head, Home" could be a title and its field, and is taken as written only with a company
  // that says what it is.
  return { title: unshouted(parts[at] ?? ""), company: named(parts[at === 0 ? 1 : 0] ?? "") };
}
const NOBODY = { title: "", company: "" };
/** "NORTHWIND CEMENT LTD" is printed as "Northwind Cement Ltd". One word or a field is left out. */
function named(company: string): string {
  if (/^(?:client:|project\b)/i.test(company)) return "";
  if (company.split(" ").length > 6 || FIELD.test(company)) return "";
  return unshouted(company);
}
/** Capitals from end to end are how a form is filled in, not how a sentence is written. */
const unshouted = (name: string) =>
  name.length > 5 && name === name.toUpperCase() && /\s|.{8}/.test(name)
    ? name
        .toLowerCase()
        .replace(/(^|[\s(-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase())
        .replace(/\b(?:Hr|It|Hse|Bpo|Mis|Seo|Qa|Qc|Uk|Usa|Uae|Llp|Llc)\b/g, (w) => w.toUpperCase())
    : name;
const FIELD =
  /^(?:home|operations|sales|marketing|finance|maintenance|mechanical|electrical|production|quality|hr|human resources|it|engineering|products?|supply chain|logistics|retail|north|south|east|west|india|general ward|icu|sr|jr|remote|freelance|self[- ]employed)$/i;

const anA = (title: string) =>
  (/^(?:[aeiou]|HR\b|MIS\b|SEO\b)/i.test(title) || /^[FHLMNRSX][A-Z]{1,3}\b/.test(title)) &&
  !/^(?:uni|use|eu)/i.test(title)
    ? "an"
    : "a";

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** The line has this word itself. "Rural markets" says nothing about "marketing". */
const hasWord = (line: string, word: string) =>
  new RegExp(`(?<![\\w-])${escaped(word.replace(/s$/i, ""))}s?(?![\\w-])`, "i").test(line);

/** What the job asks for that one line shows by itself, in the job's words. */
function answeredBy(job: string, fit: FitAnalysis, now: Date) {
  const about = relevance(fit);
  return (line: string): { answers: string[]; points: number } => {
    const own = analyseFit(job, parseCv(line), line, now);
    const whole = matchKeywords(job, own, line).keywords.filter(
      (k) =>
        k.status !== "missing" &&
        !k.lacking.length &&
        (/\s/.test(k.text) || skillsIn(k.text).length > 0 || hasWord(line, k.text)),
    );
    const answers = whole.map((k) => k.text);
    const said = answers.join(" | ").toLowerCase();
    // Single words of a longer request: "inventory" out of "inventory control".
    const words = about(line).about.filter(
      (w) => hasWord(line, w) && !said.includes(w.toLowerCase().replace(/s$/, "")),
    );
    return {
      answers: [...answers, ...words],
      points: whole.reduce((n, k) => n + (k.kind === "must" ? 6 : 3), 0) + words.length * 1.5,
    };
  };
}

function pointsOf(draft: CvDraft, measure: ReturnType<typeof answeredBy>): LetterPoint[] {
  const out: LetterPoint[] = [];
  const seen = new Set<string>();
  const roles = draft.sections
    .filter((s) => s.kind === "experience" || s.kind === "projects")
    .flatMap((s) => s.roles.map((r) => ({ ...r, job: s.kind === "experience" && isJob(r) })))
    .filter((r) => r.job || r.lines.length);
  roles.forEach((role, i) => {
    if (role.heading && !isJob(role)) return;
    const { company } = role.job ? headingParts(role.heading) : { company: "" };
    for (const line of role.lines) {
      const said = firstPerson(line.text, STILL.test(role.dates));
      if (!said || said.length > LONGEST || seen.has(said)) continue;
      seen.add(said);
      const { answers, points } = measure(line.text);
      out.push({
        id: line.id,
        line: line.text,
        said,
        company,
        answers,
        // What is asked counts most, then how strong the line is, then how recent the job.
        points: points + lineScore(line.text).score - (WEAK.test(said) ? 6 : 0) - Math.min(i, 4),
      });
    }
  });
  return out.sort((a, b) => b.points - a.points);
}

/** The best lines that between them answer most: a second line on the same thing waits. */
export function bestPoints(points: LetterPoint[]): string[] {
  const picked: LetterPoint[] = [];
  const told = new Set<string>();
  while (picked.length < USUAL_POINTS) {
    const worth = (p: LetterPoint) => {
      const again = p.answers.filter((a) => told.has(a)).length;
      return p.points - again * 6;
    };
    const next = points
      .filter((p) => !picked.includes(p) && worth(p) > 2)
      .sort((a, b) => worth(b) - worth(a))[0];
    if (!next) break;
    picked.push(next);
    for (const a of next.answers) told.add(a);
  }
  return picked.map((p) => p.id);
}

/** Whole years of experience, never a year too many. 0 when the dates do not say. */
export function yearsOf(cvText: string, now: Date): number {
  const { roles } = parseCv(cvText);
  const experience = experienceMonths(roles, now);
  // "2017 – 2019" may have begun in December, and a letter must not say a year too many.
  const unsure = roles.some((r) => /^\d{4}$/.test(r.startDate ?? "")) ? 11 : 0;
  return experience?.complete ? Math.max(0, Math.floor((experience.months - unsure) / 12)) : 0;
}

function openingOf(draft: CvDraft, cvText: string, now: Date): LetterFacts["opening"] {
  const years = yearsOf(cvText, now);
  const role = latestRole(draft, now);
  const { title, company } = headingParts(role?.heading ?? "");
  const have = years >= 1 ? `I have ${years} ${years === 1 ? "year" : "years"} of experience` : "";
  if (!title) return have ? { text: `${have}.`, from: "The dates of your jobs" } : null;
  const post = company ? `${title} at ${company.replace(/\.$/, "")}` : title;
  const still = STILL.test(role?.dates ?? "");
  const text = have
    ? `${have}${still ? " and now work as" : ", most recently as"} ${anA(title)} ${post}.`
    : `${still ? "I now work as" : "I most recently worked as"} ${anA(title)} ${post}.`;
  return { text, from: [role?.heading, role?.dates].filter(Boolean).join(", ") };
}

export function letterFacts(draft: CvDraft, job: string, now: Date = new Date()): LetterFacts {
  const cvText = draftToText(draft);
  const fit: FitAnalysis = analyseFit(job, parseCv(cvText), cvText, now);
  const shown = skillsShown(cvText);
  const { keywords } = matchKeywords(job, fit, cvText);
  const must = (k: JobKeyword) => k.kind === "must" && k.status === "missing";
  const near = keywords.find((k) => must(k) && k.near);
  return {
    name: draft.name.trim(),
    contact: draft.contact.filter(Boolean),
    ...jobAbout(job),
    opening: openingOf(draft, cvText, now),
    points: pointsOf(draft, answeredBy(job, fit, now)),
    skills: wantedSkills(fit).flatMap(({ skill }) => {
      const ids = shown.has(skill.id) ? [skill.id] : skill.members.filter((m) => shown.has(m));
      return ids
        .filter((id) => !NOT_A_SKILL.has(id))
        .map((id) => ({ id, name: shown.get(id)?.said ?? "" }));
    }),
    near: near?.near ? { asked: near.text, have: near.near } : null,
    notClaimed: keywords.filter(must).map((k) => k.text),
  };
}

/** The lines in use: the person's choice, or the best ones. */
export const picksOf = (facts: LetterFacts, choices: LetterChoices): LetterPoint[] =>
  (choices.picks ?? bestPoints(facts.points)).flatMap(
    (id) => facts.points.find((p) => p.id === id) ?? [],
  );

/** The best line not in the letter yet. Null when all are, or when it has enough. */
export function addPoint(facts: LetterFacts, choices: LetterChoices): LetterChoices | null {
  const used = picksOf(facts, choices).map((p) => p.id);
  const next = facts.points.find((p) => !used.includes(p.id));
  return next && used.length < MAX_POINTS ? { ...choices, picks: [...used, next.id] } : null;
}

export const removePoint = (
  facts: LetterFacts,
  choices: LetterChoices,
  pointId: string,
): LetterChoices => ({
  ...choices,
  picks: picksOf(facts, choices)
    .map((p) => p.id)
    .filter((id) => id !== pointId),
});

/** Puts the next best unused line in place of one, going round. Null when there is no other. */
export function swapPoint(
  facts: LetterFacts,
  choices: LetterChoices,
  pointId: string,
): LetterChoices | null {
  const used = picksOf(facts, choices).map((p) => p.id);
  const from = facts.points.findIndex((p) => p.id === pointId);
  const round = [...facts.points.slice(from + 1), ...facts.points.slice(0, Math.max(from, 0))];
  const next = round.find((p) => !used.includes(p.id));
  if (!next || from < 0) return null;
  const { [`point:${pointId}`]: _gone, ...edits } = choices.edits ?? {};
  return { ...choices, picks: used.map((id) => (id === pointId ? next.id : id)), edits };
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The letter as it stands, with the person's choices and edits in it. */
export function writeLetter(facts: LetterFacts, choices: LetterChoices = {}): Letter {
  const title = (choices.title ?? facts.title).trim();
  const company = (choices.company ?? facts.company).trim();
  const to = choices.to?.trim();
  const why = choices.why?.trim();
  const picks = picksOf(facts, choices);

  const post = `${title ? `the ${title} role` : "this role"}${company ? ` at ${company}` : ""}`;
  const plain = (id: string, text: string): LetterLine => ({
    id,
    text,
    kind: "plain",
    bullet: false,
  });
  const apply = `I would like to apply for ${post}.`;
  const out: Letter = [
    plain("to", `Dear ${to || "hiring team"},`),
    facts.opening
      ? {
          ...plain("opening", `${apply} ${facts.opening.text}`),
          kind: "fact",
          from: facts.opening.from,
        }
      : plain("opening", apply),
  ];
  if (why) out.push({ ...plain("why", /[.!?]$/.test(why) ? why : `${why}.`), kind: "own" });

  if (picks.length) {
    // One employer for all of it is said once, not on every line.
    const only = picks.every((p) => p.company === picks[0]?.company) ? picks[0]?.company : "";
    const at = only && picks.length > 1 ? ` at ${only}` : "";
    const fits = picks.filter((p) => p.answers.length).length * 2 > picks.length;
    out.push(
      plain(
        "lead",
        fits
          ? `Here is what I have done${at} that fits what you ask for:`
          : `Here is some of what I have done${at}:`,
      ),
      ...picks.map((p, i): LetterLine => {
        const place =
          !p.company || at
            ? ""
            : p.company === picks[i - 1]?.company && !choices.edits?.[`point:${picks[i - 1]?.id}`]
              ? "Also there, "
              : `At ${p.company}, `;
        return {
          id: `point:${p.id}`,
          text: `${place ? place + p.said : capital(p.said)}.`,
          kind: "fact",
          bullet: true,
          from: p.line,
          pointId: p.id,
          answers: p.answers,
        };
      }),
    );
  }

  // Skills that the points have not already shown.
  const told = new Set(picks.flatMap((p) => skillsIn(p.line).map((m) => m.skill.id)));
  const skills = [
    ...new Map(
      facts.skills
        .filter((s) => !told.has(s.id) && s.name !== facts.near?.have)
        .map((s) => [s.id, s.name]),
    ).values(),
  ].slice(0, 4);
  const more = [
    skills.length ? `My background also includes ${listed(skills)}.` : "",
    facts.near
      ? `You also ask for ${facts.near.asked}. I know ${facts.near.have}, which does the same kind of work.`
      : "",
  ].filter(Boolean);
  if (more.length)
    out.push({
      ...plain("more", more.join(" ")),
      kind: "fact",
      from: listed([...new Set([...skills, ...(facts.near ? [facts.near.have] : [])])]),
    });

  out.push(
    plain("close", "I would be glad to talk about how I can help. Thank you for your time."),
    plain("bye", "Kind regards,"),
  );
  return out.map((l) => ({ ...l, text: choices.edits?.[l.id] ?? l.text }));
}

/** The paragraphs as they are printed. Points of one list stay together. */
function blocks(letter: Letter): LetterLine[][] {
  const out: LetterLine[][] = [];
  for (const line of letter) {
    const text = line.text.trim();
    if (!text) continue;
    const last = out[out.length - 1];
    if (line.bullet && last) last.push({ ...line, text });
    else out.push([{ ...line, text }]);
  }
  return out;
}

/** For copying into an email or a form. */
export const letterText = (letter: Letter, name: string): string =>
  blocks(letter)
    .map((lines) => lines.map((l) => (l.bullet ? `• ${l.text}` : l.text)).join("\n"))
    .join("\n\n") + (name ? `\n${name}` : "");

export const wordCount = (letter: Letter) =>
  letter.reduce((n, l) => n + (l.text.match(/\S+/g)?.length ?? 0), 0);

/** The letter as a page for the Word and PDF writers: parts without a heading. */
export const letterPage = (
  letter: Letter,
  { name, contact }: Pick<LetterFacts, "name" | "contact">,
): CvDraft => ({
  name,
  title: "",
  contact,
  sections: [
    ...blocks(letter).map((lines) => lines.map(({ text, bullet }) => ({ text, bullet }))),
    ...(name ? [[{ text: name, bullet: false }]] : []),
  ].map((lines, i) => ({
    id: `p${i}`,
    kind: "other" as const,
    heading: "",
    lines: lines.map((l, j) => ({ id: `p${i}-${j}`, ...l })),
    roles: [],
  })),
});
