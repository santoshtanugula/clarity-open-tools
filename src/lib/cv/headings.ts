/** The headings people put above the parts of a CV, and how to tell one from a line of text. */
import { isBulletLine } from "./lines";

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
    "synopsis",
    "professional synopsis",
    "career synopsis",
    "profile synopsis",
    "professional snapshot",
    "career snapshot",
    "at a glance",
    "what i do",
    "who i am",
    "introduction",
  ],
  experience: [
    "experience",
    "work experience",
    "work",
    "career",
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
    "where i ve worked",
    "what i ve done",
    "career contour",
    "career graph",
    "career path",
    "career progression",
    "career timeline",
    "organisational scan",
    "organizational scan",
    "work profile",
    "job history",
    "jobs",
    "positions held",
    "roles",
    "roles held",
    "internship",
    "internships",
    "internship training",
    "internship and training",
    "internships training",
    "internships and training",
    "work experience and achievements",
    "experience and achievements",
    "professional experience and achievements",
    "organisational experience",
    "organizational experience",
  ],
  education: [
    "education",
    "school",
    "schooling",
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
    "qualification",
    "qualifications",
    "studies and training",
    "scholastics",
    "academia",
    "academic credentials",
    "academic record",
    "studies",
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
    "it forte",
    "it proficiency",
    "computer proficiency",
    "computer knowledge",
    "computer literacy",
    "software",
    "software skills",
    "software known",
    "computer skills",
    "computer qualification",
    "computer qualifications",
    "technical qualification",
    "technical qualifications",
    "software proficiency",
    "technical proficiency",
    "technical expertise",
    "tech stack",
    "stack",
    "toolkit",
    "what i know",
    "strengths and skills",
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
    "project profile",
    "projects profile",
    "projects handled",
    "project",
    "academic project",
    "final year project",
    "projects undertaken",
  ],
  certifications: [
    "certifications",
    "certification",
    "certificates",
    "certs",
    "licences",
    "licenses",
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
    "selected impact",
    "selected wins",
    "key wins",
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
    "extra curricular",
    "extra curriculars",
    "extracurricular",
    "extracurriculars",
    "co curricular activities",
    "positions of responsibility",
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

/** Lower-case letters and single spaces only, with "&" read as "and". */
export function headingKey(line: string): string {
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
  // "Project #1" and "Project 2:" are one project each, not the part that holds them.
  if (key === "project" && /\d/.test(line)) return null;
  // "E X P E R I E N C E": letters spaced out for show.
  if (/^(?:[a-z] ){3,40}[a-z]$/.test(key))
    return SQUASHED_LOOKUP.get(key.replace(/ /g, "")) ?? null;
  return HEADING_LOOKUP.get(key) ?? headingByLastWord(line, key);
}

/** "Teaching Experience", "Laboratory Skills": a field of work before a usual heading. */
const LAST_WORDS: Record<string, SectionKind> = {
  experience: "experience",
  internships: "experience",
  skills: "skills",
  competencies: "skills",
  qualifications: "education",
  projects: "projects",
  certifications: "certifications",
  licences: "certifications",
  licenses: "certifications",
  awards: "awards",
  achievements: "achievements",
};
/** "Head of Customer Experience" is a job, and so is "User Experience". */
const JOB_FIELDS =
  /\b(customer|user|guest|client|patient|employee|candidate|digital|brand|player|member|of|and|in|with|special|capital|it)\b/;

function headingByLastWord(line: string, key: string): SectionKind | null {
  const parts = key.split(" ");
  const last = parts[parts.length - 1] ?? "";
  if (parts.length < 2 || parts.length > 3 || /\d|[,|.–-]/.test(line)) return null;
  if (JOB_FIELDS.test(key)) return null;
  // Every word starts with a capital, or the line is plain text of someone's sentence.
  if (!line.split(" ").every((w) => /^[^a-z]/.test(w))) return null;
  return LAST_WORDS[last] ?? null;
}

const INLINE_HEADING = /^([A-Z][A-Za-z& ]{2,34}):\s+(\S.{0,1990})$/;

/** "Skills: Excel, SAP" is a heading that shares its line with the content. */
export function inlineHeading(
  line: string,
): { kind: SectionKind; heading: string; rest: string } | null {
  const m = INLINE_HEADING.exec(line);
  if (!m || m[1] === undefined || m[2] === undefined) return null;
  const kind = HEADING_LOOKUP.get(headingKey(m[1]));
  return kind ? { kind, heading: m[1].trim(), rest: m[2].trim() } : null;
}
