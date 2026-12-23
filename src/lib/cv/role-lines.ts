/**
 * Many CVs spell a role out in a form or a sentence:
 *
 *   Organisation: Contoso Foods            Working as Senior Accountant in Northwind
 *   Designation: Area Sales Manager        Castings from Aug 2019 to till date.
 *   Duration: April 2018 to Till Date
 *
 * These rules turn both into the plain "title, company, dates" lines that the rest of the
 * reading understands. They only take labels and joining words away: every name, title and
 * date stays exactly as the person wrote it.
 */
import { findDateRange, type DateRange } from "./dates";
import { isBulletLine, looksLikeTitle } from "./lines";

type Label = "company" | "title" | "dates" | "place";

const LABELS: [RegExp, Label][] = [
  [
    /^(?:(?:name of (?:the )?)?(?:organi[sz]ation|company|employer|institution|firm)(?: name)?|worked (?:at|with))$/i,
    "company",
  ],
  [/^(?:designation|position|position held|job title|title|post|role|job role)$/i, "title"],
  [
    /^(?:duration|period|tenure|dates?|time period|from|employment period|working period)$/i,
    "dates",
  ],
  [/^(?:location|place|city|work location|job location)$/i, "place"],
];
const LABELLED = /^([A-Za-z][A-Za-z ]{2,30}?)\s{0,3}(?::-?|[–=]|\s-)\s{0,3}(\S.{0,200})$/;

function labelOf(line: string): { label: Label; value: string } | null {
  const m = LABELLED.exec(line);
  if (!m?.[1] || !m[2]) return null;
  const name = m[1].trim();
  const label = LABELS.find(([pattern]) => pattern.test(name))?.[1];
  return label ? { label, value: m[2].trim() } : null;
}

/** A run of labelled lines about one job, from line `from`. Null when it is not one. */
function readForm(lines: string[], from: number): { lines: string[]; next: number } | null {
  const seen = new Map<Label, string>();
  let i = from;
  for (; i < lines.length && i < from + 6; i++) {
    const line = lines[i] ?? "";
    // One blank line between the fields is common in text copied from a table.
    if (!line && seen.size && labelOf(lines[i + 1] ?? "")) continue;
    const field = labelOf(line);
    if (!field || seen.has(field.label)) break;
    seen.set(field.label, field.value);
  }
  const company = seen.get("company");
  const title = seen.get("title");
  const dates = seen.get("dates");
  // "Role" and "Duration" also describe a project. A job names its employer, or has all three.
  if (!company || (!title && !dates)) return null;
  if (dates && !findDateRange(dates)) return null;
  const heading = [title, company, seen.get("place")].filter(Boolean).join(", ");
  return { lines: dates ? [heading, dates] : [heading], next: i };
}

const OPENING =
  /^(?:(?:currently|presently|now)\s)?(?:working|worked|employed|associated|served|serving)\s(as|with|at|in|for)\s(?:an?\s|the\s)?/i;
const NAME_END = /[\s,.;:(–-]+$/;

/** "Worked as Sales Officer in Contoso from June 2013 to May 2016." as "title, company" and dates. */
function readSentence(line: string): string[] | null {
  const opening = OPENING.exec(line);
  const range: DateRange | null = opening ? findDateRange(line) : null;
  if (!opening || !range || range.index < opening[0].length) return null;
  // Nothing but a full stop or a bracket may follow the dates: otherwise it is a real sentence.
  if (!/^[\s.,;)]*$/.test(line.slice(range.index + range.length))) return null;
  const middle = line
    .slice(opening[0].length, range.index)
    .replace(/\s(?:from|since|during|for the period|for a period)[\s:(]*$/i, "")
    .replace(NAME_END, "");
  const titleFirst = /^as$/i.test(opening[1] ?? "");
  const parts = titleFirst
    ? /^(.{2,70}?)\s(?:in|at|with|for)\s(?:the\s)?([A-Z0-9].{1,90})$/.exec(middle)
    : /^(.{2,90}?),?\sas\s(?:an?\s|the\s)?(.{2,70})$/i.exec(middle);
  if (!parts?.[1] || !parts[2]) return null;
  const [title, company] = titleFirst ? [parts[1], parts[2]] : [parts[2], parts[1]];
  const heading = `${title.replace(NAME_END, "")}, ${company}`;
  if (heading.split(" ").length > 16) return null;
  return [heading, line.slice(range.index, range.index + range.length)];
}

const NUMBERED = /^\(?\d{1,2}[.)]\s{1,3}(?=\S)/;

/** "1. Northwind Cement Ltd" above a dated line numbers the jobs. It is not a bullet. */
function readNumbered(lines: string[], i: number): string | null {
  const line = lines[i] ?? "";
  if (!NUMBERED.test(line)) return null;
  const plain = line.replace(NUMBERED, "");
  if (!looksLikeTitle(plain.replace(/\(.{0,60}\)$/, "").trim())) return null;
  const next = lines[i + 1] ?? "";
  const dated =
    findDateRange(plain) !== null ||
    (!isBulletLine(next) && next.length <= 120 && findDateRange(next) !== null);
  return dated ? plain : null;
}

/** The same lines, with the roles written as forms and sentences made plain. */
export function plainRoleLines(lines: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < lines.length;) {
    const line = lines[i] ?? "";
    const form = labelOf(line) ? readForm(lines, i) : null;
    if (form) {
      out.push(...form.lines);
      i = form.next;
      continue;
    }
    const sentence = readSentence(line);
    if (sentence) out.push(...sentence);
    else out.push(readNumbered(lines, i) ?? line);
    i += 1;
  }
  return out;
}
