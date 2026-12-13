/**
 * The number guard: the AI may not add a number the person did not give.
 *
 * After a model answers, every number in its text is compared with the numbers in the
 * person's own text. A number that is not there is replaced with "[number]", and the
 * answer is marked as adjusted so the page can say so.
 *
 * What counts as a number:
 *   - digits, with or without commas or a decimal point: 12, 1,200, 2,00,000, 4.5
 *   - with a currency in front: ₹2, Rs. 40, INR 5, $3, USD 10
 *   - with a scale or unit after: 35%, 35 percent, 3x, 50k, 2 crore, 2 cr, 20 lakh,
 *     12 LPA, 5 million, 1.2 bn
 *   - years and other plain figures: 2019, 18 months
 *   - optionally, number words: two to nineteen, twenty to ninety, "twenty-five", a dozen,
 *     also with a scale: "five lakh"
 *
 * How two numbers are compared: by value, after the scale is applied. "₹2 crore", "2 cr"
 * and "20 million" are the same number, so one may stand in for another. A plain figure
 * with no scale is also kept when the same figure appears anywhere in the input: the guard
 * checks the number itself, not what it is attached to. "one" is never treated as a
 * number word, because it is used in too many other ways ("one of the").
 *
 * This is a pure function with no network and no model: it does the same thing every time.
 */

export const NUMBER_PLACEHOLDER = "[number]";

export interface AllowedNumbers {
  /** Values as written, before any scale: "2 crore" gives 2. */
  bare: Set<string>;
  /** Values after the scale: "2 crore" gives 20000000. */
  scaled: Set<string>;
}

export interface FoundNumber {
  /** The text as written, such as "₹2 crore". */
  text: string;
  index: number;
  bare: number;
  scaled: number;
  /** True when a scale such as crore, lakh, million or k was applied. */
  hasScale: boolean;
}

export interface GuardResult {
  text: string;
  /** How many numbers were replaced. */
  removed: number;
}

const CURRENCY = String.raw`(?:₹|rs\.?|inr|us\$|usd|\$|€|£)`;
/** Units that may follow after a space. Checked longest first. */
const WORD_SUFFIX = String.raw`(?:%|per\s?cent|percent|lakhs|lakh|lacs|lac|lpa|crores|crore|cr|million|mn|billion|bn|thousand|hundred)`;
/** Units that only count when written straight after the digits: 3x, 50k, 2m, 5L. */
const TIGHT_SUFFIX = String.raw`(?:x|k|m|l)`;

const DIGIT_NUMBER = new RegExp(
  String.raw`(?<![\p{L}\p{N}_])` +
    String.raw`(${CURRENCY}\s?)?` +
    String.raw`(\d+(?:[.,]\d+)*)` +
    String.raw`(?:\s?(${WORD_SUFFIX})|(${TIGHT_SUFFIX}))?` +
    String.raw`(?![\p{L}\p{N}])`,
  "giu",
);

const UNIT_WORDS: Record<string, number> = {
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  dozen: 12,
};
const TEN_WORDS: Record<string, number> = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};
const SMALL_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
};
const SCALE_WORDS = String.raw`(?:percent|per\s?cent|lakhs|lakh|crores|crore|million|billion|thousand|hundred)`;

const WORD_NUMBER = new RegExp(
  String.raw`\b(?:(${Object.keys(TEN_WORDS).join("|")})(?:[-\s](${Object.keys(SMALL_WORDS).join("|")}))?|(${Object.keys(UNIT_WORDS).join("|")}))` +
    String.raw`(?:\s(${SCALE_WORDS}))?\b`,
  "gi",
);

function scaleOf(suffix: string | undefined): number {
  if (!suffix) return 1;
  const word = suffix.toLowerCase().replace(/\s+/g, "");
  if (/^(lakhs?|lacs?|lpa|l)$/.test(word)) return 1e5;
  if (/^(crores?|cr)$/.test(word)) return 1e7;
  if (/^(million|mn|m)$/.test(word)) return 1e6;
  if (/^(billion|bn)$/.test(word)) return 1e9;
  if (/^(thousand|k)$/.test(word)) return 1e3;
  if (word === "hundred") return 100;
  // %, percent and x are units, not scales.
  return 1;
}

