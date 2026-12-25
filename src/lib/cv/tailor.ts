/**
 * Tailors a CV to one job, using only what the CV already says.
 *
 * Every change is one of five kinds, and each can be seen and undone on its own:
 *
 * - "wording": the job's name for something is put beside the person's own ("procure to pay
 *   (P2P)"), only where the two are the same thing.
 * - "order": the line of a job that says most about what is asked goes first.
 * - "skills": tools the CV shows in its jobs but not under Skills are listed there, and what
 *   the job asks for comes first.
 * - "headline" and "summary": when there is none, one is made from the person's own title,
 *   dates and skills.
 *
 * What the CV does not show is never added. It is returned as `notAdded`, so the screen can
 * say so.
 */
import {
  addSummary,
  draftToText,
  editLine,
  latestRole,
  SUMMARY_LINE,
  type CvDraft,
  type DraftLine,
  type DraftSection,
} from "./draft";
import { analyseFit, experienceMonths, termsOf, type FitAnalysis } from "./fit";
import { matchKeywords, TITLE_WORD, type JobKeyword } from "./keywords";
import { PLAIN } from "./phrases";
import { stem } from "./words";
import { parseCv } from "./parse";
import { isLoosePhrase, sameThing, showsSkill, skillsIn, skillsShown, type Skill } from "./skills";

export type TailorChange =
  | { id: string; kind: "wording"; why: string; lineId: string; before: string; after: string }
  | {
      id: string;
      kind: "order";
      why: string;
      roleId: string;
      heading: string;
      before: string[];
      after: string[];
      /** The line that now comes first. */
      first: string;
    }
  | { id: string; kind: "skills"; why: string; lineId: string; before: string; after: string }
  | { id: string; kind: "headline"; why: string; before: string; after: string }
  | { id: string; kind: "summary"; why: string; before: string; after: string };

export interface Tailoring {
  changes: TailorChange[];
  /** Must-haves of the job that the CV does not show, so they were left alone. */
  notAdded: JobKeyword[];
}

/** Fields of business and things that are measured. True of a job, but nobody lists them as a skill. */
export const NOT_A_SKILL = new Set(
  "KPI OKR B2B B2C SLA ROI NPS CSAT TAT CTR CAC LTV attrition ICU OPD FMCG BFSI HRBP edtech fintech SaaS 3PL".split(
    " ",
  ),
);
/** A tailoring that has been put into the draft, with where it started from. */
export interface Tailored extends Tailoring {
  job: string;
  before: { same: number; all: number };
}

const SKILLS_LINE = "skills-line";
const SEPARATOR = /\s{0,3}[,|•▪●;]\s{0,3}/;

export interface Wanted {
  skill: Skill;
  label: string;
}

/** The skills a job asks for, must-haves first, as the job writes them. */
export function wantedSkills(fit: FitAnalysis): Wanted[] {
  const out = new Map<string, Wanted>();
  const ordered = [...fit.requirements].sort(
    (a, b) => Number(b.kind === "must") - Number(a.kind === "must"),
  );
  for (const requirement of ordered)
    for (const { skill, label } of termsOf(requirement.text).specials)
      if (skill && !out.has(skill.id)) out.set(skill.id, { skill, label });
  return [...out.values()];
}

const firstCapital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const isShort = (name: string) => /^[A-Z0-9&/+]{2,6}s?$/.test(name);

