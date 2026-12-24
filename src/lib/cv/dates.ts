/** Finds the dates people write beside a job, and compares them. Every pattern is bounded. */

/** A single line longer than this is cut. No CV line is ever this long. */
export const MAX_LINE_CHARS = 2_000;

const MONTH_NAMES = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];
const MONTH =
  "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const YEAR = "(?:19|20)\\d{2}";
const DAY = "(?:0?[1-9]|[12]\\d|3[01])";
const MONTH_NUMBER = "(?:0?[1-9]|1[0-2])";
/**
 * One date: "Apr 2019", "1 April 2019", "01-Apr-2019", "Apr'19", "Apr-19", "04/2019",
 * "01/04/2019", "2019-04" or "2019".
 */
const ONE_DATE =
  `(?:(?:${DAY}(?:st|nd|rd|th)?[\\s-])?${MONTH}\\.?,?(?:\\s{0,2}|-)'?(?:${YEAR}|\\d{2})(?!\\d)` +
  `|(?:${DAY}[/.-])?${MONTH_NUMBER}\\s?[/.]\\s?${YEAR}` +
  `|${YEAR}[-/.](?:0[1-9]|1[0-2])(?!\\d)` +
  `|${YEAR})`;
const STILL_HERE =
  "(?:present|current(?:ly)?|till\\s?date|to\\s?date|till\\snow|now|today|ongoing|date)";
const BETWEEN = "\\s{0,3}(?:-{1,2}|–|—|to|till|until|upto|up\\sto)\\s{0,3}";
const DATE_RANGE = new RegExp(
  `(?<![A-Za-z0-9/.-])(${ONE_DATE})${BETWEEN}(${ONE_DATE}|${STILL_HERE})(?![A-Za-z0-9])`,
  "i",
);
/** "Since June 2020", "From 2019 onwards": a role with no end yet. */
const SINCE = new RegExp(`(?<![A-Za-z])since\\s{1,3}(${ONE_DATE})(?![A-Za-z0-9])`, "i");
const ONWARDS = new RegExp(
  `(?<![A-Za-z0-9/.-])(?:from\\s{1,3})?(${ONE_DATE})\\s{0,3}(?:onwards?|onward)(?![A-Za-z])`,
  "i",
);
/** "Summer 2023": one short stay, usually an internship. */
const SEASON = new RegExp(
  `(?<![A-Za-z])((?:spring|summer|autumn|fall|winter)\\s${YEAR})(?!\\d)`,
  "i",
);
/** The month a season is read as starting in. */
const SEASON_MONTH: Record<string, number> = {
  spring: 2,
  summer: 4,
  autumn: 8,
  fall: 8,
  winter: 11,
};
/** "2016–20". With a plain hyphen, 01 to 12 would be a month ("2016-11"), so those are left alone. */
const SHORT_YEARS =
  /(?<![A-Za-z0-9/.-])((?:19|20)\d{2})\s?(?:[–—]\s?(\d{2})|-(1[3-9]|[2-9]\d))(?![A-Za-z0-9])/;
const STILL_HERE_ONLY = new RegExp(`^${STILL_HERE}$`, "i");

export interface DateRange {
  /** Start and end as written, except that the end of "2016–20" is given as "2020". */
  start: string;
  end: string;
  /** Where the range sits in the line. */
  index: number;
  length: number;
}

/** Finds the first "start to end" date range in a line, or null. */
export function findDateRange(line: string): DateRange | null {
  const text = line.slice(0, MAX_LINE_CHARS);
  const m = DATE_RANGE.exec(text);
  if (m?.[1] !== undefined && m[2] !== undefined)
    return { start: m[1], end: m[2], index: m.index, length: m[0].length };
  const open = SINCE.exec(text) ?? ONWARDS.exec(text);
  if (open?.[1] !== undefined)
    return { start: open[1], end: "Present", index: open.index, length: open[0].length };
  const short = SHORT_YEARS.exec(text);
  const shortEnd = short?.[2] ?? short?.[3];
  if (short?.[1] !== undefined && shortEnd !== undefined && shortEnd > short[1].slice(2))
    return {
      start: short[1],
      end: short[1].slice(0, 2) + shortEnd,
      index: short.index,
      length: short[0].length,
    };
  const season = SEASON.exec(text);
  if (season?.[1] !== undefined)
    return {
      start: season[1],
      end: season[1],
      index: season.index,
      length: season[0].length,
    };
  return null;
}

/**
 * Turns a date as written into a count of months (year × 12 + month), so two
 * dates can be compared. A bare year is read as January when it starts a role
 * and December when it ends one, so that no gap is made up between
 * "2015 - 2017" and "2018 - 2020". Returns null when the date cannot be read.
 */
export function monthIndex(
  raw: string | undefined,
  now: Date = new Date(),
  bareYearAs: "start" | "end" = "start",
): number | null {
  const s = (raw ?? "").trim().toLowerCase().slice(0, 40);
  if (!s) return null;
  if (STILL_HERE_ONLY.test(s)) return now.getFullYear() * 12 + now.getMonth();

  const named = MONTH_NAMES.findIndex((m) => s.includes(m));
  const fullYear = /(19|20)\d{2}/.exec(s);
  if (!fullYear) {
    // "Apr'19": a month name with a two-digit year.
    const short = /[a-z.,](?:\s{0,2}|-)'?(\d{2})$/.exec(s);
    if (named < 0 || !short) return null;
    const twoDigits = Number(short[1]);
    const century = twoDigits <= (now.getFullYear() % 100) + 1 ? 2000 : 1900;
    return (century + twoDigits) * 12 + named;
  }
  const year = Number(fullYear[0]);
  const season = SEASON_MONTH[/^[a-z]+/.exec(s)?.[0] ?? ""];
  if (season !== undefined) return year * 12 + season;
  if (named >= 0) return year * 12 + named;
  const yearFirst = /^(?:19|20)\d{2}[-/.](0[1-9]|1[0-2])$/.exec(s);
  if (yearFirst) return year * 12 + Number(yearFirst[1]) - 1;
  const monthFirst = /(?:^|[/.-])(0?[1-9]|1[0-2])\s?[/.]\s?(?:19|20)\d{2}$/.exec(s);
  if (monthFirst) return year * 12 + Number(monthFirst[1]) - 1;
  return year * 12 + (bareYearAs === "end" ? 11 : 0);
}
