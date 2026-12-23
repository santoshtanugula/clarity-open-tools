/**
 * Turns a CV line into something its writer can say: "Led a team of 24" becomes "I led a team
 * of 24". Only the opening changes. Every other word stays as it was written.
 *
 * Null when the line does not start with something the person did, because then there is no
 * way to put "I" in front of it without guessing.
 */

/** Words in -ed that say what someone is, not what they did. */
const NOT_DONE =
  /^(?:certified|dedicated|skilled|experienced|based|advanced|motivated|detailed|talented|qualified|seasoned|accomplished|focused|limited|unlimited|related|results?[- ]\w+ed|need|feed|speed|seed|breed|indeed|embed|unrelated|varied|dated|fixed|mixed|shared|red|medicated|wired|naked|aged)\b/i;
/** Done to the person beyond doubt: "Promoted to manager", "Selected for the leadership course". */
const DONE_TO_ME = new RegExp(
  "^(?:" +
    [
      "(?:promoted|deputed|seconded) (?:to|as|from|twice|within)",
      "awarded (?:for|by|(?:the |an? )?(?:best|employee|star|gold|silver|scholarship|certificate))",
      "(?:recogni[sz]ed|selected|nominated|chosen|shortlisted) (?:as|by|among|to)",
      "(?:selected|nominated|chosen|shortlisted) for (?:the |an? )?(?:\\w+ ){0,3}(?:course|programme|program|award|scholarship|fellowship|committee)",
      "recogni[sz]ed for",
      "(?:appointed|assigned|elected|hired|invited|tasked|entrusted|trusted) (?:as|to|with|by)",
      "ranked (?:#|\\d{1,3}(?:st|nd|rd|th)|first|second|third|among|in the top|top)",
      "rated (?:#|as|by|among|in the top|top)",
    ].join("|") +
    ")\\b",
  "i",
);
/** Could be either: "Awarded contracts to 12 vendors", "Selected for 3 projects". Left out. */
const EITHER_WAY =
  /^(?:awarded|ranked|rated)\b|^(?:recogni[sz]ed|selected|nominated|chosen|shortlisted|appointed|assigned|elected|hired|invited|tasked|trusted|entrusted) (?:for|in|with|from|on|at)\b/i;
const PAST =
  /^(?:[a-z]{2,20}(?:-[a-z]{2,20})?ed|built|led|ran|cut|grew|won|made|set|drove|wrote|rewrote|rebuilt|sold|bought|brought|taught|kept|spent|sent|met|took|held|oversaw|began|gave|found|chose|drew|spoke|dealt|sought|put|split|paid|laid|rose|undertook|overcame|foresaw|spun|shot|got|told)\b/i;
const VERBS =
  "run|manage|lead|own|drive|build|create|develop|deliver|oversee|coordinate|maintain|prepare|monitor|execute|establish|analyse|analyze|mentor|train|coach|teach|negotiate|close|sell|hire|write|review|plan|reduce|increase|improve|grow|launch|implement|ensure|define|supervise|conduct|organise|organize|automate|reconcile|audit|treat|care for|look after|serve|spend(?! of)|head|guide|advise|report to|track|test|fix|ship|set up|bring|keep|hold|handle|work|help|assist|answer|make|take|give|resolve|process|file|check|collect|assess|visit|schedule|generate|identify|provide|perform|publish|edit|present|lay out|cook|teach|inspect|install|repair|operate|calculate|compile|verify";
const PRESENT = new RegExp(`^(${VERBS})\\b(?!\\s{0,2}[:&/-])`, "i");
/** "Manages 12 stores", "Teaches", "Carries out". */
const PRESENT_S = new RegExp(`^(${VERBS})(?:e?s)\\b(?!\\s{0,2}[:&/-])`, "i");
/** Nouns as often as verbs, so what they are done to must follow: "Support 450 employees". */
const PRESENT_OR_NOUN =
  /^(support|design|market|process|supply|source|recruit|cover|test|research|document|sort)(?:e?s)?(?=\s(?:\d|(?:a|an|the|all|over|our)\b))/i;
/** "Managing 12 stores". Words that are as often a field of work ("Marketing") are left out. */
const ONGOING =
  /^(?:managing|leading|running|handling|building|creating|developing|overseeing|coordinating|maintaining|preparing|monitoring|executing|driving|supervising|conducting|ensuring|reviewing|negotiating|delivering|reconciling|working|helping|assisting|participating|supporting|answering|teaching|heading|serving|resolving|processing)\s/i;
const DUTY = /^(?:responsible for|accountable for|in charge of|part of|involved in)\b/i;
const ADVERB = /^((?:also|then|personally|[a-z]{3,20}ly)\s{1,3})(?=[a-z])/i;
/** "Cost control: Reduced waste by 9%". */
const LABEL = /^[A-Z][^:.]{2,40}:\s{1,3}(?=[A-Z])/;
const SHORT_FORM = /\b(?:Rs|No|Nos|Pvt|Ltd|Dr|Mr|Ms|Mrs|vs|approx|e\.g|i\.e|etc|St|Inc|Co)\.$/i;

/** The first sentence, without its full stop. "Rs. 80 lakh" does not end one. */
function firstSentence(line: string): string {
  let from = 0;
  for (;;) {
    const at = line.slice(from).search(/[.!?;]\s+[A-Z0-9]/);
    if (at < 0) break;
    const end = from + at + 1;
    if (!SHORT_FORM.test(line.slice(0, end)) && end > 20) return line.slice(0, end - 1);
    from = end;
  }
  return line.replace(/[\s.;,]+$/, "");
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

export function firstPerson(line: string, stillThere: boolean): string | null {
  const text = firstSentence(line.replace(/\s+/g, " ").trim());
  // "I" is there already, or half the line is in capitals.
  if (/^I(?:'ve|’ve)?\s/.test(text)) return text.replace(/^I also /, "I ");
  if (/\[[^\]]*\]/.test(text) || text.length < 12) return null;
  const letters = text.replace(/[^\p{L}]/gu, "");
  if (letters.replace(/[^\p{Lu}]/gu, "").length > letters.length * 0.5) return null;

  const said = opening(text, stillThere);
  if (said) return said;
  const label = LABEL.exec(text);
  return label ? opening(text.slice(label[0].length), stillThere) : null;
}

function opening(text: string, stillThere: boolean): string | null {
  const adverb = ADVERB.exec(text)?.[1] ?? "";
  const rest = text.slice(adverb.length);
  const lead = lowerFirst(adverb);
  if (DUTY.test(rest) || DONE_TO_ME.test(rest)) {
    const now = stillThere && DUTY.test(rest);
    return `I ${now ? "am" : "was"} ${lead}${lowerFirst(rest)}`;
  }
  if (NOT_DONE.test(rest) || EITHER_WAY.test(rest)) return null;
  if (PAST.test(rest)) return `I ${lead}${lowerFirst(rest)}`;
  if (ONGOING.test(rest)) return `I ${stillThere ? "am" : "was"} ${lead}${lowerFirst(rest)}`;
  const plain = PRESENT.exec(rest) ?? PRESENT_S.exec(rest) ?? PRESENT_OR_NOUN.exec(rest);
  if (!plain?.[1]) return null;
  const verb = plain[1].toLowerCase() + rest.slice(plain[0].length);
  // "I run payroll" would claim a job they have left. "My work was to run payroll" does not.
  return stillThere ? `I ${lead}${verb}` : `my work was to ${lead}${verb}`;
}
