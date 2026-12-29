/**
 * How an interview answer came across, worked out from the words and the time alone.
 *
 * Everything here is a plain rule on the person's own answer. There is no model and no
 * guessing: a feedback line is only produced when its rule fires, and each line quotes the
 * value that was measured.
 */

import type { AnswerStyle } from "./questions";
import {
  endingOf,
  findChange,
  generalWords,
  hedgeWords,
  nextQuestion,
  SHAPE_LIMITS,
  storyShape,
  type NextQuestion,
  type StoryShape,
} from "./structure";

// ── The thresholds, in one place ────────────────────────────────────────────────

export const LIMITS = {
  /** Spoken answers, in seconds. */
  shortSeconds: 30,
  goodSecondsFrom: 60,
  goodSecondsTo: 120,
  longSeconds: 150,
  /** Typed answers, in words. */
  shortWords: 60,
  goodWordsFrom: 130,
  goodWordsTo: 260,
  longWords: 300,
  /** Pace, in words per minute. */
  slowPace: 100,
  goodPaceFrom: 110,
  goodPaceTo: 160,
  fastPace: 175,
  /** Pace is not judged on less speech than this. */
  minSecondsForPace: 10,
  /** Fillers: flagged above this many per minute, or above this share of typed words. */
  fillersPerMinute: 4,
  fillerShareTyped: 0.05,
  /** One or two fillers are never flagged, however short the answer. */
  minFillersToFlag: 3,
  /** "Few fillers" is only noted on at least this much speech, at or under this rate. */
  fewFillersPerMinute: 2,
  minSecondsForFewFillers: 30,
  /** "We" must be used at least this often before the I-versus-we rule can fire. */
  minWeToFlag: 3,
} as const;

// ── Types ───────────────────────────────────────────────────────────────────────

export type RuleId =
  | "empty"
  | "typed"
  | "length-short"
  | "length-good"
  | "length-long"
  | "pace-slow"
  | "pace-good"
  | "pace-fast"
  | "fillers-many"
  | "fillers-few"
  | "number-yes"
  | "number-no"
  | "ownership-we"
  | "result-yes"
  | "result-no"
  | "shape-good"
  | "shape-long-scene"
  | "shape-no-action"
  | "general-talk"
  | "hedging";

/** "good": something that went well. "improve": something to work on. "note": a plain fact. */
export type Tone = "good" | "improve" | "note";

export interface FeedbackLine {
  rule: RuleId;
  tone: Tone;
  text: string;
}

export interface FillerCount {
  word: string;
  count: number;
}

export interface AnswerAnalysis {
  words: number;
  /** Speaking time. `null` for a typed answer, where time is not measured. */
  seconds: number | null;
  wordsPerMinute: number | null;
  /** Most used first. */
  fillers: FillerCount[];
  fillerTotal: number;
  /** The first number found in the answer, as written, or `null`. */
  number: string | null;
  iCount: number;
  weCount: number;
  /** The words that showed a result, or `null`. */
  resultPhrase: string | null;
  /** Background, action and result. Only for questions that ask for a story. */
  shape: StoryShape | null;
  /** What an interviewer would most likely ask after this. */
  next: NextQuestion | null;
  feedback: FeedbackLine[];
}

// ── Words ───────────────────────────────────────────────────────────────────────

/** Counts words: anything between spaces that has at least one letter or digit. */
export function countWords(text: string): number {
  return text.split(/\s+/).filter((part) => /[\p{L}\p{N}]/u.test(part)).length;
}

// ── Filler words ────────────────────────────────────────────────────────────────

const SINGLE_FILLERS = new Set(["basically", "actually", "literally", "matlab", "toh", "na"]);

/** Different spellings of the same sound are counted together. */
const FILLER_SPELLINGS: [RegExp, string][] = [
  [/^u+m+$/, "um"],
  [/^u+h+$/, "uh"],
  [/^h+m+$/, "hmm"],
  [/^a+ch?ch?a+$/, "accha"],
  [/^ya+ni$/, "yaani"],
];

