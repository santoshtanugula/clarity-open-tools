/**
 * Scores one CV line out of 10 using fixed rules on the words in the line.
 *
 * Every line starts at 1. Each further point stands for one thing a reader
 * looks for: an action, a number, a before and after, a result, a sense of
 * size, and who the work was for. `has` lists what the line already shows and
 * `missing` lists what would strengthen it, most useful first. Nothing is
 * inferred: what changed counts double, and a point is given only when its pattern is found in the text.
 */
export interface LineScore {
  score: number;
  /** What the line already shows, in plain words. */
  has: string[];
  /** What would make the line stronger, most useful first. */
  missing: string[];
}

/** Numbers people write as words. "One" is left out: "one of the" is no count. */
const SMALL_NUMBER =
  "(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty)";

/** Openers that describe a duty rather than something done. */
const WEAK_START =
  /^(responsible for|in charge of|work(?:ed|ing)? (?:on|with)|help(?:ed|ing)?|involved in|assist(?:ed|ing)?|participat(?:ed|e|ing)|part of|duties|tasked with|handl(?:ed|e|ing))\b/i;
/** "Successfully led", "Also built": the verb is the next word. */
const LEADING_ADVERB = /^(?:also|then|personally|[a-z]{3,20}ly)\s{1,3}(?=[a-z])/i;
/** A first word ending in -ed reads as past tense ("Managed"), except for these few. */
const PAST_VERB = /^(?!(?:need|feed|speed|seed|breed|indeed|embed)\b)[a-z]{2,40}ed\b/i;
/** Past forms that do not end in -ed. */
const IRREGULAR_VERB =
  /^(?:built|led|ran|cut|grew|won|made|set|drove|wrote|rewrote|rebuilt|sold|bought|brought|taught|kept|spent|sent|met|took|held|oversaw|began|gave|found|chose|drew|spoke|dealt|sought|put|split|paid|laid|rose|undertook|overcame|foresaw|spun|shot|got|told)\b/i;
/**
 * The present tense is right for a job someone still holds ("Run payroll for 3 plants").
 * Using it for a job that has ended is a separate check. Words that are as often a noun at
 * the start of a line ("Design", "Support", "Market") are left out.
 */
const PRESENT_VERB =
  /^(?:run|pick|use|take|make|give|manage|lead|own|drive|build|create|develop|deliver|oversee|coordinate|maintain|prepare|monitor|execute|establish|analy[sz]e|mentor|train|coach|teach|negotiate|close|sell|hire|write|review|plan|reduce|increase|improve|grow|launch|implement|ensure|define|supervise|conduct|organi[sz]e|automate|reconcile|audit|treat|care for|look after|serve|spend|head|guide|advise|report to|track|test|fix|ship|set up|bring|keep|hold)s?\b(?!\s{0,2}[:&/-])/i;
/**
 * "Co-founded a club", "Re-designed the store", "Pre-sold 40 flats": what follows the hyphen is
 * the verb, so it is judged like any other. "Co-founder" and "Re-seller" are still no verb.
 */
const HYPHEN_START = /^(?:co|re|pre)-(?=[a-z]{2})/i;
/** "Conducting safety talks": a form that says what goes on, not what was done. */
const ING_START = /^[a-z]{3,20}ing\b(?!\s{0,2}[:&/-])/i;
/** "Payroll: Run payroll for 620 people". The label is not the first word of the sentence. */
const LABEL = /^[A-Z][A-Za-z &/-]{2,28}[:;] (?=[A-Z][a-z]+ )/;
/** "from 12% to 5%", "12% → 5%", "0 to 25,000 orders". */
const BEFORE_AFTER =
  /\bfrom\s{1,5}[^,;]{1,30}\bto\b|\d\s?(?:%|[a-z]{1,2})?\s{0,3}(?:→|->)\s{0,3}[₹$£€]?\s?\d|(?:^|\s)0 to \d/i;
const TIME =
  "(?:seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?|months?|years?|yrs?|times)\\b";
