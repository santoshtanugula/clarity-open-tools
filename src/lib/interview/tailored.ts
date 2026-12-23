/**
 * Interview questions about the person's own CV and the job they pasted.
 *
 * Nothing is written by AI. Each question is a hand-written sentence asked about a quote:
 * a line copied word for word from the CV, or a requirement copied from the job post. The
 * quote is shown above the question, so the sentence itself never changes and can be heard
 * in the recorded natural voice.
 */
import { GAP_MONTHS, isCurrent } from "@/lib/cv/checks";
import type { FitAnalysis, Override, RequirementResult } from "@/lib/cv/fit";
import { hasMetric } from "@/lib/cv/line-score";
import { monthIndex, type CvRole } from "@/lib/cv/parse";
import type { CvReview } from "@/lib/cv/review";
import { findNumbers, collectNumbers, isAllowed } from "@/lib/ai/guard";

import { pickQuestions, type Question, type QuestionQuote, type RoundId } from "./questions";

/** What a question can be about. */
export type Topic =
  | "result"
  | "line"
  | "duty-line"
  | "team"
  | "current"
  | "move"
  | "break"
  | "near"
  | "gap"
  | "years"
  | "proof"
  | "duty";

type Template = Omit<Question, "round" | "opener"> & { topic: Topic; rounds?: RoundId[] };

/**
 * Every sentence must read well after any quote, and must be recorded:
 * see scripts/record-voice.py.
 */
export const TAILORED: readonly Template[] = [
  {
    id: "cv-result-how",
    topic: "result",
    style: "story",
    text: "This line on your CV caught my eye. How did you get that result, and what was your own part in it?",
    lookFor:
      "Where things stood before, two or three things you did yourself, and the same number that is on your CV.",
  },
  {
    id: "cv-result-hardest",
    topic: "result",
    style: "story",
    text: "Take me through this line on your CV. What was the hardest part, and what would you do differently today?",
    lookFor:
      "One real difficulty, the choice you made, the result, and one honest thing you have learned since.",
  },
  {
    id: "cv-result-business",
    topic: "result",
    rounds: ["cxo", "panel"],
    style: "explain",
    text: "Look at this line on your CV. What did it mean for the business, in revenue, cost or customers?",
    lookFor:
      "The link from your work to money, risk or customers, in plain words and with the number from your CV.",
  },
  {
    id: "cv-line-change",
    topic: "line",
    style: "story",
    text: "Your CV has this line, but it does not say what came of it. What changed because of your work, and how do you know?",
    lookFor:
      "What was different afterwards, with a number, a before and after, or something a customer or manager said.",
  },
  {
    id: "cv-line-example",
    topic: "line",
    style: "story",
    text: "I want to understand this line on your CV better. Walk me through one real example, from start to finish.",
    lookFor:
      "One named example, what you did in order, and how it ended. Not a general description.",
  },
  {
    id: "cv-duty-line",
    topic: "duty-line",
    style: "story",
    text: "This line on your CV sounds like a duty. What did you personally do, and what came out of it?",
    lookFor:
      "What you did with your own hands or decisions, and one result. This is also a line to rewrite on your CV.",
  },
  {
    id: "cv-team-lead",
    topic: "team",
    style: "story",
    text: "This line on your CV mentions people you led. Tell me about someone in that team who was struggling, and what you did.",
    lookFor:
      "How you noticed, the conversation you had, the support you gave, and where that person ended up.",
  },
  {
    id: "cv-current-role",
    topic: "current",
    style: "explain",
    text: "Tell me about this role on your CV. What do you own today, and why would you leave it?",
    lookFor:
      "What you are responsible for and its size, then a forward-looking reason to move, with nothing negative about your employer.",
  },
  {
    id: "cv-role-move",
    topic: "move",
    style: "explain",
    text: "Your CV shows this move from one role to the next. What made you take it, and what did you gain?",
    lookFor:
      "One clear reason, something you learned or grew into, and a link to why this role comes next.",
  },
  {
    id: "cv-role-break",
    topic: "break",
    style: "explain",
    text: "Your CV shows a break between these two roles. What did you do in that time?",
    lookFor:
      "An honest reason in a sentence or two, anything you learned or did, and why you are ready now.",
  },
  {
    id: "job-gap-closest",
    topic: "gap",
    style: "explain",
    text: "This job asks for something I could not find on your CV. What is the closest experience you have?",
    lookFor:
      "A straight answer on what you have and have not done, the nearest thing you have done, and how it carries over.",
  },
  {
    id: "job-gap-learn",
    topic: "gap",
    style: "explain",
    text: "This is a must-have for the job, and your CV does not show it. How would you get up to speed in your first 90 days?",
    lookFor:
      "What you know already, a week-by-week way to learn the rest, and one time you learned something this fast before.",
  },
  {
    id: "job-near-tool",
    topic: "near",
    style: "explain",
    text: "Your CV does not name the tool this job asks for, but it does name one like it. What would carry over, and what would you need to learn?",
    lookFor:
      "One thing you have built or run in the tool you know, what works the same way in the new one, and a real plan for the rest.",
  },
  {
    id: "job-near-switch",
    topic: "near",
    style: "story",
    text: "This job uses a different tool from the one on your CV. Tell me about a time you had to switch tools at work.",
    lookFor:
      "Which tool you moved from and to, what you did in the first weeks, and how long it took until you were as fast as before.",
  },
  {
    id: "job-years",
    topic: "years",
    style: "explain",
    text: "This job asks for more years of experience than your CV shows. Why should we still talk to you?",
    lookFor:
      "Two results that show you already work at this level, rather than an apology for the number of years.",
  },
  {
    id: "job-proof-time",
    topic: "proof",
    style: "story",
    text: "This is a must-have for the job. Tell me about a time you did exactly this.",
    lookFor:
      "One example that uses the job's own words, your part in it, and a result with a number if you have one.",
  },
  {
    id: "job-proof-best",
    topic: "proof",
    style: "story",
    text: "The job needs this from day one. What is your best proof that you can do it?",
    lookFor: "Your single strongest example, said in under two minutes, ending with the result.",
  },
  {
    id: "job-duty-approach",
    topic: "duty",
    style: "explain",
    text: "This would be part of your job here. How would you go about it in your first three months?",
    lookFor:
      "Who you would talk to first, what you would look at, one early win, and what you would leave alone.",
  },
  {
    id: "job-duty-wrong",
    topic: "duty",
    style: "explain",
    text: "This would be part of your job here. What usually goes wrong with it, and how would you stop that?",
    lookFor:
      "One or two problems you have really seen, the early signs, and what you do to prevent them.",
  },
];