const FILLER_PHRASES: [string, string][] = [
  ["you", "know"],
  ["i", "mean"],
  ["sort", "of"],
  ["kind", "of"],
];

/** "like" after one of these words is a normal use ("I would like", "it looks like"). */
const LIKE_IS_NORMAL_AFTER = new Set([
  "would",
  "id",
  "wed",
  "theyd",
  "youd",
  "i",
  "we",
  "they",
  "you",
  "dont",
  "didnt",
  "doesnt",
  "not",
  "look",
  "looks",
  "looked",
  "feel",
  "feels",
  "felt",
  "seem",
  "seems",
  "seemed",
  "sound",
  "sounds",
  "sounded",
  "something",
  "things",
]);

/** "kind of" / "sort of" after one of these words means "type of" ("what kind of team"). */
const KIND_OF_IS_NORMAL_AFTER = new Set([
  "what",
  "which",
  "the",
  "a",
  "this",
  "that",
  "any",
  "some",
  "every",
  "same",
  "other",
  "another",
  "one",
  "right",
  "different",
]);

function fillerAt(words: string[], i: number): { word: string; length: number } | null {
  const word = words[i] as string;
  const previous = i > 0 ? words[i - 1] : undefined;
  const next = words[i + 1];

  for (const [first, second] of FILLER_PHRASES) {
    if (word !== first || next !== second) continue;
    const meansTypeOf =
      second === "of" && previous !== undefined && KIND_OF_IS_NORMAL_AFTER.has(previous);
    if (!meansTypeOf) return { word: `${first} ${second}`, length: 2 };
  }
  if (word === "like") {
    const normalUse =
      (previous !== undefined && LIKE_IS_NORMAL_AFTER.has(previous)) || next === "to";
    return normalUse ? null : { word: "like", length: 1 };
  }
  if (SINGLE_FILLERS.has(word)) return { word, length: 1 };
  for (const [pattern, name] of FILLER_SPELLINGS) {
    if (pattern.test(word)) return { word: name, length: 1 };
  }
  return null;
}

interface WordScan {
  fillers: FillerCount[];
  i: number;
  we: number;
}

const I_FORMS = new Set(["i", "im", "ive", "id", "ill"]);
const WE_FORMS = new Set(["we", "were", "weve", "wed", "well"]);

