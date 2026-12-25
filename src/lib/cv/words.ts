/** How words are compared: endings taken off, everyday words set aside. Shared by the fit check and the keywords. */
/** Past forms that the simple endings below cannot reach. */
const IRREGULAR: Record<string, string> = {
  led: "lead",
  built: "build",
  ran: "run",
  grew: "grow",
  drove: "drive",
  sold: "sell",
  bought: "buy",
  won: "win",
  wrote: "write",
  written: "write",
  took: "take",
  made: "make",
  held: "hold",
  taught: "teach",
  oversaw: "oversee",
  brought: "bring",
  spent: "spend",
  began: "begin",
  kept: "keep",
  met: "meet",
  paid: "pay",
  sent: "send",
  undertook: "undertake",
  /** Canva is a design tool, and Canvas is where courses are kept. */
  canvas: "canvas",
  analysis: "analys",
  analyses: "analys",
  analyse: "analys",
  analyze: "analys",
  analysed: "analys",
  analyzed: "analys",
  analysing: "analys",
  analyzing: "analys",
  analyst: "analys",
  analysts: "analys",
  analytics: "analys",
  analytical: "analys",
};

/** "Organise" and "organize", "labour" and "labor" are one word. */
const americanSpelling = (w: string) =>
  w
    .replace(/(?<=[a-z]{3}[lntrdmg])is(?=(?:e|ed|es|er|ers|ing|ation|ations)$)/, "iz")
    .replace(/(?<=[a-z]{2}[bvlmn])our(?=s?$|ed$|ing$)/, "or")
    .replace(/(?<=[a-z]{3})tre(?=s?$)/, "ter")
    .replace(/^programme(?=s?$)/, "program");

const hasVowel = (s: string) => /[aeiouy]/.test(s);

/** Endings tried in turn, each with the shortest word it may be taken from. */
const ENDINGS: [string, number][] = [
  ["ship", 7],
  ["ation", 8],
  ["ion", 6],
  ["ment", 7],
  ["er", 5],
  ["or", 6],
  ["ical", 7],
  ["ic", 6],
  ["at", 6],
  ["e", 5],
  ["y", 6],
];

/**
 * A light stemmer: brings plurals, -ing and -ed forms, and a few common
 * endings (-ment, -er, -ion) to one shared form, so that "managed a team"
 * answers "team management". It is deliberately simple and only has to be
 * consistent between the job description and the CV.
 */
export function stem(word: string): string {
  let w = word.toLowerCase().slice(0, 40);
  if (Object.hasOwn(IRREGULAR, w)) return IRREGULAR[w] ?? w;
  if (w.length <= 3) return w;
  w = americanSpelling(w);

  if (w.endsWith("ies") && w.length > 4) w = `${w.slice(0, -3)}y`;
  else if (/(sses|shes|ches|xes)$/.test(w)) w = w.slice(0, -2);
  else if (w.endsWith("s") && !/(ss|us|is)$/.test(w)) w = w.slice(0, -1);
  if (Object.hasOwn(IRREGULAR, w)) return IRREGULAR[w] ?? w;

  if (w.endsWith("ing") && w.length > 5 && hasVowel(w.slice(0, -3))) w = w.slice(0, -3);
  else if (w.endsWith("ed") && w.length > 4 && hasVowel(w.slice(0, -2))) w = w.slice(0, -2);

  for (let pass = 0; pass < 4; pass++) {
    const ending = ENDINGS.find(
      ([end, min]) => w.endsWith(end) && w.length >= min && hasVowel(w.slice(0, -end.length)),
    );
    if (!ending) break;
    w = w.slice(0, -ending[0].length);
  }
  // "plann" (from planned) and "plan" must meet, so a doubled last letter is halved.
  if (w.length > 3 && w[w.length - 1] === w[w.length - 2]) w = w.slice(0, -1);
  return w;
}

/**
 * Words that say nothing about the job itself: everyday words, and the filler
 * that fills job descriptions ("strong", "proven", "experience", "skills").
 */
const COMMON_WORDS = `annum exceed a an the and or but of in on at to for with by from as is are was were be been being am
will would should shall can could may might must have has had having do does did done you your yours we our us
they their them he she it its this that these those who whom whose what which when where why how all any some
such other others another etc eg ie per via within across into onto over under about above below between among
through throughout during before after also including include includes included well more most less least than
then not no nor both either neither each every if else while up out off new own able ability abilities strong
strongly excellent good great proven demonstrated demonstrable demonstrate solid deep sound exceptional
outstanding relevant related similar equivalent preferred preferably prefer required require requires
requirement requirements minimum maximum plus bonus nice desirable desired ideally ideal experience experienced
experiences expertise knowledge understanding understand familiarity familiar exposure background track record
skills skill skilled working work works worked role roles position positions candidate candidates applicant
year years yrs yr level levels high highly hands like using use used ensure ensuring various multiple several
many much key effectively effective successfully successful need needs needed looking look someone person
people environment fast paced team teams large small big complex senior junior mid full part time day days
based responsibility responsibilities responsible duties duty degree field discipline institute institution
university college exp reputed recognised recognized premier tier accredited qualification qualifications qualified
attitude mindset passion passionate motivated self starter player oriented orientation driven comfortable
willing willingness eager keen proactive dynamic best better just only very really quite one first second
least there here get gets got inter min proficient proficiency proficiently procedure procedures know knows knowing make makes take takes come comes help helps join joining advantage optional
added would great have having mandatory essential must should excellent communication interpersonal
please note apply applying job jobs opportunity company organisation organization firm business unit`;
/** Words kept even though the list above would drop them. "business" and "communication" carry meaning. */
const KEEP = new Set(["business", "communication", "people", "one"]);
export const STOP = new Set(
  COMMON_WORDS.split(/\s+/)
    .filter((w) => w && !KEEP.has(w))
    .flatMap((w) => [w, stem(w)]),
);

export const WORD = /(?<![A-Za-z0-9])[A-Za-z][A-Za-z0-9+#]{0,39}/g;