/** What each round cares about most, in the order the questions are asked. */
const RECIPES: Record<RoundId, Topic[]> = {
  general: [
    "result",
    "near",
    "gap",
    "duty-line",
    "proof",
    "line",
    "duty",
    "move",
    "years",
    "current",
  ],
  hr: ["current", "years", "break", "move", "near", "gap", "result", "proof"],
  manager: ["result", "near", "gap", "duty", "team", "duty-line", "proof", "line", "years"],
  panel: ["result", "near", "gap", "proof", "duty", "line", "team", "duty-line"],
  cxo: ["result", "duty", "gap", "team", "proof", "move", "line"],
};

export interface PracticeSource {
  review: CvReview;
  /** The job comparison, when the person pasted a job. */
  fit: FitAnalysis | null;
  overrides: Record<string, Override>;
}

const MAX_QUOTE = 240;
function clip(text: string): string {
  const tidy = text.replace(/\s+/g, " ").trim();
  if (tidy.length <= MAX_QUOTE) return tidy;
  return `${tidy.slice(0, MAX_QUOTE).replace(/\s+\S*$/, "")}…`;
}

const LED_PEOPLE =
  /\bteam of \d|\b(led|managed|headed|mentored|supervised|built|grew|hired|coached)\b.{0,30}\b(team|people|reports|engineers|analysts|managers|executives|members|staff|associates)\b/i;
const DUTY =
  /^(responsible for|worked (on|with)|helped|involved in|assisted|participated|part of|duties|tasked with|handled)\b/i;

