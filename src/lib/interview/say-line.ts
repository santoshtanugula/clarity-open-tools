/**
 * Takes a CV line apart the way a story is told: what was wrong, what the person did, and what
 * came of it.
 *
 *   "Reduced medication errors from 9 to 2 in a year by double checking charts"
 *     before   Medication errors were at 9.
 *     did      I worked on it by double checking charts.
 *     change   I reduced medication errors from 9 to 2 in a year.
 *
 * Every word comes from the line. Where the line does not say one of the three, it is null, so
 * that the person can be asked for it.
 */
import { firstPerson } from "@/lib/cv/first-person";

export interface ToldLine {
  before: string | null;
  did: string | null;
  change: string | null;
}

/** ", cutting release time by 60%": the past of the word, for "That cut release time by 60%." */
const PAST_OF: Record<string, string> = {
  cutting: "cut",
  saving: "saved",
  reducing: "reduced",
  increasing: "increased",
  improving: "improved",
  growing: "grew",
  raising: "raised",
  lifting: "lifted",
  lowering: "lowered",
  bringing: "brought",
  taking: "took",
  winning: "won",
  freeing: "freed",
  doubling: "doubled",
  halving: "halved",
  boosting: "boosted",
  shortening: "shortened",
  earning: "earned",
  helping: "helped",
  resulting: "resulted",
  leading: "led",
};
const EFFECT = new RegExp(
  `^(.{12,220}?),?\\s(${Object.keys(PAST_OF).join("|")})\\s(.{4,160})$`,
  "i",
);
/** "and reducing cost by 5%", "thereby reducing ...": it happened, and the joining word goes. */
const JOINED = /,?\s(?:and|while|thereby|thus|hence|also)$/i;
/** "focused on increasing", "a plan for reducing", "without increasing": not something that happened. */
const NOT_AN_OUTCOME =
  /\b(?:about|after|against|as|at|before|by|for|from|in|into|like|of|on|or|than|to|toward|towards|when|with|without|not|never|is|was|were|be|been|includes?|including|involv(?:es?|ed|ing)|requir(?:es?|ed|ing)|consider(?:ed|ing)|propos(?:ed|ing)|suggest(?:ed|ing)|support(?:ed|ing)?|via|through|start(?:ed)?|the|a|an)$/i;
const A_GOAL =
  /\b(?:aim(?:s|ed|ing)?|goals?|targets?|targeted|targeting|objectives?|intend(?:ed|ing)?|hop(?:ed|ing)|plan(?:s|ned|ning)? to|expected|projected|estimated|potentially|focus(?:es|ed|ing)?|tasked|responsible)\b/i;

/** "..., and pass marks rose from 71% to 89%", "..., attrition reduced from 22% to 14%" */
const MOVED =
  "rose|fell|dropped|grew|went|came|increased|decreased|reduced|improved|jumped|climbed|doubled|tripled|halved|moved";
const THEN_MOVED = new RegExp(
  `^(.{12,220}?),\\s(?:and\\s|so\\s|which means\\s)?((?:the |our |its )?(?:[a-z][a-z-]{1,20}\\s){1,4}(?:${MOVED})\\b.{2,120})$`,
  "i",
);
const WHICH =
  /^(.{12,220}?),?\s(?:which|that)\s((?:cut|saved|grew|reduced|raised|brought|took|led|meant|helped|increased|improved|won|reached|made)\b.{4,140})$/i;

/** Verbs that are themselves the change, not the work behind it. */
const CHANGE_VERB =
  "reduced|cut|improved|grew|increased|raised|lowered|brought|took|lifted|boosted|shortened|halved|doubled|tripled|saved|decreased|moved|drove";
const CHANGED = new RegExp(`^(${CHANGE_VERB})\\s`, "i");
const FROM_TO = new RegExp(
  `^(?:${CHANGE_VERB})\\s(?:up\\s|down\\s)?(.{3,60}?)\\sfrom\\s(.{1,24}?)\\sto\\s(\\S.{0,80})$`,
  "i",
);
/** How it was done: "by double checking charts", "using Python". The amount after "by 30%" is not. */
const MEANS =
  /^(.{8,200}?),?\s(by\s(?=(?:[a-z]{2,15}\s)?[a-z]{2,20}ing\b)|through\s(?=[a-z])|using\s)(.{3,160})$/i;
