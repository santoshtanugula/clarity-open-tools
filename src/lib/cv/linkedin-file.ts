/**
 * LinkedIn's own "Save to PDF" file, put into the order of a CV.
 *
 * The file is always laid out the same way: a side column with contact details, top skills and
 * languages, then the name, the headline and the place, and then the jobs. A job there has its
 * company on one line, its title on the next and its dates under that; when someone held
 * several posts in one company, the company is named once, with the total time, and the titles
 * follow. Read as an ordinary CV the name gets lost and the jobs lose their company.
 *
 * Any other text is returned as it came.
 */
import { monthIndex } from "./dates";
import { firstPerson } from "./first-person";

const SIDE = [
  "Contact",
  "Top Skills",
  "Languages",
  "Certifications",
  "Honors-Awards",
  "Publications",
  "Patents",
];
const MAIN = ["Summary", "Experience", "Education"];
const PAGE = /^Page \d{1,3} of \d{1,3}$/;
const ADDRESS = /linkedin\.com\/in\/([\s\S]{1,140}?)\s*\(LinkedIn\)/i;

const MONTH =
  "(?:January|February|March|April|May|June|July|August|September|October|November|December) ";
const DATES = new RegExp(
  `^((?:${MONTH})?(?:19|20)\\d{2}) [-–] (Present|(?:${MONTH})?(?:19|20)\\d{2})(?: \\((.{3,40})\\))?$`,
);
const LENGTH = /^(?:(\d{1,2}) years?)?\s?(?:(\d{1,2}) months?)?$/;
const PLACE_END =
  /(?:\b(?:Area|Region|Metropolitan.*)|, (?:India|United (?:States|Kingdom|Arab Emirates)|Singapore|Canada|Australia|Germany|Ireland|Netherlands|Qatar|Oman|Kuwait|Bahrain|Saudi Arabia|Malaysia|New Zealand|France)|^India)$/;
const STUDY_YEARS = /\s*·?\s*\(((?:[A-Z][a-z]+ )?\d{4}(?: [-–] (?:[A-Z][a-z]+ )?\d{4})?)\)$/;

/** "3 years 9 months" in months. Null when the line is something else. */
function monthsIn(line: string): number | null {
  if (/^less than a year$/i.test(line)) return 1;
  const m = LENGTH.exec(line);
  return m && (m[1] || m[2]) ? Number(m[1] ?? 0) * 12 + Number(m[2] ?? 0) : null;
}

const isPlace = (line: string) =>
  line.length <= 70 && !/\d|[.:;]$/.test(line) && !/^[•·*-]/.test(line) && PLACE_END.test(line);

/** The lines of each part, by its heading. "" holds what comes before the first. */
function partsOf(lines: string[]): Map<string, string[]> {
  const parts = new Map<string, string[]>([["", []]]);
  let current = "";
  for (const line of lines) {
    const isNew = (SIDE.includes(line) || MAIN.includes(line)) && !parts.has(line);
    if (isNew) {
      current = line;
      parts.set(line, []);
    } else parts.get(current)?.push(line);
  }
  return parts;
}

const BESIDE_NAME = /\([^)]*\)|,.*$|\b(?:Dr|Mr|Mrs|Ms|Prof|CA|Er)\b\.?/g;

/** The words of a name are the words of the profile's address: "/in/asha-pillai-12". */
function isName(line: string, address: string): boolean {
  const plain = line.replace(BESIDE_NAME, " ");
  const words = (plain.toLowerCase().match(/\p{L}+/gu) ?? []).filter((w) => w.length > 2);
  if (!words.length || words.length > 5 || /\d|@|\//.test(plain)) return false;
  return words.filter((w) => address.includes(w)).length * 2 > words.length;
}

/**
 * The name, the headline and the place stand under the side column with nothing to part them
 * from its last heading. `first` is the first line of the file: the name, or "Contact".
 */
function takeTop(parts: Map<string, string[]>, address: string, first: string) {
  const own = address.toLowerCase().replace(/[^\p{L}]/gu, "");
  for (const heading of ["", ...SIDE].reverse()) {
    const lines = parts.get(heading) ?? [];
    const at = lines.findIndex((line) => line && (line === first || isName(line, own)));
    if (at < 0) continue;
    const top = lines.splice(at).filter(Boolean);
    const place = top.length > 1 && isPlace(top.at(-1) ?? "") ? (top.pop() ?? "") : "";
    return {
      name: (top[0] ?? "").replace(/\s*\([^)]*\)$/, ""),
      headline: top.slice(1).join(" "),
      place,
    };
  }
  return null;
}

/**
 * The wide column may have been read before the side one. The side column is then in the middle
 * of the jobs, between the end of the first page and the start of the second.
 */
function sideFirst(lines: string[]): string[] {
  const side = lines.indexOf("Contact");
  const page = lines.findIndex((l) => PAGE.test(l));
  if (page < 0 || side < page) return lines;
  const gap = lines.indexOf("", side);
  const end = gap < 0 ? lines.length : gap;
  return [...lines.slice(side, end), ...lines.slice(0, side), ...lines.slice(end)];
}