const roleName = (role: CvRole) => role.heading.trim();

/** Every quote that a question could be asked about, by topic, best first. */
export function quotesFor(
  { review, fit, overrides }: PracticeSource,
  now: Date = new Date(),
): Record<Topic, QuestionQuote[]> {
  const cv = (text: string): QuestionQuote => ({ from: "cv", text: clip(text) });
  const job = (r: RequirementResult): QuestionQuote => ({ from: "job", text: clip(r.text) });

  const lines = review.lines.map((line) => ({ ...line, metric: hasMetric(line.text) }));
  const strongest = [...lines].sort((a, b) => b.score - a.score);
  const weakest = [...lines].sort((a, b) => a.score - b.score);

  const spans = review.parsed.roles
    .map((role) => ({
      role,
      start: monthIndex(role.startDate, now, "start"),
      end: monthIndex(role.endDate, now, "end"),
    }))
    .filter(
      (r): r is typeof r & { start: number; end: number } =>
        r.start !== null && r.end !== null && r.end >= r.start && Boolean(roleName(r.role)),
    )
    .sort((a, b) => a.start - b.start);
  const moves: QuestionQuote[] = [];
  const breaks: QuestionQuote[] = [];
  let reach = spans[0];
  for (const span of spans.slice(1)) {
    if (!reach) break;
    const pair = cv(
      `${roleName(reach.role)} (until ${reach.role.endDate}), then ${roleName(span.role)} (from ${span.role.startDate})`,
    );
    // The same rule as the gap check in CV Check. Overlapping roles are neither move nor break.
    if (span.start - reach.end > GAP_MONTHS) breaks.unshift(pair);
    else if (span.start >= reach.end) moves.unshift(pair);
    if (span.end > reach.end) reach = span;
  }
  const current = spans.filter((s) => isCurrent(s.role.endDate)).at(-1);

  const asked = (fit?.requirements ?? []).filter((r) => overrides[r.id] !== "na");
  const has = (r: RequirementResult) => overrides[r.id] === "have" || r.status === "met";
  const musts = asked.filter((r) => r.kind === "must");
  const missing = musts.filter((r) => !has(r) && r.status === "missing");

  return {
    result: strongest.filter((l) => l.metric).map((l) => cv(l.text)),
    line: weakest.filter((l) => !l.metric && !DUTY.test(l.text)).map((l) => cv(l.text)),
    "duty-line": weakest.filter((l) => DUTY.test(l.text)).map((l) => cv(l.text)),
    team: strongest.filter((l) => LED_PEOPLE.test(l.text)).map((l) => cv(l.text)),
    current: current ? [cv(roleName(current.role))] : [],
    move: moves,
    break: breaks,
    // Only the tool itself is quoted: its line may list others the person does have.
    near: asked.flatMap((r) => (r.near && !has(r) ? [{ from: "job", text: r.near.asked }] : [])),
    gap: missing.filter((r) => !r.near && r.years?.ok !== false && !r.found.length).map(job),
    years: missing.filter((r) => r.years?.ok === false).map(job),
    // A line that only asks for years or a degree has no story behind it.
    // One the CV only half shows is asked about here too: "I could not find it" would be wrong.
    proof: [...musts.filter(has), ...missing.filter((r) => r.found.length)]
      .filter((r) => !r.years && !DEGREE_LINE.test(r.text))
      .map(job),
    duty: asked
      .filter((r) => r.source === "responsibilities")
      // Real tasks before scene-setting such as "You will run the...".
      .sort((a, b) => Number(SCENE.test(a.text)) - Number(SCENE.test(b.text)))
      .map(job),
  };
}
const SCENE = /^(you|we|our|as|the|this|in)\b/i;
const DEGREE_LINE = /\b(degree|graduate|bachelor|master|mba|b\.?\s?tech|diploma|certifi)/i;

/**
 * Picks the questions for one practice from the person's own CV and job.
 * - The round's opener comes first and, with five or more, the closing question comes last,
 *   as in an ordinary practice.
 * - In between, topics follow the round's recipe. No quote and no sentence is used twice.
 * - When the CV and job run out, ordinary questions for the round fill the rest.
 */
