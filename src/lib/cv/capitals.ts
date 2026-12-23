/**
 * Puts the capitals back into a CV typed without any, as people do on a phone:
 *
 *   northwind bpo services            Northwind BPO Services
 *   team leader                       Team Leader
 *   jun 21 - till now                 Jun 21 - till now
 *   improved csat from 78 to 86       Improved CSAT from 78 to 86
 *
 * The rest of the reading leans on capitals: they mark headings, job titles and names such as
 * "Excel". Only the size of letters changes, never a word. A CV that uses capitals is given
 * back exactly as it came.
 */
import { findDateRange } from "./dates";
import { headingKind, inlineHeading } from "./headings";
import { isBulletLine, stripBullet } from "./lines";
import { capitalNames, keyOf, skillsIn, usualSpelling } from "./skills";

/** Fewer lines than this say nothing about how someone types. */
const MIN_LINES = 6;
const MOSTLY = 0.75;
const LONGEST_TITLE = 8;

/** Short forms that are always in capitals, apart from the skills we know. */
const SHORT_FORMS = new Set(
  "bpo kpo it hr ceo cto cfo coo vp avp gm agm usa uk uae ncr mba bba bca mca ba ma llb phd cbse icse hsc ssc iti iim iit nit".split(
    " ",
  ),
);
const DEGREES: Record<string, string> = {
  bcom: "BCom",
  mcom: "MCom",
  bsc: "BSc",
  msc: "MSc",
  btech: "BTech",
  mtech: "MTech",
  "b.com": "B.Com",
  "m.com": "M.Com",
  "b.sc": "B.Sc",
  "m.sc": "M.Sc",
  "b.tech": "B.Tech",
  "m.tech": "M.Tech",
  "b.ed": "B.Ed",
  "m.ed": "M.Ed",
  "b.e": "B.E",
  "b.a": "B.A",
  "m.a": "M.A",
};
const SMALL = new Set("and of in at for the to a an with by on or".split(" "));

const hasDetail = (word: string) => /[@/]|\.com|www\./i.test(word);
/** An email address keeps its small letters. */
const capital = (text: string) =>
  hasDetail(text.trim().split(" ")[0] ?? "")
    ? text
    : text.replace(/\p{L}/u, (l) => l.toUpperCase());

const asTitle = (line: string) =>
  line
    .split(" ")
    .map((word, i) => {
      const plain = word.toLowerCase().replace(/[^a-z.]/g, "");
      if (hasDetail(word) || (i > 0 && SMALL.has(plain))) return word;
      const bare = plain.replace(/\.$/, "");
      if (SHORT_FORMS.has(bare)) return word.toUpperCase();
      const degree = DEGREES[bare];
      return degree ? word.replace(bare, degree) : capital(word);
    })
    .join(" ");

const MORE_NAMES = new Map(
  [
    ..."BPO KPO HR UK UAE NCR MBA CEO CTO CFO".split(" "),
    ..."English Hindi Marathi Tamil Telugu Kannada Malayalam Bengali Gujarati Punjabi Urdu Odia French German Spanish Arabic India".split(
      " ",
    ),
  ].map((name) => [name.toLowerCase(), name]),
);

/** "excel" is a program in "reports in excel", and a verb in "excel at sales". */
const AS_VERB = /^\s(?:at|in|as|under|with|when|on)\b/i;
const withNames = (line: string) => {
  // "power bi", "google ads"
  let whole = line;
  for (const { said } of skillsIn(line)) {
    const name = usualSpelling(said);
    if (/\s/.test(said) && /[A-Z]/.test(name) && keyOf(name) === keyOf(said))
      whole = whole.replace(said, name);
  }
  return whole.replace(/[a-z][a-z0-9&+#]{1,20}/g, (word, at: number) => {
    const before = whole[at - 1] ?? "";
    if (/[A-Za-z0-9.@/_-]/.test(before) || hasDetail(whole.slice(at).split(" ")[0] ?? ""))
      return word;
    const name = capitalNames.get(word) ?? MORE_NAMES.get(word);
    if (!name) return word;
    const unsure = !/^[A-Z]{3,}$/.test(name) && AS_VERB.test(whole.slice(at + word.length));
    // Two letters are too often a plain word: "it", "ai", "ts".
    return unsure || (name.length < 3 && name !== "HR" && name !== "UK") ? word : name;
  });
};

/** True when nearly every line starts with a small letter. */
export function typedWithoutCapitals(lines: string[]): boolean {
  const starts = lines
    .map((line) => stripBullet(line.trim()))
    .filter((line) => /^\p{L}/u.test(line) && !hasDetail(line.split(" ")[0] ?? ""));
  if (starts.length < MIN_LINES) return false;
  return starts.filter((line) => /^\p{Ll}/u.test(line)).length >= starts.length * MOSTLY;
}

export function withCapitals(text: string): string {
  const lines = text.split("\n");
  if (!typedWithoutCapitals(lines)) return text;

  const plain = lines.map((line) => line.replace(/\s+/g, " ").trim());
  const count = (line: string) => line.split(" ").filter(Boolean).length;
  const isHeading = (line: string) =>
    headingKind(capital(line)) !== null || inlineHeading(capital(line)) !== null;
  const couldBeTitle = (line: string | undefined) =>
    Boolean(line) &&
    !isHeading(line ?? "") &&
    !isBulletLine(line ?? "") &&
    count(line ?? "") <= LONGEST_TITLE;
  const titles = new Set<number>();
  // The name and address at the top, and the one or two lines beside each job's dates.
  const first = plain.findIndex(Boolean);
  for (let i = first; i >= 0 && plain[i] && !isHeading(plain[i] ?? ""); i++)
    if (count(plain[i] ?? "") <= 6 || plain[i]?.includes(" | ")) titles.add(i);
  plain.forEach((line, i) => {
    const range = isBulletLine(line) ? null : findDateRange(line);
    if (!range || count(line) > LONGEST_TITLE + 4) return;
    titles.add(i);
    let above = 0;
    while (above < 2 && couldBeTitle(plain[i - above - 1])) above += 1;
    // Lines above that carry on from the job before are its points, not this job's title.
    const before = plain[i - above - 1];
    const startsBlock = !before || isHeading(before);
    if (above && startsBlock) for (let j = 1; j <= above; j++) titles.add(i - j);
    else if (!above && range.index < 3 && couldBeTitle(plain[i + 1])) titles.add(i + 1);
  });

  let inStudies = false;
  return lines
    .map((line, i) => {
      const kind = headingKind(capital(plain[i] ?? ""));
      if (kind) inStudies = kind === "education";
      if (titles.has(i) || inStudies) return asTitle(withNames(line));
      // A line that runs on from a full one before it keeps its small letter.
      const runsOn = (plain[i - 1] ?? "").length >= 80 || /[,&-]$/.test(plain[i - 1] ?? "");
      return runsOn ? withNames(line) : capital(withNames(line));
    })
    .join("\n");
}
