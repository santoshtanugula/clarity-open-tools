/**
 * Gets a pasted job post ready to be read: plain lines, one point to a line, without the
 * parts that ask nothing of the person. The words themselves are never changed.
 */
import { stripBullet } from "./lines";

const MAX_LINE_CHARS = 600;

/** "✅ ", "👉 ", "🎯 " at the start of a line. */
const LEADING_EMOJI = /^(?:[\p{Extended_Pictographic}\uFE0F\u200D]{1,6}\s{0,3}){1,3}/u;
const LETTERED = /^\(?[a-h][.)]\s{1,3}(?=\S)/;

/** Lines about the hiring itself: who is hiring, how to apply, when to join. */
const NOT_ASKED = [
  /^(?:please |kindly |interested candidates (?:can |may |should )?)?(?:send|share|email|mail|forward|drop|submit|whatsapp) (?:us |me |in )?(?:your |the |an? )?(?:updated |latest )?(?:cv|cvs|resume|resumes|résumé|profile|application|details)\b/i,
  /^(?:please |kindly )?(?:dm|pm|inbox|ping|message|comment)\b.{0,60}\b(?:cv|resume|résumé|me|us|interested|details)\b/i,
  /^(?=.{0,200}\S@\S)(?=.{0,200}\b(?:cv|resume|résumé|apply|send|share|contact|write|mail|email|reach|queries|questions)\b)/i,
  /^(?:salary|ctc|stipend|pay)\b.{0,20}\d/i,
  /^(?:to apply|apply (?:now|here|at|by|via|through)|contact|call|for (?:more )?details)\b/i,
  /^(?:only )?immediate joiners?\b|^notice period\b/i,
  /^(?!what|who)(?!.*(?:\d|\bmust\b|\brequired?\b|\bexperience)).{0,80}\b(?:is|are) (?:now |currently )?(?:hiring|looking for|seeking|recruiting) (?:an?|the|for|our|talented|experienced)\b/i,
  /^(?:hiring|we['’]?re hiring|urgent (?:hiring|requirement|opening)|job opening)\b/i,
];

/** "Exp: 2-4 yrs" is a requirement wherever it stands. "CTC" and "Location" are not. */
const FACT =
  /^(exp(?:erience)?(?: required| level)?|location|job location|ctc|salary|package|budget|shift|timings?|working days|openings?|vacanc(?:y|ies)|notice period|industry(?: type)?|department|employment type|job type|work mode|role category|reports? to)\s{0,2}[:–-]\s{0,3}(?=\S)/i;
const IS_EXPERIENCE = /^exp/i;

/** An unknown heading in capitals ("DIMENSIONS:") still ends the section before it. */
export const UNKNOWN_HEADING = /^[A-Z][A-Z &/]{3,40}:$/;

export interface JobLine {
  text: string;
  /** A point in a list. */
  bullet: boolean;
  /** Stands by itself as a requirement: "Exp: 2-4 yrs". */
  experience?: true;
}

export function jobLines(text: string, isBullet: (line: string) => boolean): JobLine[] {
  const out: JobLine[] = [];
  for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
    const whole = raw
      .slice(0, MAX_LINE_CHARS)
      .replace(/\s{1,40}/g, " ")
      .trim();
    if (!whole) {
      out.push({ text: "", bullet: false });
      continue;
    }
    // "Accounts Executive | Surat | Exp: 2-4 yrs" holds several facts on one line.
    const facts = whole.split(/\s\|\s/);
    const parts = facts.length > 1 && facts.some((f) => FACT.test(f)) ? facts : [whole];
    for (const part of parts) {
      const plain = part.replace(LEADING_EMOJI, "");
      const marked = plain !== part || isBullet(plain) || LETTERED.test(plain);
      const line = stripBullet(plain.replace(LETTERED, "")).trim();
      if (!line || NOT_ASKED.some((p) => p.test(line))) continue;
      const fact = FACT.exec(line);
      if (!fact) {
        // The first part of a line of facts is the job's title.
        if (parts.length === 1) out.push({ text: line, bullet: marked });
      } else if (IS_EXPERIENCE.test(line) && /\d/.test(line)) {
        out.push({ text: line, bullet: true, experience: true });
      }
    }
  }
  return out;
}