const THING_MOVED = new RegExp(
  `^(?:[A-Z][A-Za-z-]{1,20}\\s)(?:[a-z-]{2,20}\\s){0,3}(?:${MOVED})\\b`,
);
const LABEL = /^[A-Z][A-Za-z/&' ]{1,30}:\s/;

const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const sentence = (text: string) => `${upper(text.trim().replace(/[\s.;,]+$/, ""))}.`;
const isPlural = (thing: string) =>
  /(?:[^s]s|people|sales)$/i.test(thing.replace(/\s(?:in|of|for|at)\s.*$/i, ""));
const TIME = /\b(?:minutes?|hours?|days?|weeks?|months?|years?)\b/i;
const hasSize = (text: string) => /\d|%|₹|\b(?:half|double|twice|third)\b/i.test(text);

/** Null when the line cannot be said by the person without guessing. */
export function tellLine(raw: string, stillThere: boolean): ToldLine | null {
  const line = raw
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[\s.;]+$/, "");
  const bare = line.replace(LABEL, "");

  // "Attrition came down from 9% to 5%" says what changed, and not who did it.
  if (THING_MOVED.test(bare) && firstPerson(bare, stillThere) === null)
    return { before: null, did: null, change: sentence(bare) };

  // "We saved 12 lakh": true, and the next question is what the person's own part was.
  if (/^We\s/.test(bare) && CHANGED.test(bare.slice(3)) && hasSize(bare))
    return { before: null, did: null, change: sentence(bare) };

  const effect = EFFECT.exec(line);
  const work = effect?.[1]?.replace(JOINED, "") ?? "";
  const happened = work !== "" && !NOT_AN_OUTCOME.test(work) && !A_GOAL.test(line);
  if (happened && effect?.[2] && effect[3] && hasSize(effect[3])) {
    const did = firstPerson(work, stillThere);
    const verb = PAST_OF[effect[2].toLowerCase()] ?? "";
    if (did) return { before: null, did: sentence(did), change: `That ${verb} ${effect[3]}.` };
  }
  const moved = THEN_MOVED.exec(line);
  if (moved?.[1] && moved[2] && hasSize(moved[2])) {
    const did = firstPerson(moved[1], stillThere);
    if (did) return { before: null, did: sentence(did), change: sentence(moved[2]) };
  }
  const which = WHICH.exec(line);
  if (which?.[1] && which[2]) {
    const did = firstPerson(which[1], stillThere);
    const it = isPlural(which[1]) ? "They" : "It";
    if (did) return { before: null, did: sentence(did), change: `${it} ${which[2]}.` };
  }

  const said = firstPerson(line, stillThere);
  if (!said) return null;
  if (!CHANGED.test(bare)) return { before: null, did: sentence(said), change: null };

  const means = MEANS.exec(bare);
  const main = means?.[1] ?? bare;
  // "Moved the build from Jenkins to GitHub Actions" is work. With numbers it is a change.
  const fromTo = FROM_TO.exec(main);
  const [, thing = "", start = ""] = fromTo ?? [];
  const change = firstPerson(main, stillThere);
  const movedThings = /^(?:moved|drove|brought|took)\s/i.test(main) && !(fromTo && hasSize(start));
  if (!change || !hasSize(main) || movedThings)
    return { before: null, did: sentence(said), change: null };
  return {
    before:
      fromTo && hasSize(start)
        ? `${upper(thing)} ${isPlural(thing) ? "were" : "was"} ${TIME.test(start) ? "" : "at "}${start}.`
        : null,
    did: means?.[2] && means[3] ? `I worked on it ${means[2].toLowerCase()}${means[3]}.` : null,
    change: sentence(change),
  };
}