export function pickTailored(
  source: PracticeSource,
  round: RoundId,
  count: number,
  rng: () => number = Math.random,
  now: Date = new Date(),
): Question[] {
  const ordinary = pickQuestions(round, count, rng);
  const total = ordinary.length;
  const hasClosing = total >= 5;
  const slots = Math.max(0, total - 1 - (hasClosing ? 1 : 0));

  const quotes = quotesFor(source, now);
  const usedQuotes = new Set<string>();
  const usedIds = new Set<string>();
  const picked: Question[] = [];
  const take = (topic: Topic): boolean => {
    const quote = quotes[topic].find((q) => !usedQuotes.has(q.text));
    const templates = TAILORED.filter(
      (t) => t.topic === topic && !usedIds.has(t.id) && (!t.rounds || t.rounds.includes(round)),
    );
    const template =
      templates[Math.min(templates.length - 1, Math.floor(rng() * templates.length))];
    if (!quote || !template) return false;
    usedQuotes.add(quote.text);
    usedIds.add(template.id);
    const { id, text, lookFor, style } = template;
    picked.push({ id, round, text, lookFor, style, quote });
    return true;
  };
  // Go through the recipe again (a second result, a second gap) until nothing new comes up.
  for (let more = true; more && picked.length < slots;) {
    more = false;
    for (const topic of RECIPES[round]) {
      if (picked.length >= slots) break;
      if (take(topic)) more = true;
    }
  }

  const middle = [...picked, ...ordinary.slice(1, 1 + slots - picked.length)];
  return [...ordinary.slice(0, 1), ...middle, ...(hasClosing ? ordinary.slice(-1) : [])];
}

/** The first few questions, always the same for the same CV and job, to show what is coming. */
export function previewQuestions(source: PracticeSource, howMany = 3): Question[] {
  return pickTailored(source, "general", howMany + 1, () => 0).filter((q) => q.quote);
}

/**
 * "2" is in half of all answers, so a small number only counts as the one on the CV when the
 * answer is on the same subject, or says it as the same percentage.
 */
function sameThing(n: { text: string; bare: number }, quote: string, answer: string): boolean {
  if (n.bare >= 10 || /[₹$€£]/.test(n.text)) return true;
  const said = answer.toLowerCase();
  if (/%/.test(n.text)) return /%|\bper ?cent/.test(said);
  const words = quote.toLowerCase().match(/[a-z]{5,}/g) ?? [];
  // Whole words only: "checking charts" is not in "a checklist".
  return words.some((w) =>
    new RegExp(`\\b${w.replace(/(?:es|s|ed|ing)$/, "")}(?:e|es|s|ed|ing)?\\b`).test(said),
  );
}

/** Compares an answer with the CV line or requirement it was about. Null when nothing fired. */
export function quoteFeedback(
  quote: QuestionQuote | undefined,
  answer: string,
): { tone: "good" | "improve"; text: string } | null {
  if (!quote || quote.from !== "cv" || !answer.trim() || !hasMetric(quote.text)) return null;
  const said = collectNumbers(answer);
  // A year on its own ("in 2023") is a date, not proof.
  const written = findNumbers(quote.text, { words: false }).filter(
    (n) => !/^(19|20)\d{2}$/.test(n.text.trim()),
  );
  if (!written.length) return null;
  const label = (n: { text: string }) => n.text.trim();
  const repeated = written.find((n) => isAllowed(n, said) && sameThing(n, quote.text, answer));
  if (repeated)
    return {
      tone: "good",
      text: `You backed it up with the number on your CV (${label(repeated)}).`,
    };
  // Amounts and percentages first: they are the strongest proof.
  const strong = written.filter((n) => /[%₹$]|cent|crore|lakh/i.test(n.text));
  const best = strong.length ? strong : written;
  return {
    tone: "improve",
    text: `Your CV has the proof (${best.slice(0, 2).map(label).join(", ")}), but you did not say it. Say the number out loud.`,
  };
}
