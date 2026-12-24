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
  /\s(?=(?:and then|so then|then i|so i|so we|and i|and now|and by (?:the )?\w{3,12}|after that|from that day|but (?:they|he|she|the)|and (?:the )?\w{2,14} (?:is now|are now|went out)|because of that|as a result|in the end|by the end|at the end|finally|eventually|within \w{1,8} (?:days|weeks|months)|the result|today)\b)/gi;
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
  "took over|worked|joined|need|needed|wanted|liked|loved|lived|seemed|believed|noticed|realised|realized|learned|learnt|used|started|happened|remained|stayed|owned|reported|received|faced|inherited|graduated|felt|supposed|asked to|worried|hoped";
/** "So I go to his office and I sit with him": how many people tell what they did. */
const DO_NOW =
  "go|sit|call|ring|check|make|change|tell|ask|speak|talk|write|take|give|start|explain|prepare|send|show|meet|open|build|find|fix|collect|arrange|visit|offer|suggest|decide|put|bring|move|run|draw|split|test|train";
const BETWEEN_WORDS =
  "(?:(?:also|then|first|personally|immediately|quickly|just|even|actually|basically|myself|finally|really|both|next|therefore|still) ){0,2}";
const ACTION = new RegExp(
  `\\b(?:i|we)\\s${BETWEEN_WORDS}(?!(?:${STATE})\\b)(?:${DID}|[a-z]{2,20}ed)\\b` +
    `|\\bi\\s${BETWEEN_WORDS}(?:started|began|worked) (?:by|with|out|through|on)\\b` +
    "|\\b(?:my (?:first|next) step|what i did|the first thing i did|my approach|my part) (?:was|is)\\b",
  "i",
);
const ACTION_NOW = new RegExp(`\\b(?:i|we)\\s${BETWEEN_WORDS}(?:${DO_NOW})\\b`, "i");
/** "When I go home" and "if I ask" set a time or a doubt. They are not steps. */
const NOT_A_STEP =
  /\b(?:if|when|whenever|before|how|what|where|why|that|should|can) (?:i|we) \w+/gi;
/** "I sent the wrong price list" is the trouble it starts with. "I fixed the wrong date" is a step. */
const SLIP =
  /\b(?:i|we) (?:had |have |also )?(?:forgot|(?:made|did) an? (?:\w+ ){0,2}mistake|(?:sent|gave|wrote|entered|booked|ordered|quoted|typed|mailed|shipped|delivered|printed|paid|deleted) (?:[^\s.!?]+ ){0,4}(?:wrong|by mistake))\b/i;
/** "And convinced the head of sales": the "I" carries over from the sentence before. */
const CARRIED_ACTION = new RegExp(`^(?:and |then |so )?(?:${DID}|[a-z]{3,20}ed)\\b`, "i");

const RESULT_OPENING =
  /\b(?:as a result|in the end|by the end|at the end of (?:it|that|the)|the result|the outcome|the impact|because of (?:that|this)|which (?:led|meant|saved|helped)|this (?:led|meant|saved)|that (?:led to|meant|saved)|since then|by (?:the )?(?:final|next|last) \w{3,12}|which resulted|to this day|even today|ever since|eventually|ended up)\b/i;
const CHANGE =
  /\b(?:went (?:up|down|from)|came down|came up (?:to|by|from)|(?:fell|dropped|rose|grew|jumped|moved|improved|increased|decreased|reduced|cut|brought|lifted|raised|shrank|doubled|tripled|halved)\b[^.!?]{0,60}?(?:\d|%|percent|half|double|from (?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w{3,5}teen|(?:twen|thir|for|fif|six|seven|eigh|nine)ty)\b)|doubled|tripled|halved|saved|(?:days|weeks|months?|hours) (?:early|ahead)|on time and|under budget|got promoted|was promoted|renewed|signed (?:the|a|off)|stayed with us|is still (?:used|running|there|in use)|still use|now (?:uses?|runs?|follows?|works?)|for the first time|people (?:stopped|started)|(?:is|are) now \w+ing|(?:we|i|they) won|(?:finished|closed|ended) (?:\w+ ){0,3}(?:at|with) |got back|(?:chose|selected|hired) us|\w+ out of \w+|had passed|passed the (?:audit|exam|test|inspection)|(?:issue|problem|matter|complaint|ticket)s? (?:was|were|got|is|are) (?:\w+ly )?(?:solved|resolved|sorted|fixed|closed))\b/i;
