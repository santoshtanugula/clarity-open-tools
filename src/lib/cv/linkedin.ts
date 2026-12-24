/**
 * The person's LinkedIn profile, written out of their own CV: headlines to choose from, an
 * About section, their skills, and the text for each job.
 *
 * The same rule as everywhere holds: nothing is said that the CV does not say. LinkedIn is
 * public, so the phone number, email and address of the CV are never carried over.
 */
import { draftToText, isJob, latestRole, type CvDraft } from "./draft";
import { headingParts, letterFacts, STILL, yearsOf, type LetterPoint } from "./letter";
import { hasMetric, lineScore } from "./line-score";
import { EMAIL, findDateRange, phoneIn } from "./parse";
import { keyOf, skillsIn, usualSpelling } from "./skills";
import { NOT_A_SKILL } from "./tailor";

/** What LinkedIn accepts. */
export const LIMITS = { headline: 220, about: 2600, job: 2000 } as const;
/** About this much of the About section shows on a phone before "see more". */
export const FOLD = 230;

export interface Headline {
  id: "role" | "proof" | "skills" | "own" | "study";
  text: string;
  /** What this one puts first. */
  why: string;
}

export interface ProfileJob {
  id: string;
  title: string;
  company: string;
  dates: string;
  text: string;
}

export interface LinkedInProfile {
  name: string;
  headlines: Headline[];
  /** The About section, one paragraph to an entry. Points of a list are in one entry. */
  about: string[];
  skills: string[];
  jobs: ProfileJob[];
}

/** What the person has chosen or typed. Anything left out is as the rules made it. */
export interface LinkedInChoices {
  headlineId?: Headline["id"];
  headline?: string;
  about?: string;
  /** What they want next, in their own words. */
  next?: string;
}

const HEADLINE_SKILLS = 4;
const ABOUT_SKILLS = 10;
const ABOUT_POINTS = 4;
const SHORT_RESULT = 95;
const PARTED = /\s*[,|•▪●;]\s*(?![^()]*\))/;
const NOT_SKILLS = /^(?:hobbies|interests|personal|declaration|strengths)\b/i;
/** English and Hindi have a place of their own on LinkedIn. */
const LANGUAGE =
  /^(?:english|hindi|telugu|tamil|kannada|malayalam|marathi|gujarati|punjabi|bengali|urdu|odia|assamese|french|german|spanish|arabic)\b/i;
const SOFT =
  /^(?:hard ?working|team ?player|team ?work|communication(?: skills)?|good communication|quick learner|self[- ]motivated|punctual|honest|positive attitude|time management|adaptab\w+|multi-?tasking)$/i;