const NOT_PLURAL =
  "(?:is|was|has|as|this|his|its|across|less|plus|class|process|business|previous|various|gross|access|success|sales|maths|physics|mathematics|economics|electronics|analytics|logistics|always|thus)\\b";
const MANY =
  "(?:[a-z][a-z-]{1,20}s|people|staff|children|men|women|crew|personnel|equipment|cattle)";
/**
 * How many of what: "160 students", "42 services", "9 relationship managers", "a 38-bed home",
 * "110 units an hour", "£85,000". A length of time says how long, not how big.
 */
const REACH = new RegExp(
  `\\bteam of \\d|\\d\\+?\\s{1,3}(?:(?!${TIME})[a-z][a-z-]{0,20}\\s){0,2}(?!${TIME}|${NOT_PLURAL})${MANY}\\b` +
    "|\\d-(?:bed|person|member|seat|room|store|site)\\b" +
    "|\\d\\+?\\s(?:[a-z-]{2,20}\\s){0,2}(?:a|an|per|every|each)\\s(?:hour|shift|day|night|week|month|quarter|year)\\b" +
    "|[₹$£€]\\s?\\d|\\b(?:rs\\.?|inr|aed|usd|gbp|eur|sar|qar)\\s?\\d|₹|\\bcrore|\\blakh|\\bmillion|\\bbillion" +
    `|\\b${SMALL_NUMBER} (?:(?!${TIME})[a-z][a-z-]{0,20}\\s){0,1}(?!${TIME}|${NOT_PLURAL})${MANY}\\b`,
  "i",
);
/**
 * "Hundreds of volunteers", "dozens of shops": a size in words. It shows how big the work was,
 * but it is not a number, so the line is still asked for the real one. "Hundreds of hours" is a
 * length of time and "hundreds of different things" names nobody and nothing that can be counted.
 */
const ROUGH_REACH = new RegExp(
  `\\b(?:dozens|hundreds|thousands|lakhs|crores|millions) of (?:(?!${TIME})[a-z][a-z-]{0,20}\\s){0,2}(?!${TIME}|${NOT_PLURAL}|things\\b|reasons\\b|ways\\b)${MANY}\\b`,
  "i",
);
/** Words that introduce the result of the work. */
const RESULT =
  /\b(so that|, so |cutting|saving|reducing|increasing|growing|improving|resulting|which (cut|grew|saved|meant|let)|leading to|freeing|lifting|winning)\b/i;
/** "Attrition fell from 22% to 14%", "bookings up 18%", "cut the bill by a third". */
const MOVED =
  /\b(?:reduc|cut|increas|improv|rais|grew|grow|lift|shorten|lower|dropp?|doubl|tripl|halv|sav|rose|fell|fall|turn|took|taking|brought|bringing|went|came|up\b|down\b|shrank|speed|boost|mov)/i;
const BY_HOW_MUCH =
  /\d\s?%|\d\s?x\b|\bby (?:₹|\$|£|€|rs\.? ?)?\d|\bby (?:half|a third|a quarter)\b/i;
const DIGIT_TO_DIGIT = /\d[^,;]{0,30}(?:\bto\b|→|->)[^,;\d]{0,12}\d/i;
/** Ways a line tells how it turned out without one of the joining words above. */
const OUTCOME =
  /\b(?:[Zz]ero|[Nn]o|[Ww]ithout(?: an?y?)?) (?:[a-z]+ ){0,2}(?:downtime|accidents?|errors?|injur(?:y|ies)|complaints?|late \w+|delays?|loss(?:es)?|incidents?|defects?|remarks?|breaches)\b|\d\s?% (?:of (?:\w+ ){0,3}(?:quota|target|goal)|pass)|\b(?:adopted|used (?:\w+ )?) ?by\b|\d (?:were |got )?(?:selected|placed|promoted)\b|\brated [A-Z]|\b[Ss]aved\b[^;]{0,20}\d/;
/** A client or customer, "for a/the something", or "for Name". */
const FOR_WHOM = /\b(client|customer|for (a|an|the) [a-z]{1,40}|for [A-Z][a-zA-Z]{1,40})\b/;

