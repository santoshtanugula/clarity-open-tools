/** Small rules about a single line of a CV: is it a bullet, is it a title? */

/**
 * Marks that start a bullet: the usual dots, dashes and arrows, the odd
 * symbols that PDF fonts turn bullets into, a lone "o", and "1." or "2)".
 */
const BULLET_MARK =
  /^(?:[•*·▪◦‣▸►■□●○◆◇❖➢➤➔➜✓✔→↳▶▷★☆✦⁃∙‧»§\uE000-\uF8FF]\s{0,3}(?![★☆])|>{1,2}\s{1,3}|[-–—](?:\s{1,3}|(?=[A-Za-z₹$(]))|o\s(?=[A-Z])|\(?\d{1,2}[.)]\s{1,3})(?=\S)/u;
export const LONE_BULLET = /^(?:[•*·▪◦‣▸►■□●○◆◇❖➢➤➔➜✓✔→↳▶▷★☆✦⁃∙‧»§\uE000-\uF8FF–—-]|o)$/u;

export const isBulletLine = (line: string) => BULLET_MARK.test(line);

/** Removes a leading bullet mark, if there is one. */
export const stripBullet = (line: string) => line.replace(BULLET_MARK, "").trim();

export const words = (line: string) => line.split(" ").filter(Boolean);

/** Words that say a line names a job. */
export const TITLE_WORD =
  /\b(manager|lead|leader|engineer|analyst|director|head|consultant|executive|specialist|designer|developer|officer|associate|architect|president|vp|avp|svp|partner|scientist|accountant|coordinator|administrator|recruiter|writer|editor|controller|strategist|owner|representative|advis[eo]r|buyer|planner|supervisor|counsel|marketer|auditor|trainer|teacher|professor|nurse|pharmacist|programmer|tester|clerk|cashier|assistant|intern|trainee|tutor|lecturer|principal|founder|chef|doctor|physician|therapist|lawyer|operator|technician|pgt|tgt|prt|faculty|researcher|carer|picker|packer|rep|electrician|mechanic|journalist|photographer|producer|agent|superintendent|driver|rider|receptionist|telecaller|cook|waiter|steward|welder|plumber|carpenter|salesman|saleswoman|salesperson|storekeeper|guard|housekeeper|beautician|chief|c[efomt]o)\b/i;

export const COMPANY_ENDINGS = /(?:ltd|inc|co|corp|pvt|llp|llc|plc)\.$/i;

/**
 * True for a line that reads like a title or company name ("Senior Manager,
 * Northwind Retail") rather than a sentence: short, no full stop at the end,
 * and most of its longer words start with a capital.
 */
export function looksLikeTitle(line: string): boolean {
  if (!line || line.length > 110) return false;
  if (/[.!?;]$/.test(line) && !COMPANY_ENDINGS.test(line)) return false;
  if (!/^[A-Z0-9(]/.test(line)) return false;
  const all = words(line);
  if (all.length > 14) return false;
  const long = all.filter((w) => /[A-Za-z]{4,}/.test(w));
  if (long.length === 0) return all.length <= 4;
  const capitalised = long.filter((w) => /^[^A-Za-z]{0,2}[A-Z]/.test(w)).length;
  return capitalised / long.length >= 0.6;
}

/** Time away from work. It has dates like a job, but it is not years of experience. */
const TIME_AWAY =
  /^(?:(?:planned|personal|family|short|study)\s)?(?:(?:career|employment)\s(?:break|gap)|break$|gap year|sabbatical|maternity|paternity|parental leave)\b/i;
/** Read part by part: "Store Manager, Gap Retail" is a job at a company of that name. */
export const isTimeAway = (heading: string) =>
  heading.split(/\s*[,|–—·:(]\s*|\s-\s/).some((part) => TIME_AWAY.test(part.trim()));

const SHORT_FORM =
  /\b(?:Rs|No|Nos|Pvt|Ltd|Dr|Mr|Ms|Mrs|vs|approx|e\.g|i\.e|etc|St|Inc|Co|[A-Z])\.$/i;

/** The sentences of a paragraph. "Rs. 80 lakh" and "Contoso Pvt. Ltd." do not end one. */
export function sentencesIn(text: string): string[] {
  const out: string[] = [];
  let open = "";
  for (const piece of text.split(/(?<=[.!?])\s{1,3}(?=[A-Z0-9₹])/)) {
    open = open ? `${open} ${piece}` : piece;
    if (SHORT_FORM.test(open)) continue;
    out.push(open.trim());
    open = "";
  }
  if (open.trim()) out.push(open.trim());
  return out;
}