/** "Run procure to pay for…" with "P2P" gives "Run procure to pay (P2P) for…". */
function withBothNames(text: string, at: number, said: string, other: string): string | null {
  const end = at + said.length;
  // Inside or beside brackets already: a second pair would be hard to read.
  if (/^\s?[()]/.test(text.slice(end)) || /\($/.test(text.slice(0, at).trimEnd())) return null;
  const pair =
    isShort(said) && !isShort(other)
      ? `${at === 0 ? firstCapital(other) : other} (${said})`
      : `${said} (${other})`;
  return text.slice(0, at) + pair + text.slice(end);
}

const inRoles = (draft: CvDraft) =>
  draft.sections
    .filter((s) => ["experience", "projects", "achievements"].includes(s.kind))
    .flatMap((s) => [...s.lines, ...s.roles.flatMap((r) => r.lines)]);

function wordingChanges(draft: CvDraft, wanted: Wanted[], cvText: string): TailorChange[] {
  const lines = [
    ...inRoles(draft),
    ...draft.sections.filter((s) => s.kind === "summary").flatMap((s) => s.lines),
  ];
  const mentions = skillsIn(cvText);
  const used = new Set<string>();
  const out: TailorChange[] = [];
  for (const { skill, label } of wanted) {
    const own = mentions.filter((m) => m.skill.id === skill.id);
    // The CV says it the job's way somewhere already.
    if (!own.length || own.some((m) => sameThing(m.said, label) === null)) continue;
    for (const line of lines) {
      if (used.has(line.id)) continue;
      const mention = skillsIn(line.text).find((m) => m.skill.id === skill.id);
      const other = mention && sameThing(mention.said, label);
      const after = other && withBothNames(line.text, mention.index, mention.said, other);
      if (!mention || !after) continue;
      used.add(line.id);
      out.push({
        id: `wording:${line.id}`,
        kind: "wording",
        why: `The job calls it “${label}”. It is the same thing as your “${mention.said}”.`,
        lineId: line.id,
        before: line.text,
        after,
      });
      break;
    }
  }
  return out;
}

/** What a line says that the job asks for, and how much of it. */
export function relevance(fit: FitAnalysis) {
  const skills = new Map<string, { label: string; points: number }>();
  const words = new Map<string, { label: string; points: number }>();
  for (const requirement of fit.requirements) {
    const points = requirement.kind === "must" ? 2 : 1;
    const terms = termsOf(requirement.text);
    for (const { skill, label } of terms.specials) {
      if (!skill) continue;
      for (const id of [skill.id, ...skill.members])
        if (!skills.has(id)) skills.set(id, { label, points: points * 2 });
    }
    for (const w of terms.words)
      if (!words.has(w.stem) && !PLAIN.has(w.shown)) words.set(w.stem, { label: w.shown, points });
  }
  return (text: string): { points: number; about: string[] } => {
    const hits = [
      ...new Set([
        ...skillsIn(text).map((m) => skills.get(m.skill.id)),
        ...(text.match(/[A-Za-z][A-Za-z0-9+#]*/g) ?? []).map((w) => words.get(stem(w))),
      ]),
    ].filter((h) => h !== undefined);
    return {
      points: hits.reduce((n, h) => n + h.points, 0),
      about: [...new Set(hits.sort((a, b) => b.points - a.points).map((h) => h.label))],
    };
  };
}

function orderChanges(draft: CvDraft, fit: FitAnalysis): TailorChange[] {
  const measure = relevance(fit);
  const out: TailorChange[] = [];
  for (const role of draft.sections.flatMap((s) => s.roles)) {
    // Lines such as "Client: …" belong to what follows them, so such a job keeps its order.
    if (role.lines.length < 2 || !role.lines.every((l) => l.bullet)) continue;
    const measured = role.lines.map((line, i) => ({ line, i, ...measure(line.text) }));
    const sorted = [...measured].sort((a, b) => b.points - a.points || a.i - b.i);
    const top = sorted[0];
    const was = measured[0];
    if (!top || !was || top.i === 0 || top.points < was.points + 2) continue;
    // Only the best line moves. The rest keep the order the person chose.
    const after = [top.line, ...role.lines.filter((l) => l !== top.line)].map((l) => l.id);
    out.push({
      id: `order:${role.id}`,
      kind: "order",
      why: `The job asks about ${listed(top.about.slice(0, 2).map((a) => `“${a}”`))}.`,
      roleId: role.id,
      heading: role.heading,
      before: role.lines.map((l) => l.id),
      after,
      first: top.line.text,
    });
  }
  return out;
}

export const listed = (names: string[]) => names.join(", ").replace(/, ([^,]*)$/, " and $1");

/**
 * Skills a job names that a CV shows by what the person did: "Led a team of 24" shows people
 * management. Only those that fit.ts has a pattern for.
 */
function shownByDoing(draft: CvDraft, fit: FitAnalysis): string[] {
  const lines = inRoles(draft).map((l) => l.text);
  const listedText = draft.sections
    .filter((s) => s.kind === "skills")
    .flatMap((s) => s.lines.map((l) => l.text.toLowerCase()))
    .join(" ");
  const out = new Map<string, string>();
  for (const requirement of fit.requirements)
    for (const { synonym, label } of termsOf(requirement.text).specials) {
      // "Managing teams" is a sentence, not the name of a skill.
      if (!synonym || !/(?:management|engagement|leadership)$/i.test(label)) continue;
      if (listedText.includes(label.toLowerCase())) continue;
      if (lines.some((l) => synonym.done?.test(l)))
        out.set(label.toLowerCase(), firstCapital(label.toLowerCase()));
    }
  return [...out.values()];
}

function skillsChange(draft: CvDraft, wanted: Wanted[], fit: FitAnalysis): TailorChange | null {
  const section = draft.sections.find((s) => s.kind === "skills");
  const body = skillsShown(
    inRoles(draft)
      .map((l) => l.text)
      .join("\n"),
  );
  const listedNow = skillsShown((section?.lines ?? []).map((l) => l.text).join("\n"));

  const added = shownByDoing(draft, fit);
  const have = new Set(listedNow.keys());
  for (const { skill, label } of wanted) {
    if (NOT_A_SKILL.has(skill.id)) continue;
    const own = body.get(skill.id);
    if (own && !have.has(skill.id)) {
      if (isLoosePhrase(own.said)) continue;
      const other = sameThing(own.said, label);
      if (!other || isShort(own.said)) added.push(firstCapital(own.said));
      else if (isShort(other)) added.push(`${firstCapital(own.said)} (${other})`);
      else added.push(firstCapital(other));
      have.add(skill.id);
      continue;
    }
    // A kind of tool is shown by the tool itself: "BI tools (Tableau)".
    if (!skill.members.length || have.has(skill.id)) continue;
    const tool = showsSkill(skill, body);
    const id = tool && skill.members.find((m) => body.get(m) === tool);
    if (!tool || !id || have.has(id)) continue;
    added.push(`${label} (${tool.said})`);
    have.add(id);
  }

  const line = section?.lines[0];
  const items = line && !/:/.test(line.text) ? line.text.split(SEPARATOR).filter(Boolean) : [];
  if (line && items.length < 2 && !added.length) return null;
  const isWanted = (item: string) =>
    skillsIn(item).some((m) =>
      wanted.some((w) => w.skill.id === m.skill.id || w.skill.members.includes(m.skill.id)),
    );
  const first = items.filter(isWanted);
  const rest = items.filter((item) => !isWanted(item));
  const next = [...added, ...first, ...rest];
  const moved = items.length > 1 && [...first, ...rest].some((item, i) => item !== items[i]);
  if (!added.length && !moved) return null;
  // Nothing to list them in: a heading of its own needs more than one skill.
  if (!section && added.length < 2) return null;

  const why = added.length
    ? `Your jobs show ${listed(added.map((a) => `“${a}”`))}, but your skills do not list ${added.length > 1 ? "them" : "it"}.`
    : "What this job asks for now comes first.";
  // A line with a label ("Tools: …") is left as it is, with a new line above it.
  if (line && items.length)
    return {
      id: "skills",
      kind: "skills",
      why,
      lineId: line.id,
      before: line.text,
      after: next.join(", "),
    };
  return {
    id: "skills",
    kind: "skills",
    why,
    lineId: SKILLS_LINE,
    before: "",
    after: added.join(", "),
  };
}

/** "Accounts Manager, Contoso Foods" gives "Accounts Manager". */
function latestTitle(draft: CvDraft, now: Date): string {
  const role = latestRole(draft, now);
  const parts = (role?.heading ?? "")
    .split(/\s*(?:,|\||\(|\s[-–—]\s|\sat\s|\s[·•]\s)\s*/)
    .filter(Boolean);
  return parts.find((p) => TITLE_WORD.test(p) && p.split(" ").length <= 6) ?? "";
}

function openingChanges(draft: CvDraft, wanted: Wanted[], now: Date): TailorChange[] {
  const out: TailorChange[] = [];
  const title = latestTitle(draft, now);
  if (!title) return out;
  if (!draft.title.trim())
    out.push({
      id: "headline",
      kind: "headline",
      why: "Your latest job title, under your name, says who you are at a glance.",
      before: "",
      after: title,
    });
  if (draft.sections.some((s) => s.kind === "summary")) return out;
  const text = draftToText(draft);
  const experience = experienceMonths(parseCv(text).roles, now);
  const years = experience?.complete ? Math.floor(experience.months / 12) : 0;
  const cv = skillsShown(text);
  const known = wanted.flatMap(({ skill }) => {
    const shown = cv.get(skill.id) ?? showsSkill(skill, cv);
    return shown ? [shown.said] : [];
  });
  const skills = [...new Set(known)].slice(0, 3);
  if (years < 2 || skills.length < 2) return out;
  out.push({
    id: "summary",
    kind: "summary",
    why: "Your title, the years from your dates, and what you share with this job.",
    before: "",
    after: `${title} with ${years} years of experience, including ${listed(skills)}.`,
  });
  return out;
}

/** Works out every change for this job. Nothing is changed yet: see `applyChange`. */
export function tailorCv(draft: CvDraft, jobText: string, now: Date = new Date()): Tailoring {
  const cvText = draftToText(draft);
  const fit = analyseFit(jobText, parseCv(cvText), cvText, now);
  const wanted = wantedSkills(fit);
  const skills = skillsChange(draft, wanted, fit);
  return {
    changes: [
      ...openingChanges(draft, wanted, now),
      ...wordingChanges(draft, wanted, cvText),
      ...orderChanges(draft, fit),
      ...(skills ? [skills] : []),
    ],
    notAdded: matchKeywords(jobText, fit, cvText).keywords.filter(
      (k) => k.kind === "must" && k.status === "missing",
    ),
  };
}

// ---------------------------------------------------------------------------
// Putting a change in, and taking it out again
// ---------------------------------------------------------------------------

const allLines = (draft: CvDraft): DraftLine[] =>
  draft.sections.flatMap((s) => [...s.lines, ...s.roles.flatMap((r) => r.lines)]);
const lineText = (draft: CvDraft, id: string) => allLines(draft).find((l) => l.id === id)?.text;
const idsOf = (draft: CvDraft, roleId: string, known: string[]) =>
  (draft.sections.flatMap((s) => s.roles).find((r) => r.id === roleId)?.lines ?? [])
    .map((l) => l.id)
    .filter((id) => known.includes(id));

/** "on", "off", or "edited" when the person has since changed that part by hand. */
export function changeState(draft: CvDraft, change: TailorChange): "on" | "off" | "edited" {
  const is = (now: string | undefined, before: string | undefined, after: string) =>
    now === after ? "on" : now === before ? "off" : "edited";
  if (change.kind === "order") {
    const now = idsOf(draft, change.roleId, change.before).join();
    return is(now, change.before.join(), change.after.join());
  }
  if (change.kind === "headline") return is(draft.title, change.before, change.after);
  if (change.kind === "summary") {
    const summary = draft.sections.find((s) => s.kind === "summary");
    if (!summary) return "off";
    return is(lineText(draft, SUMMARY_LINE), change.before, change.after);
  }
  if (change.lineId === SKILLS_LINE)
    return is(lineText(draft, SKILLS_LINE), undefined, change.after);
  return is(lineText(draft, change.lineId), change.before, change.after);
}

const removeFrom = (draft: CvDraft, lineId: string): CvDraft => ({
  ...draft,
  sections: draft.sections
    .map((s) => ({ ...s, lines: s.lines.filter((l) => l.id !== lineId) }))
    .filter((s) => s.lines.length || s.roles.length),
});

function withSkillsLine(draft: CvDraft, text: string): CvDraft {
  const line: DraftLine = { id: SKILLS_LINE, text, bullet: false };
  if (draft.sections.some((s) => s.kind === "skills"))
    return {
      ...draft,
      sections: draft.sections.map((s) =>
        s.kind === "skills" ? { ...s, lines: [line, ...s.lines] } : s,
      ),
    };
  const section: DraftSection = {
    id: "skills",
    kind: "skills",
    heading: "Skills",
    lines: [line],
    roles: [],
  };
  // Under the experience, where the usual order has it.
  const after = draft.sections.map((s) => s.kind).lastIndexOf("experience") + 1;
  return {
    ...draft,
    sections: [...draft.sections.slice(0, after), section, ...draft.sections.slice(after)],
  };
}

function setChange(draft: CvDraft, change: TailorChange, on: boolean): CvDraft {
  if (changeState(draft, change) !== (on ? "off" : "on")) return draft;
  if (change.kind === "order") {
    const order = on ? change.after : change.before;
    const place = (l: DraftLine, i: number, lines: DraftLine[]): number => {
      const known = order.indexOf(l.id);
      // A line the person added stays under the one it was added to.
      return known >= 0 || i === 0 ? known : place(lines[i - 1] as DraftLine, i - 1, lines) + 0.5;
    };
    return {
      ...draft,
      sections: draft.sections.map((s) => ({
        ...s,
        roles: s.roles.map((r) =>
          r.id === change.roleId
            ? {
                ...r,
                lines: r.lines
                  .map((l, i, lines) => ({ l, at: place(l, i, lines) }))
                  .sort((a, b) => a.at - b.at)
                  .map(({ l }) => l),
              }
            : r,
        ),
      })),
    };
  }
  const text = on ? change.after : change.before;
  if (change.kind === "headline") return { ...draft, title: text };
  if (change.kind === "summary")
    return on ? editLine(addSummary(draft), SUMMARY_LINE, text) : removeFrom(draft, SUMMARY_LINE);
  if (change.lineId === SKILLS_LINE)
    return on ? withSkillsLine(draft, text) : removeFrom(draft, SKILLS_LINE);
  return editLine(draft, change.lineId, text);
}

/** Puts a change in. A part the person has edited by hand is never touched. */
export const applyChange = (draft: CvDraft, change: TailorChange) => setChange(draft, change, true);
/** Takes a change out again, unless the person has edited that part since. */
export const undoChange = (draft: CvDraft, change: TailorChange) => setChange(draft, change, false);

/** How many of the job's keywords the draft says in the job's own words, out of how many. */
export function wordsMatched(draft: CvDraft, jobText: string): { same: number; all: number } {
  const text = draftToText(draft);
  const { counts, keywords } = matchKeywords(
    jobText,
    analyseFit(jobText, parseCv(text), text),
    text,
  );
  return { same: counts.same, all: keywords.length };
}

/** Works out the changes and puts them all in. */
export function tailorAll(
  draft: CvDraft,
  job: string,
  now?: Date,
): { draft: CvDraft; tailored: Tailored } {
  const tailoring = tailorCv(draft, job, now);
  return {
    draft: tailoring.changes.reduce(applyChange, draft),
    tailored: { ...tailoring, job, before: wordsMatched(draft, job) },
  };
}

/** Takes every change out again, last one first. */
export const undoAll = (draft: CvDraft, { changes }: Tailoring): CvDraft =>
  [...changes].reverse().reduce(undoChange, draft);
