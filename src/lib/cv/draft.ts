/**
 * The person's CV as a clean, single-column draft they can edit and download.
 *
 * It is built from their own text by fixed rules: the parts go in the order readers expect,
 * under the usual headings, with plain bullets. No word is written for them, and none may be
 * lost: every line that fits no known part stays where it was as plain text, and
 * `leftOut` reports anything that still slipped through so the screen can say so.
 */
import { withCapitals } from "./capitals";
import { SAID_BY_DATES } from "./role-lines";
import { TITLE_WORD } from "./keywords";
import { isTimeAway } from "./lines";
import {
  cityIn,
  CONTACT_HEADING,
  EMAIL,
  findDateRange,
  isBulletLine,
  joinWrapped,
  LINKEDIN,
  looksLikeTitle,
  monthIndex,
  phoneIn,
  stripBullet,
  usualWrapWidth,
  type CvRole,
  type ParsedCv,
  type SectionKind,
} from "./parse";

export interface DraftLine {
  id: string;
  text: string;
  bullet: boolean;
}

export interface DraftRole {
  id: string;
  heading: string;
  dates: string;
  lines: DraftLine[];
}

export interface DraftSection {
  id: string;
  kind: SectionKind;
  heading: string;
  /** Lines that belong to no role. In most sections, all of them. */
  lines: DraftLine[];
  roles: DraftRole[];
}

export interface CvDraft {
  name: string;
  title: string;
  /** Contact details in the order they are printed. */
  contact: string[];
  sections: DraftSection[];
}

/** Readers look for these parts in this order. */
const ORDER: SectionKind[] = [
  "summary",
  "experience",
  "projects",
  "achievements",
  "skills",
  "education",
  "certifications",
  "awards",
  "other",
];
const USUAL_HEADING: Partial<Record<SectionKind, string>> = {
  summary: "Summary",
  experience: "Experience",
  projects: "Projects",
  achievements: "Achievements",
  skills: "Skills",
  education: "Education",
  certifications: "Certifications",
  awards: "Awards",
};

const wordsOf = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const sentenceCase = (heading: string) =>
  heading === heading.toUpperCase() ? heading.charAt(0) + heading.slice(1).toLowerCase() : heading;