/** Endings told through people: "he never called to complain again", "she thanked us". */
const PEOPLE =
  /\b(?:never\b[^.!?]{1,40}\bagain|not (?:one|a single) \w+ (?:was|went|came|got|is)|got (?:it|them|her \w+|his \w+|their \w+) back|without (?:any |a single )(?:\w+ )?(?:issue|problem|complaint|delay|error|bug|mistake)s?|thank(?:ed)? (?:me|us)|wrote (?:me |us )?a (?:\w+ )?(?:letter|review|note)|invited (?:me|us)|came back to us|(?:was|were|is|are) (?:very |so |really |quite )?(?:happy|satisfied|impressed|pleased|relieved))\b/i;
/** "The account grew": a change with no figure. It counts after the last step. */
const MOVED =
  /\b(?:improved|grew|increased|decreased|reduced|dropped|fell|rose|resulted|became (?:\w+ )?(?:better|faster|easier|smoother))\b/i;
/** "She is now leading a team": how a person got on is not something to measure. */
const PERSON_NOW = /\b(?:he|she) is now\b/i;
/** Endings told by the first words: "By morning he was stable", "Now the bills come early". */
const ENDING_START =
  /^(?:and |so |but )?(?:by (?:the )?(?:\w+ of )?(?:morning|evening|night|weekend|month|week|year|(?:mon|tues|wednes|thurs|fri|satur|sun)day)|(?:now|today|these days),? (?!(?:i|we)\b)(?!.*\bwas\b)|(?:\w+ )?\w+ of them (?:bought|came|agreed|joined|passed|signed|stayed|said yes|accepted|returned|got))\b/i;
/** "Finally a hundred people came" ends a story. "Finally I called him" is a step. */
const FINALLY = /^(?:and |so )?finally,? (?!(?:i|we)\b)/i;
const ENDED_BADLY =
  /\b(?:(?:we|i) lost(?! (?:only|less|fewer))|(?:they|he|she|client|customer|owner) (?:\w+ )?(?:cancelled|canceled|refused|rejected|left)|(?:it|we|i|project|launch) (?:still )?failed|(?:it|that) did not (?:work|help)|(?:was|got|were) (?:rejected|cancelled|canceled)|missed the (?:deadline|date|target))\b/i;
/** "Nobody was left waiting" ends a story. "The ones nobody needed" does not. */
const NOBODY = /^(?:and |so |now )?(?:nobody|no one|not a single)\b/i;
const LESSON =
  /\b(?:i (?:have )?(?:learned|learnt)|what i (?:learned|learnt|took)|taught me|the lesson|looking back|if i did it again|next time i|since then i|from that day)\b/i;

const NOBODY_SAID = /(?:^|[.!?,]\s{1,3})(?:and |so |now )?(nobody|no one|not a single)\b/i;

/** The words that say how it ended or what was learned, or null. */
export function findChange(text: string): string | null {
  const plain = text.replace(/[’‘]/g, "'");
  const found =
    RESULT_OPENING.exec(plain) ?? CHANGE.exec(plain) ?? PEOPLE.exec(plain) ?? LESSON.exec(plain);
  return found?.[0] ?? NOBODY_SAID.exec(plain)?.[1] ?? null;
}

const isEnding = (s: string) =>
  [RESULT_OPENING, CHANGE, PEOPLE, FINALLY, ENDING_START, NOBODY].some((sign) => sign.test(s));

