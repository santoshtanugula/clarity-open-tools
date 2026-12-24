/**
 * Words a browser often mishears in interview answers, such as "barrier path" for "career
 * path". Each is offered as a one-tap fix; nothing is changed unless the person taps.
 *
 * A pair belongs here only when the misheard words make no sense in an answer, so a person
 * is not asked about something they really said. "Sales force" on its own, for example, is
 * a real thing to have led, so it is left alone.
 */

export interface MisheardWords {
  /** The words as they stand in the answer. */
  heard: string;
  meant: string;
}

const CAREER_WORDS =
  "paths?|growth|goals?|progression|journey|break|switch|gap|graph|ladder|transition|aspirations?";

/** What was heard, as a pattern, and what was probably meant. `$1` is the first group. */
const PAIRS: readonly [RegExp, string][] = [
  [new RegExp(`\\b(?:barrier|carrier|courier) (${CAREER_WORDS})\\b`, "gi"), "career $1"],
  [/\bst[ea]+ke? ?holder(s?)\b/gi, "stakeholder$1"],
  [/\bstick holder(s?)\b/gi, "stakeholder$1"],
  [/\bsupply (?:change|chin|chair)(?= (?:management|manager|team|planning)\b)/gi, "supply chain"],
  [/\b(project|product|program|account|plant|general|sales) manger(s?)\b/gi, "$1 manager$2"],
  [/\broot (?:calls|course|coz|cores) analysis\b/gi, "root cause analysis"],
  [/\b(?:sick|sex|six) (?:sigma|stigma|signal)\b/gi, "Six Sigma"],
  [/\b(?:a tradition|nutrition|attraction) rate\b/gi, "attrition rate"],
  [/\bcustomer (?:church|turn rate)\b/gi, "customer churn"],
  [/\bavenue (growth|targets?|numbers)\b/gi, "revenue $1"],
  [/\bpower (?:buy|bee eye|be i|b i)\b/gi, "Power BI"],
  [/\bsequel (server|quer(?:y|ies)|databases?)\b/gi, "SQL $1"],
  [/\b(?:jeera|gira|jira's) (boards?|tickets?)\b/gi, "Jira $1"],
  [/\b(?:pnl|p n l|p and l|pee and ell)\b/gi, "P&L"],
  [/\b(\d{1,3}(?:\.\d{1,2})?) (?:lacks?|lacs?|locks?)\b/gi, "$1 lakh"],
  [
    /\b(\d{1,3}(?:\.\d{1,2})?) (?:crows?|crawls?|core)(?= (?:rupees|turnover|revenue|budget)\b)/gi,
    "$1 crore",
  ],
  [/\bdash board(s?)\b/gi, "dashboard$1"],
  [/\bdead line(s?)\b/gi, "deadline$1"],
  [/\bware house(s?)\b/gi, "warehouse$1"],
];

/** At most this many are offered at once, so the answer box stays calm. */
export const MAX_FIXES = 3;

const startsHigh = (text: string) => /^[A-Z]/.test(text);
const matchCase = (heard: string, meant: string) =>
  startsHigh(heard) ? meant.charAt(0).toUpperCase() + meant.slice(1) : meant;

/** Words in the answer that were probably misheard, in the order they appear. */
export function findMisheard(answer: string): MisheardWords[] {
  const found: (MisheardWords & { at: number })[] = [];
  for (const [pattern, meant] of PAIRS) {
    for (const match of answer.matchAll(pattern)) {
      const heard = match[0];
      const fixed = matchCase(
        heard,
        meant.replace(/\$(\d)/g, (_all, group: string) => match[Number(group)] ?? ""),
      );
      if (fixed === heard || found.some((one) => one.heard === heard)) continue;
      found.push({ heard, meant: fixed, at: match.index });
    }
  }
  return found
    .sort((a, b) => a.at - b.at)
    .slice(0, MAX_FIXES)
    .map(({ heard, meant }) => ({ heard, meant }));
}

/** The answer with every copy of the misheard words put right. */
export function fixMisheard(answer: string, { heard, meant }: MisheardWords): string {
  const exact = heard.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return answer.replace(new RegExp(`\\b${exact}\\b`, "g"), () => meant);
}
