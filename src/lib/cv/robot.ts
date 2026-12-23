/**
 * "Robot view": what simple hiring software would read from a CV, and what gets in its way.
 *
 * Hiring systems differ, and none of them publishes its rules. This shows the simplest
 * kind: it reads the plain text straight across the page and files it under a few fields.
 * Every note comes from something found in the person's own file or text.
 */
import { nameIn } from "./draft";
import type { ParsedCv } from "./parse";

export interface FileLayout {
  kind: "pdf" | "docx";
  /** The text read straight across the page, as simple software does. */
  robotText: string;
  /** A picture of the first page, for a PDF. Kept in memory only. */
  picture: string | null;
  columns: boolean;
  headerText: string;
  textBoxes: number;
  tables: number;
  pictures: number;
}

export interface RobotField {
  label: string;
  /** What was read. Empty when nothing was found. */
  values: string[];
}

const MAX_VALUES = 6;

/** The form a hiring system fills in from a CV. */
export function robotFields(cv: ParsedCv): RobotField[] {
  const { contact } = cv;
  const section = (kind: string) =>
    cv.sections.filter((s) => s.kind === kind).flatMap((s) => s.lines);
  const one = (value: string | undefined) => (value ? [value] : []);
  return [
    { label: "Name", values: one(nameIn(cv)) },
    { label: "Email", values: one(contact.email) },
    { label: "Phone", values: one(contact.phone) },
    { label: "City", values: one(contact.city) },
    { label: "LinkedIn", values: one(contact.linkedin) },
    {
      label: "Jobs",
      values: cv.roles
        .slice(0, MAX_VALUES)
        .map((r) =>
          [r.heading, r.startDate ? `${r.startDate} – ${r.endDate}` : "no dates read"]
            .filter(Boolean)
            .join(" · "),
        ),
    },
    { label: "Education", values: section("education").slice(0, 3) },
    { label: "Skills", values: section("skills").slice(0, 3) },
  ];
}

export interface RobotNote {
  id: string;
  ok: boolean;
  title: string;
  detail?: string;
}

const USUAL_EXPERIENCE = /experience|employment|(work|career|job) history|internships?/i;
const ODD_SYMBOL = /[\uE000-\uF8FF\uFFFD]/g;

export function robotNotes(cv: ParsedCv, text: string, layout: FileLayout | null): RobotNote[] {
  const notes: RobotNote[] = [];
  const add = (id: string, ok: boolean, good: string, bad: string, detail: string) =>
    notes.push(ok ? { id, ok, title: good } : { id, ok, title: bad, detail });

  if (layout?.kind === "pdf")
    add(
      "columns",
      !layout.columns,
      "One column, read top to bottom",
      "Two columns side by side",
      "Read straight across, the two sides get mixed into the same lines. Use one column.",
    );
  if (layout?.kind === "docx") {
    add(
      "header",
      !layout.headerText,
      "Nothing hidden in the page header",
      "Text in the page header or footer",
      `Many systems skip it: “${layout.headerText.split("\n")[0]?.slice(0, 80)}”. Move it into the page.`,
    );
    add(
      "boxes",
      !layout.textBoxes,
      "No text boxes",
      `${layout.textBoxes} text ${layout.textBoxes === 1 ? "box" : "boxes"}`,
      "Words inside a text box are often lost or read last. Type them on the page.",
    );
    add(
      "tables",
      !layout.tables,
      "No tables",
      `${layout.tables} ${layout.tables === 1 ? "table" : "tables"}`,
      "Table cells can come out in the wrong order. Use plain lines.",
    );
    if (layout.pictures)
      add(
        "pictures",
        false,
        "",
        `${layout.pictures} ${layout.pictures === 1 ? "picture" : "pictures"}`,
        "Software cannot read a photo, a logo or a skills chart. Say it in words.",
      );
  }

  const odd = text.match(ODD_SYMBOL)?.length ?? 0;
  if (odd)
    add(
      "symbols",
      false,
      "",
      `${odd} ${odd === 1 ? "symbol" : "symbols"} that will not be read`,
      "These come from an icon font. Use plain bullets and words.",
    );
  const heading = cv.sections.find((s) => s.kind === "experience")?.heading ?? "";
  add(
    "heading",
    USUAL_EXPERIENCE.test(heading),
    "Finds your experience by its heading",
    heading ? `“${heading}” is an unusual heading` : "No “Experience” heading found",
    "Use the plain word “Experience” above your jobs.",
  );
  const undated = cv.roles.filter((r) => !r.startDate).length;
  if (cv.roles.length)
    add(
      "dates",
      undated === 0,
      "Reads the dates of every job",
      `${undated} ${undated === 1 ? "job has" : "jobs have"} no dates it can read`,
      "Write them like this: Apr 2019 – Mar 2022.",
    );
  return notes.sort((a, b) => Number(a.ok) - Number(b.ok));
}

/** The robot's lines, each marked when it mixes words the person wrote on separate lines. */
export function robotLines(robotText: string, text: string): { text: string; mixed: boolean }[] {
  const flat = (s: string) => s.replace(/\s+/g, " ").trim();
  const real = new Set(text.split("\n").map(flat));
  return robotText.split("\n").map((line) => ({
    text: line,
    mixed: flat(line) !== "" && !real.has(flat(line)),
  }));
}
