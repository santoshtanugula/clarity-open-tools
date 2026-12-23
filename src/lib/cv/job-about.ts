/**
 * Reads which job a post is for, and at which company. Both are only ever taken from the
 * post's own words, and are left empty when it does not plainly say.
 */
import { jobTitle, TITLE_WORD } from "./keywords";

export interface JobAbout {
  title: string;
  company: string;
}

const MAX_CHARS = 6_000;
/** A company's name: one to five words that start with a capital, and joining words between. */
const NAME = "[A-Z0-9][\\w&.'’-]{0,30}(?:\\s(?:[A-Z0-9][\\w&.'’-]{0,30}|of|and|&)){0,4}";
const COMPANY = [
  /^(?:company|organi[sz]ation|employer|company name|client)(?: name)?\s{0,2}[:–-]\s{0,3}([^|\n]{2,60})$/im,
  new RegExp(
    `(?:^|[.\\n]\\s{0,3})(?:The\\s)?(${NAME})(?:,\\s[A-Z][a-z]+)?\\s(?:is|are)\\s(?:now\\s|currently\\s)?(?:hiring|looking for|seeking|recruiting|searching)\\b`,
  ),
  new RegExp(`(?:^|\\n)\\s{0,3}((?:The\\s)?${NAME})(?:,\\s[A-Z][a-z]+)?\\sinvites applications`),
  new RegExp(
    `(?:^|\\n)\\s{0,3}(?:About|Why|Why join|Life at|Join)\\s(${NAME})[:?!]?\\s{0,3}(?=\\n|$)`,
  ),
  new RegExp(
    `(?:^|\\n)\\s{0,3}(?:About (?:us|the company)|Who we are|Company profile)[:]?\\s{0,3}\\n{1,3}\\s{0,3}(${NAME})\\s(?:is|was|helps?|makes?|builds?|runs?|provides?|has|sells?|serves?)\\b`,
    "i",
  ),
  new RegExp(`(?:^|[.\\n]\\s{0,3})At\\s(${NAME}),\\s(?:we|you|our)\\b`),
  new RegExp(`\\b(?:position|role|opening|opportunity|job) (?:at|with)\\s(${NAME})`),
];
/** "About Us", "We are hiring", "Why This Role" name no company. */
const NOT_A_COMPANY =
  /^(?:the )?(?:us|we|you|your|our|this|it|role|job|company|team|position|work|working|opportunity|client|me|here|now|who|what|candidates?|urgent(?:ly)?|there|apply)\b|^(?:the )?(?:job|role|company|team|position)$/i;
const PLACE_OR_FACT =
  /\b(?:remote|hybrid|full[- ]time|part[- ]time|permanent|contract|lpa|ctc|yrs?|years?|location|experience|salary|apply)\b|\d{3}/i;

const TITLE_IN_SENTENCE = [
  /\b(?:hiring|looking for|seeking|recruiting)(?: for)?(?: an?| the| our)?(?: new| talented| experienced)?\s([A-Z][^.!?\n]{2,70})/,
  /\b(?:post|position|role) of (?:an? |the )?([A-Z][^.!?\n]{2,70})/,
  /\bengagement of (?:an? |the )?([A-Z][^.!?\n]{2,70})/i,
];
const NOT_A_TITLE =
  /^(?:notice|engagement|walk[- ]?in|advertisement|vacanc|applications?|job|join|we|our)\b/i;
/** Where a title ends: "for Pune", "to join us", "(Remote)". */
const AFTER_TITLE =
  /\s(?:for|in|at|to|who|with|based|on|as|that|and join)\s.*$|\s?[,|(–].*$|\s-\s.*$/;

const tidyCase = (title: string) =>
  title === title.toUpperCase() && title.length > 5
    ? title
        .toLowerCase()
        .replace(/(^|[\s/-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase())
    : title;

function titleOf(text: string): string {
  const plain = jobTitle(text);
  if (plain && !NOT_A_TITLE.test(plain)) return tidyCase(plain);
  const top = text.split("\n").map((l) => l.trim());
  // "Hiring!! Accounts Executive | Location: Surat"
  const first = (top.find(Boolean) ?? "").replace(
    /^[^\p{L}]*(?:urgent(?:ly)? )?hiring\b[^\p{L}]*/iu,
    "",
  );
  const lead =
    first
      .split(/\s?\|\s?/)[0]
      ?.replace(AFTER_TITLE, "")
      .trim() ?? "";
  if (/\|/.test(first) && TITLE_WORD.test(lead) && lead.split(" ").length <= 7)
    return tidyCase(lead);
  for (const pattern of TITLE_IN_SENTENCE) {
    const found = pattern.exec(text)?.[1]?.replace(AFTER_TITLE, "").trim() ?? "";
    if (TITLE_WORD.test(found) && found.split(" ").length <= 7) return tidyCase(found);
  }
  return "";
}

function companyOf(text: string, title: string): string {
  for (const pattern of COMPANY) {
    const found =
      pattern
        .exec(text)?.[1]
        ?.trim()
        .replace(/[.,;:]+$/, "") ?? "";
    if (found && !NOT_A_COMPANY.test(found) && !TITLE_WORD.test(found)) return found;
  }
  // Under the title: "Contoso Fresh, Bengaluru".
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 3);
  const at = lines.findIndex((l) => title && l.toLowerCase().startsWith(title.toLowerCase()));
  if (at < 0) return "";
  // "Data Analyst at Fabrikam" and "Data Analyst - Fabrikam" on one line.
  const beside = new RegExp(`^\\s(?:at|@|with)\\s(${NAME})`).exec(
    (lines[at] ?? "").slice(title.length),
  )?.[1];
  if (beside && !NOT_A_COMPANY.test(beside)) return beside;
  const under = (lines[at + 1] ?? "").split(/\s?[,|·•(]\s?|\s[-–]\s/);
  const name = under[0]?.trim() ?? "";
  const whole = lines[at + 1] ?? "";
  if (under.length < 2 || whole.length > 80 || /[.!?:]$/.test(whole)) return "";
  if (NOT_A_COMPANY.test(name) || PLACE_OR_FACT.test(name) || TITLE_WORD.test(name)) return "";
  return new RegExp(`^${NAME}$`).test(name) ? name : "";
}

export function jobAbout(jobText: string): JobAbout {
  const text = jobText
    .slice(0, MAX_CHARS)
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]{1,40}/g, " ");
  const title = titleOf(text);
  return { title, company: companyOf(text, title) };
}