/** One pass over the words: fillers, and how often "I" and "we" were said. */
function scanWords(text: string): WordScan {
  const apostrophised = text.toLowerCase().replace(/[’‘`]/g, "'");
  // "we're", "we'd" and "we'll" lose their apostrophe in `tokens`, which would make them
  // look like "were", "wed" and "well". Check the original spelling for those.
  const raw = apostrophised.match(/[\p{L}\p{N}]+(?:'[\p{L}]+)*/gu) ?? [];
  const words = raw.map((word) => word.replace(/'/g, ""));

  const counts = new Map<string, number>();
  let i = 0;
  let we = 0;
  for (let index = 0; index < words.length; index += 1) {
    const filler = fillerAt(words, index);
    if (filler) {
      counts.set(filler.word, (counts.get(filler.word) ?? 0) + 1);
      index += filler.length - 1;
      continue;
    }
    const word = words[index] as string;
    const written = raw[index] as string;
    if (I_FORMS.has(word) && (word === "i" || written.includes("'"))) i += 1;
    else if (WE_FORMS.has(word) && (word === "we" || written.includes("'"))) we += 1;
  }

  const fillers = [...counts.entries()]
    .map(([word, count]) => ({ word, count }))
    // Most used first; ties keep the order in which the fillers were first said.
    .sort((a, b) => b.count - a.count);
  return { fillers, i, we };
}

/** Filler words and phrases in the answer, most used first. */
export function countFillers(text: string): FillerCount[] {
  return scanWords(text).fillers;
}

/** How often the person said "I" and "we" (including "I'm", "we've" and so on). */
export function countOwnership(text: string): { i: number; we: number } {
  const scan = scanWords(text);
  return { i: scan.i, we: scan.we };
}

// ── A number ────────────────────────────────────────────────────────────────────

const NUMBER = String.raw`\d[\d,]*(?:\.\d+)?`;
const MAGNITUDE = "crores?|lakhs?|lacs?|millions?|billions?|thousands?|hundreds?";
const SPELLED =
  "two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety";

/** "Thirty four", "one hundred and forty". */
const SPELLED_WHOLE = `(?:${SPELLED})(?:[ -](?:one|${SPELLED}))?`;
/** "Class nine" and "room 12" are names, not counts. */
const NUMBERED_NAME = new RegExp(
  String.raw`\b(?:class|grade|standard|room|floor|platform|gate|chapter|section) (?:${NUMBER}|${SPELLED})\b`,
  "gi",
);

const CURRENCY_PATTERN = new RegExp(
  String.raw`(?:₹|\brs\.?|\binr)\s?${NUMBER}(?:\s(?:${MAGNITUDE})\b)?`,
  "i",
);
const PERCENT_PATTERN = new RegExp(String.raw`${NUMBER}\s?(?:%|percent\b|per cent\b)`, "i");
const MAGNITUDE_PATTERN = new RegExp(
  String.raw`(?:(?:${NUMBER}|\b(?:a|one|${SPELLED_WHOLE}|half a))\s)?\b(?:${MAGNITUDE})\b(?: and ${SPELLED_WHOLE}\b)?(?: percent\b| per cent\b)?`,
  "i",
);
const DIGITS_PATTERN = new RegExp(NUMBER, "g");
const SPELLED_PATTERN = new RegExp(String.raw`\b${SPELLED_WHOLE}\b`, "i");

const COUNTED_THING = /^\s+((new|active|happy)\s+)?(?:customers|users|people|stores|orders)\b/i;
/** "In 2019 customers asked for it" and "in March 2019 orders fell" still name a year. */
const BEFORE_YEAR =
  /\b(?:in|since|during|until|till|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+$/i;

/**
 * A bare four-digit number from 1900 to 2099 is read as a year, not as a figure, unless it
 * counts something ("2000 customers").
 */
function looksLikeYear(text: string, digits: string, digitsAt: number): boolean {
  if (!/^(?:19|20)\d{2}$/.test(digits)) return false;
  if (!COUNTED_THING.test(text.slice(digitsAt + digits.length))) return true;
  return BEFORE_YEAR.test(text.slice(0, digitsAt));
}

/**
 * Digits stuck to a letter on their left ("FY2023", "Q3", "B2B", "Covid-19") are labels,
 * not counts. (Checked by hand rather than with a lookbehind pattern, which older iPhones
 * cannot run.)
 */
function isLabel(text: string, digitsAt: number): boolean {
  const isLetter = (character: string | undefined) =>
    character !== undefined && /\p{L}/u.test(character);
  const before = text[digitsAt - 1];
  return isLetter(before) || (before === "-" && isLetter(text[digitsAt - 2]));
}

/**
 * Finds a number that makes an answer concrete: digits, a percentage, rupees, or words such
 * as crore, lakh and million. Numbers written as words ("eight people") count too, because
 * speech-to-text often writes small numbers that way. Years such as 2019 do not count,
 * but "2000 customers" does.
 * Returns the number as it was written, or `null`.
 */
export function findNumber(whole: string): string | null {
  const text = whole.replace(NUMBERED_NAME, " ");
  const first = (pattern: RegExp) => pattern.exec(text)?.[0].trim() ?? null;
  const strong = first(CURRENCY_PATTERN) ?? first(PERCENT_PATTERN) ?? first(MAGNITUDE_PATTERN);
  if (strong) return strong;
  for (const match of text.matchAll(DIGITS_PATTERN)) {
    if (looksLikeYear(text, match[0], match.index) || isLabel(text, match.index)) continue;
    return match[0];
  }
  return first(SPELLED_PATTERN);
}

/** The number in the ending says more than the size of the team, so it is looked for first. */
function numberThatMatters(text: string, shape: StoryShape | null): string | null {
  for (const part of ["result", "action"] as const) {
    for (const piece of shape?.pieces ?? []) {
      const found = piece.part === part ? findNumber(piece.text) : null;
      if (found) return found;
    }
  }
  return findNumber(text);
}

// ── A result ────────────────────────────────────────────────────────────────────

const RESULT_PATTERN =
  /\b(?:as a result|which led to|led to|resulted|resulting in|saved|grew|reduced|increased|improved|doubled|tripled|halved|went up|came down|dropped)\b/i;

/** Finds words that show the answer said what changed. Returns them, or `null`. */
export function findResultPhrase(text: string): string | null {
  return RESULT_PATTERN.exec(text)?.[0].toLowerCase() ?? null;
}

// ── Putting it together ─────────────────────────────────────────────────────────

function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

function times(count: number): string {
  if (count === 0) return "not at all";
  if (count === 1) return "once";
  if (count === 2) return "twice";
  return `${count} times`;
}

function topFillerList(fillers: FillerCount[], howMany: number): string {
  return fillers
    .slice(0, howMany)
    .map((filler) => `'${filler.word}' ${filler.count}`)
    .join(", ");
}

/**
 * Measures one answer and returns the feedback lines whose rules fired.
 *
 * @param text    the answer, as spoken (and tidied by the person) or as typed
 * @param seconds speaking time; `null` (or zero) for a typed answer
 * @param style   what the question asked for; advice that does not fit is left out
 */
export function analyseAnswer(
  text: string,
  seconds: number | null,
  style: AnswerStyle = "story",
): AnswerAnalysis {
  const words = countWords(text);
  const spokenSeconds = seconds !== null && seconds > 0 ? seconds : null;
  const scan = scanWords(text);
  const fillerTotal = scan.fillers.reduce((sum, filler) => sum + filler.count, 0);
  const wordsPerMinute = spokenSeconds === null ? null : Math.round((words / spokenSeconds) * 60);
  // People tell stories to other questions too. Only a question that asks for one is judged on it.
  const told = storyShape(text);
  const shape = style === "story" ? told : null;
  const number = numberThatMatters(text, told);
  const resultPhrase = told?.firstAction
    ? endingOf(text, told)
    : (findResultPhrase(text) ?? findChange(text));

  const feedback: FeedbackLine[] = [];
  const add = (rule: RuleId, tone: Tone, line: string) => feedback.push({ rule, tone, text: line });

  const analysis: AnswerAnalysis = {
    words,
    seconds: spokenSeconds,
    wordsPerMinute,
    fillers: scan.fillers,
    fillerTotal,
    number,
    iCount: scan.i,
    weCount: scan.we,
    resultPhrase,
    shape,
    next:
      style === "story"
        ? nextQuestion({
            text,
            shape,
            number,
            change: resultPhrase,
            iCount: scan.i,
            weCount: scan.we,
          })
        : null,
    feedback,
  };

  if (words === 0) {
    add("empty", "note", "No answer was recorded for this question.");
    return analysis;
  }

  const wantsExample = style !== "brief";

  // The shape of the story comes first: it is what an interviewer notices first.
  if (style === "story") {
    const general = generalWords(text);
    const isGeneral = general.length >= SHAPE_LIMITS.minGeneral;
    if (isGeneral) {
      add(
        "general-talk",
        "improve",
        `You spoke about what usually happens, or would ("${general[0]}", ${times(general.length)} in all). Choose one time and tell that story.`,
      );
    }
    if (shape && shape.firstAction === null) {
      if (!isGeneral) {
        add(
          "shape-no-action",
          "improve",
          'This answer is all background: no sentence starts with something you did, such as "I called" or "I built". Say your first step.',
        );
      }
    } else if (shape && shape.share.scene > SHAPE_LIMITS.longScene) {
      add(
        "shape-long-scene",
        "improve",
        `${shape.share.scene}% of this answer is background. What you did starts after ${plural(shape.wordsBeforeAction ?? 0, "word")}. Set the scene in two sentences, then say what you did.`,
      );
    } else if (
      shape &&
      shape.pieces[0]?.part !== "result" &&
      shape.share.result > 0 &&
      shape.share.scene <= SHAPE_LIMITS.goodScene
    ) {
      add(
        "shape-good",
        "good",
        "Good shape: a short background, then what you did, then what changed.",
      );
    }
    const hedges = hedgeWords(text);
    if (hedges.length >= SHAPE_LIMITS.minHedges) {
      const kinds = [
        ...new Set(hedges.map((h) => h.replace(/^\w/, (c) => (c === "I" ? c : c.toLowerCase())))),
      ]
        .slice(0, 2)
        .map((h) => `"${h}"`);
      add(
        "hedging",
        "improve",
        `You sounded unsure ${times(hedges.length)} (${kinds.join(", ")}). Say it plainly: you were there.`,
      );
    }
  }

  if (spokenSeconds === null) {
    add("typed", "note", "Typed answer, so pace is not measured.");

    // Length, by words.
    if (words < LIMITS.shortWords) {
      if (wantsExample) {
        add(
          "length-short",
          "improve",
          `You wrote ${plural(words, "word")}. That is short: add one example.`,
        );
      }
    } else if (words > LIMITS.longWords) {
      add(
        "length-long",
        "improve",
        `You wrote ${words} words. That is long: said aloud, aim for about 90 seconds (around 200 words).`,
      );
    } else if (wantsExample && words >= LIMITS.goodWordsFrom && words <= LIMITS.goodWordsTo) {
      add("length-good", "good", `You wrote ${words} words. That is a good length.`);
    }
  } else {
    const shownSeconds = Math.round(spokenSeconds);
    const spoke = `You spoke for ${plural(shownSeconds, "second")}.`;

    // Length, by time.
    if (spokenSeconds < LIMITS.shortSeconds) {
      if (wantsExample) add("length-short", "improve", `${spoke} That is short: add one example.`);
    } else if (spokenSeconds > LIMITS.longSeconds) {
      add("length-long", "improve", `${spoke} That is long: aim for about 90 seconds.`);
    } else if (
      wantsExample &&
      spokenSeconds >= LIMITS.goodSecondsFrom &&
      spokenSeconds <= LIMITS.goodSecondsTo
    ) {
      add("length-good", "good", `${spoke} That is a good length.`);
    }

    // Pace.
    if (wordsPerMinute !== null && spokenSeconds >= LIMITS.minSecondsForPace) {
      const pace = `Your pace was ${wordsPerMinute} words a minute`;
      if (wordsPerMinute < LIMITS.slowPace) {
        add(
          "pace-slow",
          "improve",
          `${pace}, pauses included. That is on the slow side: ${LIMITS.goodPaceFrom} to ${LIMITS.goodPaceTo} is easy to follow.`,
        );
      } else if (wordsPerMinute > LIMITS.fastPace) {
        add(
          "pace-fast",
          "improve",
          `${pace}. That is fast: slow down a little and pause between points.`,
        );
      } else if (wordsPerMinute >= LIMITS.goodPaceFrom && wordsPerMinute <= LIMITS.goodPaceTo) {
        add("pace-good", "good", `${pace}. That is easy to follow.`);
      }
    }
  }

  // Filler words.
  const fillersPerMinute = spokenSeconds === null ? null : fillerTotal / (spokenSeconds / 60);
  const tooManyFillers =
    fillersPerMinute === null
      ? fillerTotal / words > LIMITS.fillerShareTyped
      : fillersPerMinute > LIMITS.fillersPerMinute;
  if (tooManyFillers && fillerTotal >= LIMITS.minFillersToFlag) {
    const measuredOver =
      spokenSeconds === null ? `${words} words` : plural(Math.round(spokenSeconds), "second");
    add(
      "fillers-many",
      "improve",
      `${plural(fillerTotal, "filler word")} in ${measuredOver}: ${topFillerList(scan.fillers, 2)}. A short pause works better.`,
    );
  } else if (
    spokenSeconds !== null &&
    fillersPerMinute !== null &&
    spokenSeconds >= LIMITS.minSecondsForFewFillers &&
    fillersPerMinute <= LIMITS.fewFillersPerMinute
  ) {
    const over = plural(Math.round(spokenSeconds), "second");
    add(
      "fillers-few",
      "good",
      fillerTotal === 0
        ? `The transcript has no filler words in ${over}.`
        : `The transcript has ${plural(fillerTotal, "filler word")} in ${over}. That is low.`,
    );
  }

  // A number.
  if (number !== null) {
    add("number-yes", "good", `You gave a number ("${number}"). That makes it concrete.`);
  } else if (wantsExample) {
    add("number-no", "improve", "No number in this answer. Add one number to make it concrete.");
  }

  // "I" versus "we", for questions that ask what the person did.
  if (style === "story" && scan.we >= LIMITS.minWeToFlag && scan.we > 2 * scan.i) {
    add(
      "ownership-we",
      "improve",
      `You said "we" ${times(scan.we)} and "I" ${times(scan.i)}. Say what you did, not only what the team did.`,
    );
  }

  // A result.
  if (resultPhrase !== null) {
    add("result-yes", "good", `You said what changed ("${resultPhrase}").`);
  } else if (style === "story") {
    add(
      "result-no",
      "improve",
      'No result words such as "as a result", "reduced" or "saved" in this answer. End with what changed because of it.',
    );
  }

  return analysis;
}

/**
 * Decides whether the speaking time still describes the final answer.
 *
 * People may fix words the browser misheard, and that keeps the time. But if much of the
 * answer was typed in afterwards, or much of it deleted, words per minute would be wrong,
 * so the answer is treated as typed and pace is not measured.
 */
export function secondsForPace(input: {
  /** Words the browser heard while the microphone was on. */
  heardWords: number;
  /** Words in the answer the person kept. */
  finalWords: number;
  /** Time the microphone was on. */
  seconds: number;
}): number | null {
  const { heardWords, finalWords, seconds } = input;
  if (heardWords <= 0 || seconds <= 0) return null;
  const slack = heardWords * 0.25 + 3;
  if (finalWords > heardWords + slack || finalWords < heardWords - slack) return null;
  return seconds;
}

// ── The whole interview ─────────────────────────────────────────────────────────

export interface SummaryPoint {
  rule: RuleId;
  /** In how many answers this rule fired. */
  count: number;
  text: string;
}

export interface OverallSummary {
  /** Questions asked, including any that were skipped. */
  questions: number;
  /** Questions with an answer. */
  answered: number;
  spoken: number;
  typed: number;
  /** Speaking time across the spoken answers. */
  totalSeconds: number;
  totalWords: number;
  totalFillers: number;
  /** Across the spoken answers; `null` when every answer was typed. */
  averageWordsPerMinute: number | null;
  /** Across all answers, most used first. */
  topFillers: FillerCount[];
  /** The two things that came up most often, most frequent first. May be empty. */
  workOn: SummaryPoint[];
  /** One thing that went well, or `null` when no rule supports one. */
  wentWell: SummaryPoint | null;
}

/** Things to work on, most useful first. Used to break ties between equally common ones. */
export const IMPROVE_ORDER: RuleId[] = [
  "shape-no-action",
  "general-talk",
  "shape-long-scene",
  "result-no",
  "number-no",
  "ownership-we",
  "length-short",
  "length-long",
  "hedging",
  "fillers-many",
  "pace-fast",
  "pace-slow",
];

export const GOOD_ORDER: RuleId[] = [
  "shape-good",
  "result-yes",
  "number-yes",
  "length-good",
  "pace-good",
  "fillers-few",
];

function summaryText(rule: RuleId, count: number, answered: number): string {
  const of = `${count} of ${plural(answered, "answer")}`;
  switch (rule) {
    case "result-no":
      return `${of} did not say what changed. End with the result.`;
    case "number-no":
      return `${of} had no number. Add one to make each answer concrete.`;
    case "ownership-we":
      return `In ${of} you said "we" much more than "I". Say what you did.`;
    case "length-short":
      return `${of} were short. Add one example to each.`;
    case "length-long":
      return `${of} ran long. Aim for about 90 seconds each.`;
    case "fillers-many":
      return `Filler words were frequent in ${of}. A short pause works better.`;
    case "pace-fast":
      return `${of} were fast, at over ${LIMITS.fastPace} words a minute. Slow down a little.`;
    case "pace-slow":
      return `${of} were on the slow side, at under ${LIMITS.slowPace} words a minute.`;
    case "shape-no-action":
      return `${of} never said what you did. Start one sentence with "I" and a doing word.`;
    case "general-talk":
      return `${of} said what usually happens. Tell one real story instead.`;
    case "shape-long-scene":
      return `${of} spent more than half on background. Get to what you did sooner.`;
    case "hedging":
      return `${of} sounded unsure ("I think", "maybe"). Say it plainly.`;
    case "shape-good":
      return `${of} had a clear story: background, what you did, what changed.`;
    case "result-yes":
      return `You said what changed in ${of}.`;
    case "number-yes":
      return `You gave a number in ${of}.`;
    case "length-good":
      return `${of} were a good length.`;
    case "pace-good":
      return `Your pace was easy to follow in ${of}.`;
    case "fillers-few":
      return `The transcript had very few filler words in ${of}.`;
    default:
      return "";
  }
}

function mostCommon(analyses: AnswerAnalysis[], order: RuleId[], answered: number): SummaryPoint[] {
  const counts = new Map<RuleId, number>();
  for (const analysis of analyses) {
    for (const line of analysis.feedback) {
      counts.set(line.rule, (counts.get(line.rule) ?? 0) + 1);
    }
  }
  return order
    .map((rule, rank) => ({ rule, rank, count: counts.get(rule) ?? 0 }))
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count || a.rank - b.rank)
    .map(({ rule, count }) => ({ rule, count, text: summaryText(rule, count, answered) }));
}

/** Sums up a whole practice from the analysis of each answer. */
export function summarise(analyses: AnswerAnalysis[]): OverallSummary {
  const answeredOnes = analyses.filter((analysis) => analysis.words > 0);
  const spokenOnes = answeredOnes.filter((analysis) => analysis.seconds !== null);
  const totalSeconds = spokenOnes.reduce((sum, analysis) => sum + (analysis.seconds ?? 0), 0);
  const spokenWords = spokenOnes.reduce((sum, analysis) => sum + analysis.words, 0);

  const fillerCounts = new Map<string, number>();
  for (const analysis of answeredOnes) {
    for (const filler of analysis.fillers) {
      fillerCounts.set(filler.word, (fillerCounts.get(filler.word) ?? 0) + filler.count);
    }
  }
  const topFillers = [...fillerCounts.entries()]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count);

  const answered = answeredOnes.length;
  return {
    questions: analyses.length,
    answered,
    spoken: spokenOnes.length,
    typed: answered - spokenOnes.length,
    totalSeconds,
    totalWords: answeredOnes.reduce((sum, analysis) => sum + analysis.words, 0),
    totalFillers: answeredOnes.reduce((sum, analysis) => sum + analysis.fillerTotal, 0),
    averageWordsPerMinute: totalSeconds > 0 ? Math.round((spokenWords / totalSeconds) * 60) : null,
    topFillers,
    workOn: mostCommon(answeredOnes, IMPROVE_ORDER, answered).slice(0, 2),
    wentWell: mostCommon(answeredOnes, GOOD_ORDER, answered)[0] ?? null,
  };
}
