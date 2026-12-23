/**
 * The shape of a story: how much of an answer sets the scene, how much says what the person
 * did, and how much says what changed. Interviewers listen for the middle part, and most
 * people spend their time on the first.
 *
 * Each sentence is put into one part by the words it uses. A sentence with no clear sign goes
 * with the one before it, because that is how people talk. Nothing is judged on a short
 * answer, where one or two sentences are the whole answer.
 */

export type StoryPart = "scene" | "action" | "result";

export interface StoryPiece {
  part: StoryPart;
  text: string;
  words: number;
}

export interface StoryShape {
  /** The whole answer in order. Joined together, the pieces are the answer. */
  pieces: StoryPiece[];
  /** Share of the words in each part, in whole percent. They add up to 100. */
  share: Record<StoryPart, number>;
  /** Words said before the first thing the person did, or null when there is none. */
  wordsBeforeAction: number | null;
  /** The first sentence that says what the person did. */
  firstAction: string | null;
}

export const SHAPE_LIMITS = {
  /** Shorter answers have no shape to speak of. */
  minWords: 40,
  /** More background than this is too much. */
  longScene: 50,
  /** At or under this much background, with an action and a result, the shape is good. */
  goodScene: 40,
  /** "I always" and "usually" must be said this often to say the answer was general. */
  minGeneral: 2,
  /** "I think", "maybe": this many before it is worth a line. */
  minHedges: 3,
} as const;

const countWords = (text: string) =>
  text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

/**
 * Speech turned into text often has no full stops. Then the joining words that start a new
 * step are used instead.
 */
const STEP =
  /\s(?=(?:and then|so then|then i|so i|so we|after that|because of that|as a result|in the end|by the end|at the end|finally|eventually|within \w{1,8} (?:days|weeks|months)|the result|today)\b)/gi;
const SENTENCE = /[^.!?\n]*[.!?\n]+\s*|[^.!?\n]+$/g;
const LONG_SENTENCE_WORDS = 28;

function sentencesOf(text: string): string[] {
  // A full stop inside a number ("3.4") does not end a sentence, so those are joined again.
  const parts: string[] = [];
  for (const [piece] of text.matchAll(SENTENCE)) {
    const last = parts[parts.length - 1];
    if (last !== undefined && /\d\.$/.test(last) && /^\d/.test(piece))
      parts[parts.length - 1] = last + piece;
    else parts.push(piece);
  }
  return parts.flatMap((sentence) => {
    if (countWords(sentence) <= LONG_SENTENCE_WORDS) return [sentence];
    const out: string[] = [];
    let from = 0;
    for (const m of sentence.matchAll(STEP)) {
      out.push(sentence.slice(from, m.index + 1));
      from = m.index + 1;
    }
    out.push(sentence.slice(from));
    return out.filter(Boolean);
  });
}

/** Past forms of doing words that do not end in "ed". */
const DID =
  "built|made|wrote|rewrote|led|ran|took|set|put|cut|drew|spoke|told|gave|brought|chose|began|held|sat|met|went|sent|split|found|taught|sold|won|did|kept|let|showed|got|drove|spent|hired|fixed|dug|laid|broke|flew";
/** Past forms that say how things were, not what someone did. */
const STATE =
  "worked|joined|need|needed|wanted|liked|loved|lived|seemed|believed|noticed|realised|realized|learned|learnt|used|started|happened|remained|stayed|owned|reported|received|faced|inherited|graduated|felt|supposed|asked to|worried|hoped";
const BETWEEN_WORDS =
  "(?:(?:also|then|first|personally|immediately|quickly|just|even|actually|basically|myself|finally|really|both|next|therefore|still) ){0,2}";
const ACTION = new RegExp(
  `\\b(?:i|we)\\s${BETWEEN_WORDS}(?!(?:${STATE})\\b)(?:${DID}|[a-z]{2,20}ed)\\b` +
    `|\\bi\\s${BETWEEN_WORDS}(?:started|began|worked) (?:by|with|out|through|on)\\b` +
    "|\\b(?:my (?:first|next) step|what i did|the first thing i did|my approach|my part) (?:was|is)\\b",
  "i",
);
/** "And convinced the head of sales": the "I" carries over from the sentence before. */
const CARRIED_ACTION = new RegExp(`^(?:and |then |so )?(?:${DID}|[a-z]{3,20}ed)\\b`, "i");

const RESULT_OPENING =
  /\b(?:as a result|in the end|by the end|at the end of (?:it|that|the)|the result|the outcome|the impact|because of (?:that|this)|which (?:led|meant|saved|helped)|this (?:led|meant|saved)|that (?:led to|meant|saved)|since then|to this day|even today|ever since|eventually|ended up)\b/i;
const CHANGE =
  /\b(?:went (?:up|down|from)|came down|came up (?:to|by|from)|(?:fell|dropped|rose|grew|jumped|moved|improved|increased|decreased|reduced|cut|brought|lifted|raised|shrank|doubled|tripled|halved)\b[^.!?]{0,60}?(?:\d|%|percent|half|double)|doubled|tripled|halved|saved|(?:days|weeks|months?|hours) (?:early|ahead)|on time and|under budget|got promoted|was promoted|renewed|signed (?:the|a|off)|stayed with us|is still (?:used|running|there|in use)|still use|now (?:uses?|runs?|follows?|works?)|for the first time|people (?:stopped|started))\b/i;
