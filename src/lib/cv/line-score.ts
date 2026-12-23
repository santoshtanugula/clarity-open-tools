/**
 * Scores one CV line out of 10 using fixed rules on the words in the line.
 *
 * Every line starts at 2. Each further point stands for one thing a reader
 * looks for: an action, a number, a before and after, a result, a sense of
 * size, and who the work was for. `has` lists what the line already shows and
 * `missing` lists what would strengthen it, most useful first. Nothing is
 * inferred: a point is given only when its pattern is found in the text.
 */
export interface LineScore {
  score: number;
  /** What the line already shows, in plain words. */
  has: string[];
  /** What would make the line stronger, most useful first. */
  missing: string[];
}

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
  /^(?:run|manage|lead|own|drive|build|create|develop|deliver|oversee|coordinate|maintain|prepare|monitor|execute|establish|analy[sz]e|mentor|train|coach|teach|negotiate|close|sell|hire|write|review|plan|reduce|increase|improve|grow|launch|implement|ensure|define|supervise|conduct|organi[sz]e|automate|reconcile|audit|treat|care for|look after|serve|spend|head|guide|advise|report to|track|test|fix|ship|set up|bring|keep|hold)s?\b(?!\s{0,2}[:&/-])/i;
/** "from 12% to 5%" or "12 → 5". */
const BEFORE_AFTER = /\bfrom\s{1,5}[^,;]{1,30}\bto\b|\d\s{0,3}(→|->)\s{0,3}\d/i;
/** A team size, a count of people or places, or a rupee amount. */
const REACH =
  /\b(team of \d{1,12}|\d{1,12}\+?\s{0,3}(people|engineers|members|reports|countries|markets|cities|stores|plants|sites|users|customers|clients|merchants|stakeholders|schools|branches))\b|₹|\bcrore|\blakh/i;
/** Words that introduce the result of the work. */
const RESULT =
  /\b(so that|, so |cutting|saving|reducing|increasing|growing|improving|resulting|which (cut|grew|saved|meant|let)|leading to|freeing|lifting|winning)\b/i;
/** A client or customer, "for a/the something", or "for Name". */
const FOR_WHOM = /\b(client|customer|for (a|an|the) [a-z]{1,40}|for [A-Z][a-zA-Z]{1,40})\b/;

const YEAR = /\b(19|20)\d{2}\b/g;
const METRIC = /\d|₹|\$|%|\b(crore|lakh|million|billion|thousand|double[ds]?|tripled?|halved)\b/i;

/** True when a line carries a number, an amount or a percentage. A year on its own does not count. */
export function hasMetric(line: string): boolean {
  return METRIC.test(line.replace(YEAR, ""));
}

function startsWithVerb(line: string): boolean {
  const plain = line.replace(LEADING_ADVERB, "");
  return PAST_VERB.test(plain) || IRREGULAR_VERB.test(plain) || PRESENT_VERB.test(plain);
}

export function lineScore(text: string): LineScore {
  // "I taught" starts with what they did as much as "Taught".
  const line = String(text ?? "")
    .trim()
    .replace(/^I (?=[a-z])/, "");
  if (!line) return { score: 0, has: [], missing: ["Write the line"] };

  const has: string[] = [];
  const missing: string[] = [];
  let score = 2;

  const weak = WEAK_START.exec(line);
  if (weak) {
    missing.push(`Start with what you did, not "${weak[0].toLowerCase()}"`);
  } else if (startsWithVerb(line)) {
    score += 2;
    has.push("Starts with what you did");
  } else {
    missing.push("Start with what you did");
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

  if (RESULT.test(line)) {
    score += 1;
    has.push("Says what changed");
  } else {
    missing.push("Say what changed because of it");
  }

  if (REACH.test(line)) {
    score += 1;
    has.push("Shows how big");
  } else {
    missing.push("Say how many people, users or stores");
  }

  if (FOR_WHOM.test(line)) {
    score += 1;
    has.push("Says who it was for");
  } else {
    missing.push("Say who it was for");
  }

  return { score: Math.min(10, score), has, missing };
}