/** "Closed the books" is something done, and not the name of a skill. */
const DONE = /^(?:clos(?:e|ed|ing)|match(?:ed|ing)|reconciled|handled|managed)\s/i;
const DEGREE =
  /(?:^|\s)(?:[BM]\.?\s?(?:Com|Tech|Sc|A|E|Ed|B\.?A|C\.?A|Arch|Pharm|Phil|S)|LL\.?[BM]|Ph\.?\s?D|PGDM|MBBS|GNM|ANM|ITI|Diploma|Bachelor\w*|Master\w*|Degree|CA|CMA|CS)(?=[\s.,(]|$)/;

const bare = (text: string) =>
  text
    .replace(/\s+/g, " ")
    .replace(/[\s.;,]+$/, "")
    .trim();
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** A CV line that holds an email or a phone number stays on the CV. */
const isPrivate = (text: string) => EMAIL.test(text) || Boolean(phoneIn(text));

/** What the person lists as skills, then the tools their jobs show. Those a job asks for first. */
function skillsOf(draft: CvDraft, wanted: string[]): string[] {
  const listed = draft.sections
    .filter((s) => s.kind === "skills")
    .flatMap((s) => [...s.lines, ...s.roles.flatMap((r) => r.lines)])
    .filter((l) => !NOT_SKILLS.test(l.text))
    .flatMap((l) => l.text.replace(/^[A-Z][A-Za-z &/]{2,30}:\s*/, "").split(PARTED))
    .map((s) => bare(s.replace(/^and\s/i, "")))
    .filter(
      (s) =>
        s.length > 1 &&
        s.split(" ").length <= 5 &&
        !LANGUAGE.test(s) &&
        !SOFT.test(s) &&
        !DONE.test(s),
    );
  const work = draft.sections
    .filter((s) => ["experience", "projects", "achievements"].includes(s.kind))
    .flatMap((s) => [...s.lines, ...s.roles.flatMap((r) => r.lines)])
    .flatMap((l) => skillsIn(l.text))
    .filter((m) => !NOT_A_SKILL.has(m.skill.id))
    .map((m) => m.said);
  const out = new Map<string, string>();
  const ids = new Set<string>();
  for (const name of [...wanted, ...listed, ...work].flatMap((n) => n.split(PARTED))) {
    const found = skillsIn(name.replace(/\s*\(.*$/, ""));
    // "Excel" and "MS Excel" are one skill. "Excel, pivot tables" typed as one is kept whole.
    const id = found.length === 1 && found[0] ? found[0].skill.id : keyOf(name);
    if (ids.has(id) || out.has(keyOf(name)) || isPrivate(name) || DONE.test(name)) continue;
    ids.add(id);
    out.set(keyOf(name), capital(usualSpelling(name)));
  }
  return [...out.values()].slice(0, 50);
}

const MOVED = /\bfrom\s\S*\d.{0,30}?\bto\s\S*\d|\bby\s\S*\d|\d\s?%/i;

/**
 * The result to open with: one that shows a change before one that shows only a size, and
 * from the job they are in before an older one.
 */
function bestResult(points: LetterPoint[], company: string): LetterPoint | undefined {
  const worth = (p: LetterPoint) =>
    lineScore(p.line).score +
    (MOVED.test(p.line) ? 3 : 0) +
    (p.company === company ? 2 : 0) +
    Math.min(p.answers.length, 3) * 0.5;
  return points
    .filter((p) => hasMetric(p.line) && /^I (?!am |was )/.test(p.said) && !isPrivate(p.line))
    .sort((a, b) => worth(b) - worth(a))[0];
}

/** "I trained 11 nurses" as a line of a list: "Trained 11 nurses". */
const asPoint = (line: string) =>
  bare(line).replace(/^I (?!am\b|was\b|have\b)(\S)/, (_, first: string) => first.toUpperCase());

/** "B.Com, Example College, 2025 – 78%" without the year and the marks. "" when none is named. */
function studyOf(draft: CvDraft): string {
  const section = draft.sections.find((s) => s.kind === "education");
  const lines = [
    ...(section?.roles.map((r) => r.heading) ?? []),
    ...(section?.lines.map((l) => l.text) ?? []),
  ];
  const first = lines.find((l) => DEGREE.test(l)) ?? "";
  return bare(
    first.replace(/[\s(,–—-]*\b(?:19|20)\d{2}\b.*$/, "").replace(/\s*\d[\d.]*\s?%.*$/, ""),
  )
    .replace(/\s(?:in|on|from|year|passed)$/i, "")
    .slice(0, 100);
}

/** Puts parts together until the next one would not fit. */
function joined(parts: string[], limit: number): string {
  let out = "";
  for (const part of parts.filter(Boolean)) {
    const next = out ? `${out} | ${part}` : part;
    if (next.length > limit) break;
    out = next;
  }
  return out;
}

export function linkedInProfile(
  draft: CvDraft,
  job: string,
  now: Date = new Date(),
): LinkedInProfile {
  const facts = letterFacts(draft, job, now);
  const cvText = draftToText(draft);
  const years = yearsOf(cvText, now);
  const latest = latestRole(draft, now);
  const { title, company } = headingParts(latest?.heading ?? "");
  const still = STILL.test(latest?.dates ?? "");
  const skills = skillsOf(
    draft,
    facts.skills.map((s) => s.name),
  );
  const top = skills.slice(0, HEADLINE_SKILLS).join(", ");
  const best = bestResult(facts.points, company);
  const said = best ? capital(best.said.slice(2)) : "";
  const result = said.length <= SHORT_RESULT ? said : "";
  const study = studyOf(draft);
  const time = years >= 1 ? `${years} ${years === 1 ? "year" : "years"} of experience` : "";
  const own = bare(draft.title);

  const post = title && still && company ? `${title} at ${company.replace(/\.$/, "")}` : title;
  const options: Headline[] = [
    { id: "role", why: "Your job and your tools", text: post && joined([post, top], 220) },
    {
      id: "proof",
      why: "Your best result",
      text: title && result ? joined([title, result, time], LIMITS.headline) : "",
    },
    {
      id: "study",
      why: "Your studies and your tools",
      text: study && years < 2 ? joined([study, top], LIMITS.headline) : "",
    },
    {
      id: "skills",
      why: "Your experience and your tools",
      text: title && time ? joined([title, time, top], LIMITS.headline) : "",
    },
    {
      id: "own",
      why: "As your CV says it",
      text: own.length <= LIMITS.headline && own.toLowerCase() !== title.toLowerCase() ? own : "",
    },
  ];
  const headlines = options.filter(
    (h, i) => h.text && options.findIndex((o) => o.text === h.text) === i && !isPrivate(h.text),
  );

  // Who they are and their best result first: that is all a phone shows before "see more".
  const start = [
    facts.opening?.text ?? (study ? `${study}.` : ""),
    best
      ? // "I now work at Northwind. I cut …" would credit Northwind with an older job's work.
        best.company && best.company !== company
        ? `At ${best.company.replace(/\.$/, "")}, ${best.said}.`
        : `${best.said}.`
      : "",
  ].filter(Boolean);
  const points = facts.points
    .filter((p) => p !== best && !isPrivate(p.line))
    .slice(0, ABOUT_POINTS)
    .map((p) => `• ${asPoint(p.line)}`);
  const about = [
    start.join(" "),
    points.length ? ["Some of what I have done:", ...points].join("\n") : "",
    skills.length ? `Skills: ${skills.slice(0, ABOUT_SKILLS).join(", ")}` : "",
  ].filter(Boolean);

  const jobs = draft.sections
    .filter((s) => s.kind === "experience")
    .flatMap((s) => s.roles)
    .filter(isJob)
    .map((role): ProfileJob => {
      const parts = headingParts(role.heading);
      const lines = role.lines.map((l) => asPoint(l.text)).filter((l) => l && !isPrivate(l));
      let text = "";
      for (const l of lines) {
        const next = `${text}${text ? "\n" : ""}• ${l}`;
        if (next.length > LIMITS.job) break;
        text = next;
      }
      const range = findDateRange(role.dates);
      return {
        id: role.id,
        title: parts.title || role.heading,
        company: parts.company,
        dates: range ? role.dates : "",
        text,
      };
    });

  return { name: draft.name.trim(), headlines, about, skills, jobs };
}

/** The headline in use: the person's own, the one they chose, or the first. */
export const headlineOf = (profile: LinkedInProfile, choices: LinkedInChoices): string =>
  choices.headline ??
  (profile.headlines.find((h) => h.id === choices.headlineId) ?? profile.headlines[0])?.text ??
  "";

/** The About section as it stands, with what the person wants next as the last paragraph. */
export function aboutOf(profile: LinkedInProfile, choices: LinkedInChoices): string {
  if (choices.about !== undefined) return choices.about;
  const next = choices.next?.trim();
  return [...profile.about, next ? (/[.!?]$/.test(next) ? next : `${next}.`) : ""]
    .filter(Boolean)
    .join("\n\n");
}

/** The part of the About section that shows before "see more", cut between two words. */
export function firstLook(about: string): { text: string; more: boolean } {
  const flat = about.replace(/\s+/g, " ").trim();
  if (flat.length <= FOLD) return { text: flat, more: false };
  return { text: flat.slice(0, FOLD + 1).replace(/\s+\S*$/, ""), more: true };
}
