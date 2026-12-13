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
  /^(responsible for|worked (on|with)|helped|involved in|assisted|participated|part of|duties|tasked with|handled)\b/i;
/** A first word ending in -ed or -t reads as past tense ("Managed", "Spent"). */
const VERB_START = /^[A-Z]?[a-z]{1,40}(ed|t)\b/;
/** Common strong verbs, including ones the past-tense pattern would miss ("Led", "Ran", "Grew"). */
const STRONG_VERB =
  /^(built|led|ran|cut|grew|won|made|set up|launched|designed|redesigned|created|drove|delivered|owned|halved|doubled|saved|reduced|increased|improved|trained|negotiated|closed|scaled|shipped|founded|started|hired|automated|rebuilt|turned)\b/i;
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

export function lineScore(text: string): LineScore {
  const line = String(text ?? "").trim();
  if (!line) return { score: 0, has: [], missing: ["Write the line"] };

  const has: string[] = [];
  const missing: string[] = [];
  let score = 2;

  const weak = WEAK_START.exec(line);
  if (weak) {
    missing.push(`Start with what you did, not "${weak[0].toLowerCase()}"`);
  } else if (STRONG_VERB.test(line) || VERB_START.test(line)) {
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