/** Sorts an answer into its parts. Null when it is too short. */
export function storyShape(text: string): StoryShape | null {
  if (countWords(text) < SHAPE_LIMITS.minWords) return null;
  const pieces: StoryPiece[] = [];
  let acted = false;
  let previous: StoryPart = "scene";
  let told = false;
  // "I call them, I usually ask" says what the person does every time, not one time.
  const toldAsNow = generalWords(text).length < SHAPE_LIMITS.minGeneral;
  const isAction = (s: string) =>
    ACTION.test(s) || (toldAsNow && ACTION_NOW.test(s.replace(NOT_A_STEP, " ")));
  const sentences = sentencesOf(text).map((sentence) => ({
    sentence,
    plain: sentence.trim().replace(/[’‘]/g, "'"),
  }));
  // "They refused, so I went to the owner": a no in the middle of a story is not its end.
  const lastStep = sentences.reduce(
    (at, { plain }, i) => (isAction(plain) && !isEnding(plain) && !LESSON.test(plain) ? i : at),
    -1,
  );
  for (const [i, { sentence, plain }] of sentences.entries()) {
    let part: StoryPart;
    // "Complaints went from 40 to 90" before anyone has done anything is the problem.
    if (
      LESSON.test(plain) ||
      (acted &&
        (isEnding(plain) ||
          (i > lastStep && (ENDED_BADLY.test(plain) || (MOVED.test(plain) && !isAction(plain))))))
    )
      part = "result";
    else if (!acted && SLIP.test(plain)) part = "scene";
    else if (isAction(plain)) {
      part = "action";
      // "I cut the queue from 9 days to 2" is both. The change is the news in it.
      if (/\bfrom\b.{1,40}\bto\b/i.test(plain) && CHANGE.test(plain)) part = "result";
      acted = true;
    } else if (acted && previous === "action" && CARRIED_ACTION.test(plain)) part = "action";
    else part = previous;
    // "I cut it from nine days to four. It was a mess when I came." The story starts after it.
    previous = part === "result" && !told ? "scene" : part;
    told ||= part !== "result";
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
const WOULD = /\bi (?:will|would) (?!say\b|like\b)\w+/gi;
const HEDGE =
  /\b(?:i think|i guess|i suppose|maybe|perhaps|probably|hopefully|i would say|i feel like|not sure)\b/gi;

const all = (text: string, pattern: RegExp) =>
  [...text.replace(/[’‘]/g, "'").matchAll(pattern)].map((m) => m[0]);

/** Words that show the answer is about what usually happens or would, not about one time. */
export const generalWords = (text: string) => [
  ...all(text, GENERAL),
  // "Next time I will check" at the end of a real story is a lesson, so a story is left alone.
  ...(ACTION.test(text) ? [] : all(text, WOULD)),
];
/** Words that make a claim sound unsure. */
export const hedgeWords = (text: string) => all(text, HEDGE);

const LED_TO = /\b(?:as a result|which (?:led to|meant|saved|helped)|resulted in)\b/i;

/** How the story ended, in the person's words, or null. The trouble it began with is not it. */
export function endingOf(text: string, shape: StoryShape | null): string | null {
  if (!shape?.firstAction) return findChange(text);
  const ending = shape.pieces.filter((p) => p.part === "result").pop();
  if (ending) {
    const first = sentencesOf(ending.text)[0]?.trim() ?? "";
    const words = first
      .replace(/^(?:and |so |but )+/i, "")
      .replace(/[.!?]+$/, "")
      .split(/\s+/);
    return words.length <= 9
      ? words.join(" ")
      : `${words
          .slice(0, 8)
          .join(" ")
          .replace(
            /(?: (?:of|and|the|an?|on|in|to|at|by|with|before|for|her|his|my|our))+$/i,
            "",
          )}…`;
  }
  const did = shape.pieces.filter((p) => p.part === "action").map((p) => p.text);
  return (
    (CHANGE.exec(did.join(" ")) ?? LED_TO.exec(did.join(" ")) ?? MOVED.exec(did.join(" ")))?.[0] ??
    null
  );
}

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
      why: "You described what you usually do, or would do.",
    };
  if (weCount >= 3 && weCount > 2 * iCount)
    return {
      text: "What was your own part in that?",
      why: `You said “we” ${weCount} times.`,
    };
  if (shape && !shape.firstAction)
    return { text: "So what did you do about it?", why: "You told the background only." };
  if (!change) return { text: "And what came of it?", why: "You did not say how it ended." };
  if (ending && ENDED_BADLY.test(ending.text))
    return { text: "What would you do differently now?", why: "You said it did not end well." };
  if (ending && LESSON.test(ending.text) && !hasFigure(ending.text))
    return {
      text: "Where have you used that lesson since?",
      why: "You ended with what you learned.",
    };
  if (
    ending &&
    (PERSON_NOW.test(ending.text) || (PEOPLE.test(ending.text) && !CHANGE.test(ending.text)))
  )
    return {
      text: "What did you learn from it?",
      why: "You told the whole story. This is what is left to ask.",
    };
  // The number that matters is the one in the result, not the size of the company.
  if (ending ? hasFigure(ending.text) : number)
    return {
      text: "How did you measure that result?",
      why: `${ending ? `You ended with “${clip(ending.text)}”` : `You said “${number}”`}. Have the answer ready.`,
    };
  return { text: "How big was the difference?", why: "You said it changed, but not by how much." };
}