/** The people the work was for, or who were taught, served or cared for. */
const SERVED =
  /\b(?:clients|customers|students|pupils|patients|guests|users|residents|children|families|teachers|nurses|workers|employees|joiners|joinees|hires|starters|subscribers|members|passengers|shoppers|merchants|retailers|businesses|candidates)\b|\b(?:used|adopted) (?:\w+ )?by [a-z\d]/i;

/** "A team of 8 members" is the person's own team, not who the work was for. */
const OWN_TEAM = /\bteams? (?:of \w{1,12}\+?(?: [a-z-]{2,20}){0,2}|members)/gi;

/** 2019 is a year. 2000 in "2000 users" and "2000 active users" is a count. */
const YEAR = new RegExp(
  `\\b(?:19|20)\\d{2}\\b(?!\\+?\\s(?:(?:active|daily|new|paying|monthly|more|different)\\s)?(?!${TIME}|${NOT_PLURAL})${MANY}\\b)`,
  "g",
);
const METRIC = new RegExp(
  `\\d|₹|\\$|%|\\b(?:crore|lakh|million|billion|thousand|double[ds]?|tripled?|halved)\\b|\\b${SMALL_NUMBER} (?!wheeler)[a-z]`,
  "i",
);

/** True when a line carries a number, an amount or a percentage. A year on its own does not count. */
export function hasMetric(line: string): boolean {
  return METRIC.test(line.replace(YEAR, ""));
}

function startsWithVerb(line: string): boolean {
  const plain = line.replace(LEADING_ADVERB, "").replace(HYPHEN_START, "");
  return PAST_VERB.test(plain) || IRREGULAR_VERB.test(plain) || PRESENT_VERB.test(plain);
}

function saysWhatChanged(line: string): boolean {
  if (RESULT.test(line) || OUTCOME.test(line)) return true;
  if (/\d\s?(?:%|[a-z]{1,2})?\s{0,3}(?:→|->)\s{0,3}\S{0,2}\d/i.test(line)) return true;
  return MOVED.test(line) && (BY_HOW_MUCH.test(line) || DIGIT_TO_DIGIT.test(line));
}

export function lineScore(text: string): LineScore {
  // "I taught" starts with what they did as much as "Taught".
  const whole = String(text ?? "").trim();
  const line = whole
    .replace(LABEL, (label) => (startsWithVerb(whole.slice(label.length)) ? "" : label))
    .replace(/^I (?=[a-z])/, "");
  if (!line) return { score: 0, has: [], missing: ["Write the line"] };

  const has: string[] = [];
  const missing: string[] = [];
  let score = 1;

  const weak = WEAK_START.exec(line);
  if (weak) {
    missing.push(`Start with what you did, not "${weak[0].toLowerCase()}"`);
  } else if (startsWithVerb(line)) {
    score += 2;
    has.push("Starts with what you did");
  } else {
    const going = ING_START.exec(line);
    missing.push(`Start with what you did${going ? `, not "${going[0].toLowerCase()}"` : ""}`);
  }

  if (hasMetric(line)) {
    score += 2;
    has.push("Has a number");
  } else {
    missing.push("Add a number");
  }

  if (BEFORE_AFTER.test(line)) {
    score += 1;
    has.push("Shows before and after");
  } else {
    missing.push("Show before and after");
  }

  if (saysWhatChanged(line)) {
    score += 2;
    has.push("Says what changed");
  } else {
    missing.push("Say what changed because of it");
  }

  // "From 71% to 89%" shows how big the change was, so nobody is asked for a head count.
  if (
    REACH.test(line.replace(YEAR, "")) ||
    ROUGH_REACH.test(line) ||
    (MOVED.test(line) && DIGIT_TO_DIGIT.test(line))
  ) {
    score += 1;
    has.push("Shows how big");
  } else {
    missing.push("Say how many people, users or stores");
  }

  if (FOR_WHOM.test(line) || SERVED.test(line.replace(OWN_TEAM, " "))) {
    score += 1;
    has.push("Says who it was for");
  } else {
    missing.push("Say who it was for");
  }

  return { score: Math.min(10, score), has, missing };
}
