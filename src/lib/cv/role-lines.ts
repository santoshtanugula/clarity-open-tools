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
import { firstPerson } from "./first-person";
import { isBulletLine, looksLikeTitle, sentencesIn, stripBullet, words } from "./lines";

type Label = "client" | "company" | "title" | "dates" | "place";

const LABELS: [RegExp, Label][] = [
  [
    /^(?:(?:name of (?:the )?)?(?:organi[sz]ation|company|employer|institution|firm)(?: name)?|worked (?:at|with))$/i,
    "company",
  ],
  [/^(?:client|client name|end client|customer)$/i, "client"],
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
    // "Client: Tailspin Bank      Mar 2021 – Till Date"
    const range = field.label === "dates" ? null : findDateRange(field.value);
    const alone = range && !/[A-Za-z0-9]/.test(field.value.slice(range.index + range.length));
    if (range && alone && range.index > 0 && !seen.has("dates")) {
      seen.set("dates", field.value.slice(range.index, range.index + range.length));
      field.value = field.value.slice(0, range.index).replace(NAME_END, "");
    }
    seen.set(field.label, field.value);
  }
  // Work done for a client is said to be that. The CV may name the employer elsewhere.
  const client = seen.get("client");
  if (client && !seen.get("dates")) return null;
  const company = seen.get("company") ?? (client && `Client: ${client}`);
  const title = seen.get("title");
  const dates = seen.get("dates");
  // "Role" and "Duration" also describe a project. A job names its employer, or has all three.
  if (!company || (!title && !dates)) return null;
  if (dates && !findDateRange(dates)) return null;
  const heading = [title, company, seen.get("place")].filter(Boolean).join(", ");
  return { lines: dates ? [heading, dates] : [heading], next: i };
}

/** "2 years working experience as ...", where the dates that follow say the same. */
export const SAID_BY_DATES =
  /^(?:\d{1,2}(?:\.\d)?\s?\+?|one|two|three|four|five)\s(?:years?|yrs?|months?)\s(?:of\s)?(?:(?:work|working|job)\s)?experience\s(?=(?:as|in|at|with)\s)/i;
const OPENING =
  /^(?:(?:currently|presently|now)\s)?(?:working|worked|employed|associated|served|serving)\s(as|with|at|in|for)\s(?:an?\s|the\s)?/i;
const NAME_END = /[\s,.;:(–-]+$/;

/** "Worked as Sales Officer in Contoso from June 2013 to May 2016." as "title, company" and dates. */
function readSentence(whole: string): string[] | null {
  const line = whole.replace(SAID_BY_DATES, "Working ");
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
    ? /^(.{2,70}?)\s(?:in|at|with|for|IN|AT|WITH|FOR)\s(?:the\s)?([A-Z0-9].{1,90})$/.exec(middle)
    : /^(.{2,90}?),?\sas\s(?:an?\s|the\s)?(.{2,70})$/i.exec(middle);
  if (!parts?.[1] || !parts[2]) return null;
  const [title, company] = titleFirst ? [parts[1], parts[2]] : [parts[2], parts[1]];
  const heading = `${title.replace(NAME_END, "")}, ${company}`;
  if (heading.split(" ").length > 16) return null;
  return [heading, line.slice(range.index, range.index + range.length)];
}

/** "Driver at Fabrikam Travels (2019 to 2022). Drove airport cabs at night." */
const BRACKETED =
  /^([A-Z][A-Za-z &/-]{2,50}?)\s(?:in|at|with)\s([A-Z0-9][^().]{1,70}?)\s?\(([^()]{4,40})\)[.:,]?(?:\s+(\S.{0,1500}))?$/;
const DID_SOMETHING = /^\S+(?:ed|ing)\b|^(?:led|built|ran|won|grew|cut|made|taught|sold)\b/i;

function readBracketed(line: string): string[] | null {
  const m = isBulletLine(line) ? null : BRACKETED.exec(line);
  const range = m?.[3] ? findDateRange(m[3]) : null;
  if (!m?.[1] || !m[2] || !m[3] || !range) return null;
  if (DID_SOMETHING.test(m[1]) || words(m[1]).length > 5) return null;
  const points = m[4] ? sentencesIn(m[4]) : [];
  const done = points.length > 0 && points.every((p) => words(p).length >= 3);
  return [`${m[1]}, ${m[2]}`, m[3], ...(done ? points.map((p) => `• ${p}`) : m[4] ? [m[4]] : [])];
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

/** "Payroll: Run payroll for 620 employees" is a point with a label. "Project: ..." is not. */
const POINT_LABEL =
  /^(?!(?:project|client|role|environment|description|tools|technolog|location|team size|domain|website|platform))[A-Z][A-Za-z/&' ]{1,30}:\s(?=(?:\S+\s){3})/i;
const isLabelledPoint = (line: string) =>
  POINT_LABEL.test(line) && firstPerson(line, true) !== null;

const PARAGRAPH_CHARS = 90;
/**
 * Work told in paragraphs, with each sentence made a point of its own. A paragraph that a PDF
 * has cut into lines is joined first. Lists, headings and single sentences stay as they are.
 */
export function pointsFromProse(lines: string[], wrapWidth: number): string[] {
  const out: string[] = [];
  let converted = false;
  for (let i = 0; i < lines.length;) {
    const line = lines[i] ?? "";
    if (isLabelledPoint(line)) {
      out.push(...sentencesIn(line).map((s) => `• ${s}`));
      converted = true;
      i += 1;
      continue;
    }
    const running = (text: string) =>
      Boolean(text) && !isBulletLine(text) && !looksLikeTitle(text) && !findDateRange(text);
    let next = i + 1;
    let whole = line;
    if (running(line)) {
      // Every line but the last runs to the edge of the page.
      while (
        (lines[next - 1] ?? "").length >= wrapWidth * 0.75 &&
        lines[next] &&
        !isBulletLine(lines[next] ?? "") &&
        !looksLikeTitle(lines[next] ?? "")
      ) {
        whole += ` ${lines[next] ?? ""}`;
        next += 1;
      }
    }
    const sentences = running(line) && whole.length >= PARAGRAPH_CHARS ? sentencesIn(whole) : [];
    const isWork = (s: string) => /^We\s/.test(s) || firstPerson(s, true) !== null;
    // "Contoso runs 40 stores. It was founded in 1998." is about the company, not the work.
    const real =
      sentences.length > 1 &&
      sentences.every((s) => words(s).length >= 3) &&
      sentences.filter(isWork).length * 2 >= sentences.length;
    if (real) {
      out.push(...sentences.map((s) => `• ${s}`));
      converted = true;
    } else out.push(...lines.slice(i, next));
    i = next;
  }
  // Once some points are marked, a sentence standing by itself has to be marked too.
  return converted
    ? out.map((line) =>
        !isBulletLine(line) &&
        words(line).length >= 4 &&
        !looksLikeTitle(line) &&
        !findDateRange(line) &&
        firstPerson(line, true) !== null
          ? `• ${line}`
          : line,
      )
    : out;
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
    // "➢ Worked as Accountant in Contoso from 2018 to 2020." is a job, though it has a bullet.
    const sentence =
      readSentence(isBulletLine(line) ? stripBullet(line) : line) ?? readBracketed(line);
    if (sentence) out.push(...sentence);
    else out.push(readNumbered(lines, i) ?? line);
    i += 1;
  }
  return out;
}