/** "Built 5 reports." is something done, and never the name of a company. */
const couldBeCompany = (line: string) =>
  line.length <= 80 &&
  !/^[•·*▪-]|[.:;]$/.test(line.replace(/\b(?:Ltd|Inc|Co|Corp|Pvt)\.$/i, "")) &&
  firstPerson(line, true) === null;

function jobsOf(lines: string[], now: Date): string[] {
  const all = lines.filter(Boolean);
  const out: string[] = [];
  let company = "";
  /** A company with several posts: the months it prints, and those not told of yet. */
  let group: { total: number; left: number; end: number | null } | null = null;
  let from = 0;
  const flush = (to: number) => {
    out.push(...all.slice(from, Math.max(from, to)));
  };
  for (let i = 1; i < all.length; i += 1) {
    const dates = DATES.exec(all[i] ?? "");
    if (!dates) continue;
    const start = monthIndex(dates[1], now, "start");
    const title = all[i - 1] ?? "";
    const above = all[i - 2] ?? "";
    const total = i >= from + 3 ? monthsIn(above) : null;
    if (total !== null) {
      // Company, total time, title, dates.
      flush(i - 3);
      company = all[i - 3] ?? "";
      group = { total, left: total, end: monthIndex(dates[2], now, "end") };
    } else if (i < from + 2 || (group && group.left > 0)) {
      flush(i - 1);
    } else if (couldBeCompany(above)) {
      flush(i - 2);
      company = above;
      group = null;
    } else {
      // The line above is about the last job. A company is not made up out of it.
      flush(i - 1);
      if (!group) company = "";
    }
    if (group) {
      group.left -= monthsIn(dates[3] ?? "") ?? 0;
      // With a gap between two posts the lengths do not add up, but the first month does.
      if (start !== null && group.end !== null && group.end - group.total + 1 >= start)
        group.left = 0;
    }
    from = i + 1;
    // "Kochi, Kerala, India" under the dates: the city goes beside the company.
    const place = isPlace(all[from] ?? "") ? (all[from] ?? "") : "";
    if (place) from += 1;
    if (out.length) out.push("");
    const heading = [title, company, place.split(",")[0]].filter(Boolean).join(", ");
    out.push(`${heading}    ${dates[1]} – ${dates[2]}`);
  }
  flush(all.length);
  return out;
}

/** "Example University" and "B.Com, Accounting · (2013 - 2016)" are one line of a CV. */
function studiesOf(lines: string[]): string[] {
  const out: string[] = [];
  let school = "";
  for (const line of lines.filter(Boolean)) {
    const years = STUDY_YEARS.exec(line);
    if (!years) {
      if (school) out.push(school);
      school = line;
      continue;
    }
    const course = line.slice(0, years.index).trim();
    out.push(`${[course, school].filter(Boolean).join(", ")}, ${years[1]?.replace(" - ", " – ")}`);
    school = "";
  }
  if (school) out.push(school);
  return out;
}

export function fromLinkedInFile(text: string, now: Date = new Date()): string {
  const address = ADDRESS.exec(text)?.[1]?.replace(/\s+/g, "");
  const lines = text.split(/\r?\n/).map((l) => l.replace(/\s+/g, " ").trim());
  if (!address || !lines.includes("Contact") || !lines.includes("Experience")) return text;

  const parts = partsOf(sideFirst(lines).filter((l) => !PAGE.test(l)));
  const top = takeTop(parts, address, lines.find(Boolean) ?? "");
  if (!top) return text;
  const contact = (parts.get("Contact") ?? [])
    .join(" ")
    .replace(ADDRESS, "")
    .replace(/(?:https?:\/\/)?(?:www\.)?$/, "")
    .replace(/(?:https?:\/\/)?(?:www\.)?(?=\s|$)/g, "")
    .replace(/\((?:Mobile|Home|Work|Personal|Company|Portfolio|Blog|Other)\)/g, "|")
    .split("|")
    .flatMap((c) => c.trim().split(/\s(?=\S+@)|(?<=@\S+)\s/))
    .map((c) => c.trim())
    .filter(Boolean);

  const filled = (heading: string) => (parts.get(heading) ?? []).filter(Boolean);
  const section = (heading: string, body: string[]) => (body.length ? ["", heading, ...body] : []);
  return [
    top.name,
    top.headline,
    [top.place, ...contact, `linkedin.com/in/${address}`].filter(Boolean).join(" | "),
    ...section("SUMMARY", filled("Summary")),
    ...section("EXPERIENCE", jobsOf(filled("Experience"), now)),
    ...section("SKILLS", filled("Top Skills").length ? [filled("Top Skills").join(", ")] : []),
    ...section(
      "EDUCATION",
      studiesOf(filled("Education")).flatMap((l, i) => (i ? ["", l] : [l])),
    ),
    ...section("CERTIFICATIONS", filled("Certifications")),
    ...section("AWARDS", filled("Honors-Awards")),
    ...section("PUBLICATIONS", [...filled("Publications"), ...filled("Patents")]),
    ...section("LANGUAGES", filled("Languages").length ? [filled("Languages").join(", ")] : []),
    // What came before the side column belongs nowhere, and is not thrown away.
    ...filled(""),
  ]
    .filter((line, i) => i > 1 || line)
    .join("\n");
}