/** Symbols from icon fonts, which print as empty boxes elsewhere. */
const cleanText = (text: string) =>
  text
    .replace(/[\uE000-\uF8FF\uFFFD]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// ---------------------------------------------------------------------------
// The top of the CV
// ---------------------------------------------------------------------------

const DOCUMENT_TITLE = /^(curriculum vitae|cv|resume|résumé|bio-?data)$/i;
const CONTACT_LABEL =
  /\b(e-?mail(?: id)?|(?:phone|mobile|mob|tel|contact|cell)(?: (?:no|number)\b)?|linkedin|address|location|city)\b\s{0,2}[.:–-]{0,2}/gi;

/** "Name: Anil Kumar" */
const NAME_LABEL = /^(?:full )?name\s{0,2}[:–-]\s{0,3}/i;
const CONTACT_MARK = /[|•·●◆♦■▪]/;

/** What forms and bio-data ask for. No reader needs it before the work itself. */
const PERSONAL =
  /^(?:(?:father|mother|husband|spouse|guardian)(?:'?s)?(?: name)?|date of birth|d\.?o\.?b\.?|birth ?date|age|gender|sex|marital status|nationality|religion|caste|category|passport(?: no\.?| number)?|blood group|aadhaar(?: no\.?| number)?|pan(?: no\.?| number)?)\s?[:–-]/i;
/** "Position: HSE Officer" says the title, once the label is gone. */
const TITLE_LABEL =
  /^(?:position|post|designation|job title|profession)(?: applied for)?\s?[:–-]\s?/i;
const ADDRESS_LABEL = /^(?:(?:present|permanent|current|postal|home) )?address\s?[:–-]\s?/i;

interface Header {
  name: string;
  title: string;
  contact: string[];
  /** Longer lines at the top: an unlabelled summary. */
  prose: string[];
  /** Date of birth and the like, which go to the end. */
  personal: string[];
}

function readHeader(lines: string[], cv: ParsedCv): Header {
  const { email, phone, linkedin } = cv.contact;
  const header: Header = { name: "", title: "", contact: [], prose: [], personal: [] };
  const places: string[] = [];
  const extras: string[] = [];
  for (const whole of lines.map(cleanText).filter(Boolean)) {
    if (DOCUMENT_TITLE.test(whole)) continue;
    // "zoya khan — product designer"
    const [who = "", ...after] = header.name ? [] : whole.split(/\s[–—-]\s/);
    const does = after.join(" — ");
    if (
      does &&
      !/[@|\d]/.test(does) &&
      /^[\p{L}. ']{3,40}$/u.test(who) &&
      TITLE_WORD.test(does) &&
      !TITLE_WORD.test(who)
    ) {
      header.name = /\p{Ll}/u.test(who) && who !== who.toLowerCase() ? who : titleCase(who);
      header.title = does === does.toLowerCase() ? titleCase(does) : does;
      continue;
    }
    if (PERSONAL.test(whole) && !whole.includes("|")) {
      header.personal.push(whole);
      continue;
    }
    if (ADDRESS_LABEL.test(whole) && !/[|@]/.test(whole) && phoneIn(whole) === undefined) {
      places.push(whole.replace(ADDRESS_LABEL, ""));
      continue;
    }
    const line = whole.replace(NAME_LABEL, "").replace(TITLE_LABEL, "");
    const hasDetail =
      EMAIL.test(line) || LINKEDIN.test(line) || /https?:|www\.|\.com\/|@/i.test(line);
    const isContact = hasDetail || phoneIn(line) !== undefined || CONTACT_MARK.test(line);
    if (!isContact && !header.name && line.length <= 60 && !cityIn(line)) {
      header.name = line === line.toUpperCase() ? titleCase(line) : line;
      continue;
    }
    // "Finance Manager | FP&A | Power BI" has the bars of a contact line, and is a headline.
    const [first = ""] = line.split(/\s*[|•·]\s*/);
    if (
      header.name &&
      !header.title &&
      first !== line &&
      line.length <= 220 &&
      !hasDetail &&
      phoneIn(line) === undefined &&
      !cityIn(line) &&
      TITLE_WORD.test(first)
    ) {
      header.title = line;
      continue;
    }
    if (wordsOf(line).length >= (isContact ? 26 : 9)) {
      header.prose.push(line);
      continue;
    }
    if (!isContact && header.name && !header.title && !cityIn(line) && !/\d|:/.test(line)) {
      header.title = line;
      continue;
    }
    for (const part of line.split(hasDetail ? /\s*[|•·●◆♦■▪]\s*|\s\/\s/ : /\s*[|•·●◆♦■▪]\s*/)) {
      let rest = part;
      for (const known of [email, phone, linkedin]) if (known) rest = rest.replace(known, " ");
      const useful = rest.replace(CONTACT_LABEL, " ").replace(/\s+/g, " ").trim();
      const tidy = useful.replace(/^[\s,;:–-]+|[\s,;:–-]+$/g, "");
      if (!/[\p{L}\p{N}]{2}/u.test(tidy)) continue;
      // "Kavya Raman | Bengaluru | ...": the name can share the contact line.
      if (!header.name && !cityIn(tidy) && /^[\p{L}. ']{3,50}$/u.test(tidy))
        header.name = tidy === tidy.toUpperCase() ? titleCase(tidy) : tidy;
      else if (cityIn(tidy)) places.push(tidy);
      else if (header.name && !header.title && !/\d/.test(tidy) && TITLE_WORD.test(tidy))
        header.title = tidy;
      else extras.push(tidy);
    }
  }
  header.contact = [...places, phone, email, linkedin, ...extras].filter(
    (part, i, all): part is string => !!part && all.indexOf(part) === i,
  );
  return header;
}

const titleCase = (name: string) =>
  name
    .toLowerCase()
    .replace(/(^|[\s.'-])(\p{L})/gu, (_, gap: string, l: string) => gap + l.toUpperCase());

/** The person's name, as far as it can be read from the top of the CV. */
export const nameIn = (cv: ParsedCv): string => readHeader(cv.preamble.slice(0, 25), cv).name;

// ---------------------------------------------------------------------------
// Experience, in the order it was written
// ---------------------------------------------------------------------------

/** "Job Responsibilities:" above the bullets of a job tells a reader nothing. */
const DUTIES_LABEL =
  /^(?:(?:job|key|main|major|core|roles?|duties|and|&) ){0,4}(?:responsibilit(?:y|ies)|duties)\s?[:–-]{0,2}$/i;

const datesOf = (role: CvRole) =>
  role.startDate ? `${role.startDate} – ${role.endDate ?? ""}`.trim() : "";

/** "Jan 2023 to Present": the words that join the dates are not kept with them. */
const BETWEEN_DATES = new Set(["to", "till", "until", "from", "since"]);

function readExperience(
  lines: string[],
  roles: CvRole[],
  loose: string[],
  id: () => string,
): { lines: DraftLine[]; roles: DraftRole[] } {
  const out: { lines: DraftLine[]; roles: DraftRole[] } = { lines: [], roles: [] };
  const waiting = roles.map((role) => ({
    role,
    heading: new Set(wordsOf(`${role.heading} ${role.startDate ?? ""} ${role.endDate ?? ""}`)),
  }));
  let open: { draft: DraftRole; source: (typeof waiting)[number] } | null = null;
  let bullets = [...loose];
  /** The rest of the bullet being read, which its wrapped lines still have to use up. */
  let carry = "";

  const target = () => (open ? open.draft.lines : out.lines);
  for (const raw of lines) {
    const line = cleanText(raw);
    if (!line) continue;
    const plain = stripBullet(line);

    if (carry && carry.startsWith(plain)) {
      carry = carry.slice(plain.length).trim();
      continue;
    }
    carry = "";

    const hit = bullets.findIndex((b) => cleanText(b).startsWith(plain));
    if (hit >= 0) {
      const text = cleanText(bullets[hit] ?? "");
      bullets.splice(hit, 1);
      target().push({ id: id(), text, bullet: true });
      carry = text.slice(plain.length).trim();
      continue;
    }

    if (!isBulletLine(line)) {
      const wanted = wordsOf(line.replace(/\([^()]{0,40}\)/g, " "));
      const fits = (heading: Set<string>) =>
        wanted.length > 0 && wanted.every((w) => heading.has(w) || BETWEEN_DATES.has(w));
      if (open && !open.draft.lines.length && fits(open.source.heading)) continue;
      if (DUTIES_LABEL.test(line)) continue;
      // The dates on a line of their own, however they are written.
      const own = findDateRange(line);
      const onlyDates =
        own && !/[a-z0-9]/i.test(line.slice(0, own.index) + line.slice(own.index + own.length));
      if (onlyDates && open && own.start === open.source.role.startDate) continue;
      const next = waiting[0];
      if (next && fits(next.heading)) {
        waiting.shift();
        const draft: DraftRole = {
          id: id(),
          heading: cleanText(next.role.heading),
          dates: datesOf(next.role),
          lines: [],
        };
        out.roles.push(draft);
        open = { draft, source: next };
        bullets = [...next.role.bullets];
        continue;
      }
      // A company with its own dates above the roles held there.
      const range = findDateRange(line);
      if (range && looksLikeTitle(line)) {
        const heading = line.slice(0, range.index) + line.slice(range.index + range.length);
        const draft: DraftRole = {
          id: id(),
          heading: heading.replace(/[\s|,;:()–-]+$/, "").trim(),
          dates: `${range.start} – ${range.end}`,
          lines: [],
        };
        out.roles.push(draft);
        open = { draft, source: { role: roles[0] as CvRole, heading: new Set() } };
        bullets = [];
        continue;
      }
    }
    target().push({ id: id(), text: plain, bullet: isBulletLine(line) });
  }
  return out;
}

// ---------------------------------------------------------------------------
// The whole draft
// ---------------------------------------------------------------------------

export function buildDraft(cv: ParsedCv): CvDraft {
  let n = 0;
  const id = () => `d${(n += 1)}`;
  const all = [...cv.preamble, ...cv.sections.flatMap((s) => s.lines)];
  const wrap = usualWrapWidth(all);

  // With no experience heading, the roles sit in the lines above the first heading.
  let top = cv.preamble;
  let unheaded: string[] = [];
  if (!cv.experienceHeadingFound && cv.roles.length) {
    const first = cv.roles[0] as CvRole;
    const heading = new Set(
      wordsOf(`${first.heading} ${first.startDate ?? ""} ${first.endDate ?? ""}`),
    );
    // Go up from the first role's dates until its whole heading is covered.
    let from = top.findIndex((l) => first.startDate && l.includes(first.startDate));
    const fits = (l: string) =>
      wordsOf(l).length > 0 && wordsOf(l).every((x) => heading.has(x) || BETWEEN_DATES.has(x));
    const covered = () => {
      const seen = new Set(top.slice(from, from + 4).flatMap(wordsOf));
      return wordsOf(first.heading).every((w) => seen.has(w));
    };
    while (from > 0 && !covered() && fits(top[from - 1] ?? "")) from--;
    if (from >= 0) {
      unheaded = top.slice(from);
      top = top.slice(0, from);
    }
  }
  // Contact details under a heading of their own belong at the top.
  const aboutContact = (s: { heading: string }) => CONTACT_HEADING.test(s.heading.trim());
  const contactLines = cv.sections.filter(aboutContact).flatMap((s) => s.lines);
  const header = readHeader(top, cv);
  for (const part of readHeader(["Name", ...contactLines], cv).contact)
    if (contactLines.length && !header.contact.includes(part)) header.contact.push(part);
  header.contact.sort((a, b) => Number(!!cityIn(b)) - Number(!!cityIn(a)));

  const sections: DraftSection[] = [];
  const inRoles = new Set(cv.roles.flatMap((r) => r.bullets));
  const loose = cv.achievements.filter((a) => !inRoles.has(a));
  const experienceLines = [
    ...unheaded,
    ...cv.sections.filter((s) => s.kind === "experience").flatMap((s) => s.lines),
  ];
  if (experienceLines.length) {
    const read = readExperience(experienceLines, cv.roles, loose, id);
    sections.push({ id: id(), kind: "experience", heading: "Experience", ...read });
  }

  const others = cv.sections.filter((s) => s.kind !== "experience" && !aboutContact(s));
  if (header.prose.length) {
    const prose = joinWrapped(header.prose, wrap).map((l) => ({ id: id(), ...l }));
    sections.push({ id: id(), kind: "summary", heading: "Summary", lines: prose, roles: [] });
  }
  for (const section of others) {
    const usual = USUAL_HEADING[section.kind];
    const alone = others.filter((s) => s.kind === section.kind).length === 1;
    const lines = joinWrapped(section.lines, wrap)
      .map((l) => ({ id: id(), text: cleanText(l.text), bullet: l.bullet }))
      .filter((l) => l.text);
    if (!lines.length) continue;
    sections.push({
      id: id(),
      kind: section.kind,
      heading: usual && alone ? usual : sentenceCase(section.heading),
      lines,
      roles: [],
    });
  }
  if (header.personal.length) {
    const known = sections.find((s) => /^personal/i.test(s.heading));
    const lines = header.personal.map((text) => ({ id: id(), text, bullet: false }));
    if (known) known.lines.unshift(...lines);
    else sections.push({ id: id(), kind: "other", heading: "Personal details", lines, roles: [] });
  }
  sections.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  return { name: header.name, title: header.title, contact: header.contact, sections };
}

/** The draft as plain text, laid out so that reading it again gives the same CV. */
export function draftToText(whole: CvDraft): string {
  const draft = printable(whole);
  const out: string[] = [draft.name, draft.title, draft.contact.filter(Boolean).join(" | ")];
  const add = (line: DraftLine) => {
    if (line.text.trim()) out.push(line.bullet ? `• ${line.text.trim()}` : line.text.trim());
  };
  for (const section of draft.sections) {
    out.push("", section.heading.toUpperCase());
    section.lines.forEach(add);
    section.roles.forEach((role, i) => {
      if (i > 0 || section.lines.length) out.push("");
      out.push([role.heading, role.dates].filter(Boolean).join("    "));
      role.lines.forEach(add);
    });
  }
  return `${out
    .filter((l, i) => l || i > 2)
    .join("\n")
    .trim()}\n`;
}

/** Every line of the draft that is scored: what the person did, not their degrees or skills. */
export const scoredLines = (draft: CvDraft): DraftLine[] =>
  draft.sections
    .filter((s) => ["experience", "projects", "achievements"].includes(s.kind))
    .flatMap((s) => [...s.lines, ...s.roles.flatMap((r) => r.lines)])
    .filter((l) => l.bullet && wordsOf(l.text).length >= 3);

/** Rebuilds every list of lines in the draft with `change`. */
const mapLines = (draft: CvDraft, change: (lines: DraftLine[]) => DraftLine[]): CvDraft => ({
  ...draft,
  sections: draft.sections.map((s) => ({
    ...s,
    lines: change(s.lines),
    roles: s.roles.map((r) => ({ ...r, lines: change(r.lines) })),
  })),
});

export const editLine = (draft: CvDraft, id: string, text: string): CvDraft =>
  mapLines(draft, (lines) => lines.map((l) => (l.id === id ? { ...l, text } : l)));

export const removeLine = (draft: CvDraft, id: string): CvDraft =>
  mapLines(draft, (lines) => lines.filter((l) => l.id !== id));

/** Adds an empty line of the same kind under the line with this id. */
export const addLineAfter = (draft: CvDraft, id: string, newId: string): CvDraft =>
  mapLines(draft, (lines) =>
    lines.flatMap((l) => (l.id === id ? [l, { id: newId, text: "", bullet: l.bullet }] : [l])),
  );

export const editRole = (
  draft: CvDraft,
  id: string,
  change: Partial<Pick<DraftRole, "heading" | "dates">>,
): CvDraft => ({
  ...draft,
  sections: draft.sections.map((s) => ({
    ...s,
    roles: s.roles.map((r) => (r.id === id ? { ...r, ...change } : r)),
  })),
});

export const SUMMARY_LINE = "summary-line";

/** Puts an empty summary at the top of a draft that has none. */
export const addSummary = (draft: CvDraft): CvDraft =>
  draft.sections.some((s) => s.kind === "summary")
    ? draft
    : {
        ...draft,
        sections: [
          {
            id: "summary",
            kind: "summary",
            heading: "Summary",
            lines: [{ id: SUMMARY_LINE, text: "", bullet: false }],
            roles: [],
          },
          ...draft.sections,
        ],
      };

export const isJob = (role: { heading: string }) =>
  Boolean(role.heading.trim()) && !isTimeAway(role.heading);

/**
 * The job that ended last, by its dates, wherever it stands in the CV. Null when there are
 * several and the dates of one cannot be read, because then nobody can say which it is.
 */
export function latestRole(draft: CvDraft, now: Date): DraftRole | null {
  const roles = (draft.sections.find((s) => s.kind === "experience")?.roles ?? []).filter(isJob);
  if (roles.length < 2) return roles[0] ?? null;
  const dated = roles.map((role) => {
    const range = findDateRange(role.dates);
    return {
      role,
      start: monthIndex(range?.start, now, "start"),
      end: monthIndex(range?.end, now, "end"),
    };
  });
  if (dated.some((d) => d.start === null || d.end === null)) return null;
  // A stable sort: of two alike, the one the person put first.
  dated.sort((a, b) => (b.end ?? 0) - (a.end ?? 0) || (b.start ?? 0) - (a.start ?? 0));
  return dated[0]?.role ?? null;
}

/** The draft as it is printed: no empty lines, and no heading with nothing under it. */
export function printable(draft: CvDraft): CvDraft {
  const tidy = mapLines(draft, (lines) =>
    lines.map((l) => ({ ...l, text: l.text.trim() })).filter((l) => l.text),
  );
  return {
    name: draft.name.trim(),
    title: draft.title.trim(),
    contact: draft.contact.map((c) => c.trim()).filter(Boolean),
    sections: tidy.sections
      .map((s) => ({ ...s, roles: s.roles.filter((r) => r.heading.trim() || r.lines.length) }))
      .filter((s) => s.lines.length || s.roles.length),
  };
}

const IGNORED = new Set([
  ..."m t e p curriculum vitae cv resume résumé biodata page of email e mail id phone mobile mob tel contact no linkedin address location city to till until organisation organization company employer designation position title role duration period tenure working worked job key main major core roles and responsibility responsibilities duties currently presently employed as in at with from since onwards name the an".split(
    " ",
  ),
]);

/** Lines of the original with words that are nowhere in the draft. Empty when all is well. */
export function leftOut(original: string, draft: CvDraft, cv: ParsedCv): string[] {
  const kept = new Set([
    ...wordsOf(draftToText(draft)),
    ...cv.sections.flatMap((s) => wordsOf(s.heading)),
    ...IGNORED,
  ]);
  return original
    .split("\n")
    .map(cleanText)
    .filter((line) => {
      const missing = wordsOf(
        stripBullet(line)
          .replace(SAID_BY_DATES, "")
          .replace(/\([^()]{0,40}\)/g, " "),
      ).filter((w) => !kept.has(w) && !kept.has(`20${w}`) && !kept.has(`19${w}`));
      return (
        missing.length > 0 &&
        !DOCUMENT_TITLE.test(line) &&
        !/^(page )?\d{1,3}( (of|\/) \d{1,3})?$/i.test(line)
      );
    });
}

/** What changed between the person's CV and the draft, one plain line for each rule that fired. */
export function draftChanges(cv: ParsedCv, original: string, draft: CvDraft): string[] {
  const out: string[] = [];
  const before = cv.sections.map((s) => s.heading.trim().toLowerCase());
  const renamed = draft.sections.filter(
    (s) => s.kind !== "other" && !before.includes(s.heading.toLowerCase()),
  );
  if (renamed.length && cv.sections.length)
    out.push(`Usual headings: ${renamed.map((s) => s.heading).join(", ")}`);
  const kinds = cv.sections.map((s) => ORDER.indexOf(s.kind));
  if (kinds.some((k, i) => i > 0 && k < (kinds[i - 1] ?? 0)))
    out.push("Parts put in the order recruiters read them");
  if (withCapitals(original) !== original) out.push("Capital letters put in");
  if (/[\uE000-\uF8FF\uFFFD]/.test(original)) out.push("Icon symbols taken out");
  return out;
}

/** "Kavya Raman" gives "Kavya-Raman-CV". */
export const fileNameFor = (draft: CvDraft, what = "CV") => {
  const name = draft.name.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");
  return name ? `${name}-${what}` : `My-${what}`;
};