/** "Nobody was left waiting" ends a story. "The ones nobody needed" does not. */
const NOBODY = /^(?:and |so |now )?(?:nobody|no one|not a single)\b/i;
const LESSON =
  /\b(?:i (?:have )?(?:learned|learnt)|what i (?:learned|learnt|took)|taught me|the lesson|looking back|if i did it again|next time i|since then i)\b/i;

const NOBODY_SAID = /(?:^|[.!?,]\s{1,3})(?:and |so |now )?(nobody|no one|not a single)\b/i;

/** The words that say how it ended or what was learned, or null. */
export function findChange(text: string): string | null {
  const plain = text.replace(/[’‘]/g, "'");
  const found = RESULT_OPENING.exec(plain) ?? CHANGE.exec(plain) ?? LESSON.exec(plain);
  return found?.[0] ?? NOBODY_SAID.exec(plain)?.[1] ?? null;
}

const isAction = (s: string) => ACTION.test(s);

/** Sorts an answer into its parts. Null when it is too short. */
export function storyShape(text: string): StoryShape | null {
  if (countWords(text) < SHAPE_LIMITS.minWords) return null;
  const pieces: StoryPiece[] = [];
  let acted = false;
  let previous: StoryPart = "scene";
  for (const sentence of sentencesOf(text)) {
    const plain = sentence.trim().replace(/[’‘]/g, "'");
    let part: StoryPart;
    // "Complaints went from 40 to 90" before anyone has done anything is the problem.
    if (
      LESSON.test(plain) ||
      (acted && (RESULT_OPENING.test(plain) || CHANGE.test(plain) || NOBODY.test(plain)))
    )
      part = "result";
    else if (isAction(plain)) {
      part = "action";
      // "I cut the queue from 9 days to 2" is both. The change is the news in it.
      if (/\bfrom\b.{1,40}\bto\b/i.test(plain) && CHANGE.test(plain)) part = "result";
      acted = true;
    } else if (acted && previous === "action" && CARRIED_ACTION.test(plain)) part = "action";
    else part = previous;
    previous = part;
    const last = pieces[pieces.length - 1];
    if (last?.part === part) {
      last.text += sentence;
      last.words += countWords(sentence);
    } else pieces.push({ part, text: sentence, words: countWords(sentence) });
  }

  const total = pieces.reduce((sum, p) => sum + p.words, 0);
  const sum = (part: StoryPart) => pieces.reduce((n, p) => (p.part === part ? n + p.words : n), 0);
  const scene = Math.round((sum("scene") / total) * 100);
  const result = Math.round((sum("result") / total) * 100);
  const at = pieces.findIndex((p) => p.part === "action");
  return {
    pieces,
    share: { scene, action: 100 - scene - result, result },
    wordsBeforeAction: at < 0 ? null : pieces.slice(0, at).reduce((n, p) => n + p.words, 0),
    firstAction: at < 0 ? null : (sentencesOf(pieces[at]?.text ?? "")[0]?.trim() ?? null),
  };
}

const GENERAL =
  /\b(?:i (?:always|usually|generally|normally|typically|often|would usually|try to|tend to|like to|make sure)|usually|generally|in general|whenever|every time)\b/gi;
const HEDGE =
  /\b(?:i think|i guess|i suppose|maybe|perhaps|probably|hopefully|i would say|i feel like|not sure)\b/gi;

const all = (text: string, pattern: RegExp) =>
  [...text.replace(/[’‘]/g, "'").matchAll(pattern)].map((m) => m[0]);

/** Words that show the answer is about what usually happens, not about one time. */
export const generalWords = (text: string) => all(text, GENERAL);
/** Words that make a claim sound unsure. */
export const hedgeWords = (text: string) => all(text, HEDGE);

const FIGURE =
  /\d|\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w{3,5}teen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|half|double|percent)\b/i;
const hasFigure = (text: string) => FIGURE.test(text);
const clip = (text: string) => {
  const plain = text.trim().replace(/[.!?]+$/, "");
  return plain.length <= 90 ? plain : `${plain.slice(0, 90).replace(/\s+\S*$/, "")}…`;
};

export interface NextQuestion {
  text: string;
  why: string;
}

/**
 * What an interviewer would most likely ask after this answer. Hand-written questions, picked
 * by what the answer has or lacks.
 */
export function nextQuestion(answer: {
  text: string;
  shape: StoryShape | null;
  number: string | null;
  change: string | null;
  iCount: number;
  weCount: number;
}): NextQuestion | null {
  const { text, shape, number, change, iCount, weCount } = answer;
  const ending = shape?.pieces.filter((p) => p.part === "result").pop();
  if (countWords(text) < 15) return null;
  if (generalWords(text).length >= SHAPE_LIMITS.minGeneral && !shape?.firstAction)
    return {
      text: "Can you give me one real example of that?",
      why: "You described what you usually do.",
    };
  if (weCount >= 3 && weCount > 2 * iCount)
    return {
      text: "What was your own part in that?",
      why: `You said “we” ${weCount} times.`,
    };
  if (shape && !shape.firstAction)
    return { text: "So what did you do about it?", why: "You told the background only." };
  if (!change) return { text: "And what came of it?", why: "You did not say how it ended." };
  if (ending && LESSON.test(ending.text) && !hasFigure(ending.text))
    return {
      text: "Where have you used that lesson since?",
      why: "You ended with what you learned.",
    };
  // The number that matters is the one in the result, not the size of the company.
  if (ending ? hasFigure(ending.text) : number)
    return {
      text: "How did you measure that result?",
      why: `${ending ? `You ended with “${clip(ending.text)}”` : `You said “${number}”`}. Have the answer ready.`,
    };
  return { text: "How big was the difference?", why: "You said it changed, but not by how much." };
}