/** A stable key for a value, so 2e7 and 20000000.0001 compare the same. */
const key = (value: number) => String(Math.round(value * 1000) / 1000);

/** Every number in a text, in order. `words` also finds number words such as "twelve". */
export function findNumbers(text: string, { words = true }: { words?: boolean } = {}) {
  const found: FoundNumber[] = [];
  for (const m of text.matchAll(DIGIT_NUMBER)) {
    const digits = m[2];
    if (digits === undefined) continue;
    const bare = Number.parseFloat(digits.replace(/,/g, ""));
    if (!Number.isFinite(bare)) continue;
    const scale = scaleOf(m[3] ?? m[4]);
    found.push({
      text: m[0],
      index: m.index,
      bare,
      scaled: bare * scale,
      hasScale: scale !== 1,
    });
  }
  if (words) {
    for (const m of text.matchAll(WORD_NUMBER)) {
      const tens = m[1] ? (TEN_WORDS[m[1].toLowerCase()] ?? 0) : 0;
      const small = m[2] ? (SMALL_WORDS[m[2].toLowerCase()] ?? 0) : 0;
      const unit = m[3] ? (UNIT_WORDS[m[3].toLowerCase()] ?? 0) : 0;
      const bare = tens + small + unit;
      const scale = scaleOf(m[4]);
      found.push({
        text: m[0],
        index: m.index,
        bare,
        scaled: bare * scale,
        hasScale: scale !== 1,
      });
    }
  }
  return found.sort((a, b) => a.index - b.index);
}

/** Collects the numbers the person gave, from every piece of their text. */
export function collectNumbers(...texts: (string | undefined | null)[]): AllowedNumbers {
  const allowed: AllowedNumbers = { bare: new Set(), scaled: new Set() };
  for (const text of texts) {
    if (!text) continue;
    for (const n of findNumbers(text)) {
      allowed.bare.add(key(n.bare));
      allowed.scaled.add(key(n.scaled));
    }
  }
  return allowed;
}

export function isAllowed(n: FoundNumber, allowed: AllowedNumbers): boolean {
  if (allowed.scaled.has(key(n.scaled))) return true;
  // A plain figure with no scale is kept when the same figure is anywhere in the input.
  return !n.hasScale && allowed.bare.has(key(n.bare));
}

function replaceNumbers(
  text: string,
  allowed: AllowedNumbers,
  find: (text: string) => FoundNumber[],
): GuardResult {
  let out = "";
  let last = 0;
  let removed = 0;
  for (const n of find(text)) {
    if (n.index < last || isAllowed(n, allowed)) continue;
    out += text.slice(last, n.index) + NUMBER_PLACEHOLDER;
    last = n.index + n.text.length;
    removed += 1;
  }
  return { text: out + text.slice(last), removed };
}

/**
 * Replaces every number in `text` that is not among the person's own numbers.
 *
 * `words: false` leaves number words alone and checks digits only. Use it for advice
 * ("add one or two figures"), where a number word is not a claim about the person.
 */
export function guardText(
  text: string,
  allowed: AllowedNumbers,
  { words = true }: { words?: boolean } = {},
): GuardResult {
  // Digits first, then words: "[number]" holds neither, so the second pass cannot undo the first.
  const digits = replaceNumbers(text, allowed, (t) => findNumbers(t, { words: false }));
  if (!words) return digits;
  const wordPass = replaceNumbers(digits.text, allowed, (t) =>
    findNumbers(t).filter((n) => !/\d/.test(n.text)),
  );
  return { text: wordPass.text, removed: digits.removed + wordPass.removed };
}

/**
 * A small helper for guarding many fields of one answer: keeps a running count, so the
 * caller can tell whether anything at all was changed.
 */
export function createGuard(allowed: AllowedNumbers) {
  let removed = 0;
  return {
    /** `only` checks this field against a narrower set of numbers, such as the CV's alone. */
    text(value: string, options: { words?: boolean; only?: AllowedNumbers } = {}) {
      const result = guardText(value, options.only ?? allowed, options);
      removed += result.removed;
      return result.text;
    },
    get removed() {
      return removed;
    },
  };
}
