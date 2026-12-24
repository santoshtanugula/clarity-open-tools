/**
 * The scorecard for a whole practice: a verdict, the areas this kind of interview checks, and
 * the one thing to fix in each answer.
 *
 * There are two ways to mark an answer. The fixed rules mark how it was told: a real example,
 * what the person did, what changed, a number, enough to go on. They cannot tell whether it
 * was a good answer to the question, and the verdict says so. When every answer has an AI
 * rating, that is used instead. The two are never mixed in one scorecard, and in both cases
 * the score and the verdict are worked out here, by the same sums every time.
 */
import type { Debrief } from "@/lib/ai/types";

import { AREAS, areaOf, ROUND_AREAS, ROUND_NAMES, type AreaId } from "./areas";
import { GOOD_ORDER, IMPROVE_ORDER, type AnswerAnalysis, type RuleId } from "./delivery";
import type { RoundId } from "./questions";
import type { InterviewReport, ReportItem } from "./report";
import { hedgeWords, SHAPE_LIMITS, storyShape } from "./structure";

/** 1 weak, 2 needs work, 3 solid, 4 strong. The scale most hiring scorecards use. */
export type Level = 1 | 2 | 3 | 4;
export const LEVEL_LABELS: Record<Level, string> = {
  1: "Weak",
  2: "Needs work",
  3: "Solid",
  4: "Strong",
};

export function levelOf(score: number): Level {
  if (score >= 80) return 4;
  if (score >= 60) return 3;
  return score >= 40 ? 2 : 1;
}

/** What the AI said about one answer. */
export interface AiMark {
  rating: Level;
  improve: string;
}

export interface AnswerMark {
  /** Its place in the interview, from 0. */
  index: number;
  question: string;
  area: AreaId;
  score: number;
  level: Level;
  skipped: boolean;
  /** The one thing to do better, or null when no rule found any. */
  fix: string | null;
}

export interface AreaMark {
  id: AreaId | "delivery";
  label: string;
  checks: string;
  score: number;
  level: Level;
  /** Why, in a sentence. Only when there is something to add to the answers' own fixes. */
  why: string | null;
  answers: AnswerMark[];
}

export type VerdictId = "ready" | "nearly" | "not-yet" | "basics" | "too-little";

export interface Scorecard {
  source: "rules" | "ai";
  /** Out of 100. Null when there is too little to judge. */
  score: number | null;
  verdict: { id: VerdictId; title: string; why: string };
  areas: AreaMark[];
  answers: AnswerMark[];
  /** Areas this round checks that no question touched this time. */
  untested: string[];
  /** What to fix first, most useful first. */
  priorities: string[];
}

// ── Marking one answer by the rules ─────────────────────────────────────────────

/** The rules hear how an answer is told, not whether it is right, so they never give full marks. */
const RULES_BEST = 90;
/** Fewer different words than this, as a share, is the same thing said over and over. */
const MIN_VARIETY = 0.3;
const DELIVERY_RULES: Partial<Record<RuleId, number>> = {
  "fillers-many": 30,
  "pace-fast": 25,
  "pace-slow": 20,
  "length-long": 20,
  hedging: 15,
};

const QUESTION_START =
  /(?:^|[.?!\n]|\band\b|,)\s*(?:so )?(?:what|how|who|when|where|why|which|is|are|do|does|did|can|could|would|will)\b/gi;
const PRACTICAL =
  /\d|\b(?:one|two|three|four|six|sixty|ninety|thirty|months?|weeks?|days?|immediate(?:ly)?|lakhs?|yes|no|open to|happy to|fine with|comfortable|not (?:open|able|interviewing))\b/i;

/** How well one answer was told, from 0 to 100. */
export function ruleScore(item: Pick<ReportItem, "answer" | "analysis">): number {
  const { answer, analysis } = item;
  const { words } = analysis;
  if (words === 0) return 0;
  const fired = new Set(analysis.feedback.map((line) => line.rule));
  const caps = [RULES_BEST];

  const said = answer.text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  if (said.length >= 12 && new Set(said).size / said.length < MIN_VARIETY) caps.push(15);

  let score = 0;
  if (answer.question.style === "brief") {
    if (answer.question.id === "closing-your-questions") {
      const asked = Math.max(
        answer.text.match(/\?/g)?.length ?? 0,
        answer.text.match(QUESTION_START)?.length ?? 0,
      );
      score = asked >= 2 ? 85 : asked === 1 ? 65 : 35;
    } else {
      score = PRACTICAL.test(answer.text) ? 80 : 55;
    }
    if (fired.has("length-long")) score -= 15;
    if (words < 4) caps.push(35);
  } else if (answer.question.style === "story") {
    // Too short to have a shape: "I" at least says who did it.
    const did = analysis.shape ? analysis.shape.firstAction !== null : analysis.iCount > 0;
    if (did) score += 30;
    if (fired.has("result-yes")) score += 30;
    if (fired.has("number-yes")) score += 15;
    if (!fired.has("length-short")) score += 15;
    if (!fired.has("ownership-we")) score += 10;
    if (fired.has("shape-long-scene")) score -= 10;
    // A story with one of these missing is not a finished story, however good the rest is.
    if (fired.has("general-talk")) caps.push(40);
    if (fired.has("shape-no-action")) caps.push(45);
    if (fired.has("result-no") || fired.has("ownership-we")) caps.push(58);
    // Short but whole is still a good answer. Short and unfinished is not.
    if (fired.has("length-short")) caps.push(did && fired.has("result-yes") ? 72 : 55);
    if (words < 20) caps.push(20);
  } else {
    const example = analysis.resultPhrase !== null || Boolean(storyShape(answer.text)?.firstAction);
    if (example) score += 25;
    if (fired.has("number-yes")) score += 20;
    if (!fired.has("length-short")) score += 35;
    if (!fired.has("length-long")) score += 10;
    if (hedgeWords(answer.text).length < SHAPE_LIMITS.minHedges) score += 10;
    if (fired.has("length-short") && !example) caps.push(50);
    if (words < 15) caps.push(20);
  }
  return Math.max(5, Math.min(score, ...caps));
}

/** How one answer came across: fillers, pace, length and sounding sure. */
function deliveryScore(analysis: AnswerAnalysis): number {
  const lost = analysis.feedback.reduce((sum, line) => sum + (DELIVERY_RULES[line.rule] ?? 0), 0);
  return Math.max(10, 95 - lost);
}

function firstLine(
  analysis: AnswerAnalysis,
  order: readonly RuleId[],
  only: (rule: RuleId) => boolean = () => true,
): string | null {
  const lines = analysis.feedback.filter((line) => only(line.rule) && order.includes(line.rule));
  lines.sort((a, b) => order.indexOf(a.rule) - order.indexOf(b.rule));
  return lines[0]?.text ?? null;
}

// ── Putting it together ─────────────────────────────────────────────────────────

/** An AI rating as a score, in the middle of its level. */
const RATING_SCORES: Record<Level, number> = { 1: 20, 2: 50, 3: 72, 4: 92 };
/** How much of a rules score is how the person came across, rather than how they told it. */
const DELIVERY_SHARE = 0.1;
/** Voice and pace are counted by rules, so an AI score shows them and leaves them out. */
export const DELIVERY_APART = "Counted from your recording, not by the AI. It is not in the score.";
/** "What is your notice period?" counts for less than a story does. */
const BRIEF_WEIGHT = 0.5;
/** Fewer questions than this is a try at an answer, not an interview. */
const MIN_FOR_ROUND = 3;

const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

const TITLES: Record<Exclude<VerdictId, "too-little">, { round: string; plain: string }> = {
  ready: { round: "Ready for", plain: "Well told" },
  nearly: { round: "Nearly ready for", plain: "Nearly there" },
  "not-yet": { round: "Not ready yet for", plain: "Needs another go" },
  basics: { round: "A long way from ready for", plain: "Too thin so far" },
};

/** "Decisions", "Decisions and Your story". */
const listed = (labels: string[]) =>
  labels.length < 2 ? labels.join("") : `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}`;

function verdictFor(input: {
  source: Scorecard["source"];
  score: number;
  round: RoundId;
  areas: AreaMark[];
  questions: number;
  skipped: number;
}): Scorecard["verdict"] {
  const { source, score, round, areas, questions, skipped } = input;
  const content = areas.filter((a) => a.id !== "delivery");
  let id: Exclude<VerdictId, "too-little"> =
    score >= 78 ? "ready" : score >= 62 ? "nearly" : score >= 42 ? "not-yet" : "basics";
  // One bad area or a question left open is enough for a real interviewer to say no.
  if (id === "ready" && (skipped > 0 || content.some((a) => a.level === 1))) id = "nearly";

  // The rules have not judged what was said, so they never call anyone ready for a round.
  const title =
    source === "ai" && questions >= MIN_FOR_ROUND
      ? `${TITLES[id].round} ${ROUND_NAMES[round]}`
      : TITLES[id].plain;

  const top = Math.max(...content.map((a) => a.level));
  const low = Math.min(...content.map((a) => a.level));
  const at = (level: number) =>
    listed(content.filter((a) => a.level === level).map((a) => a.label));
  const parts: string[] = [];
  if (content.length > 1 && top > low && top >= 3) parts.push(`Strongest: ${at(top)}.`);
  if (content.length > 1 && low < 3) parts.push(`Holding you back: ${at(low)}.`);
  if (content.length > 1 && low >= 3) parts.push("No weak area in this practice.");
  if (skipped > 0)
    parts.push(
      `You skipped ${skipped} ${skipped === 1 ? "question, and it counts" : "questions, and they count"} as zero.`,
    );
  return { id, title, why: parts.join(" ") };
}

export function buildScorecard(
  report: InterviewReport,
  round: RoundId,
  ai: { marks: readonly (AiMark | null)[]; debrief: Debrief | null } | null = null,
): Scorecard {
  const { items, summary } = report;
  const source =
    ai && summary.answered > 0 && items.every((it, i) => it.analysis.words === 0 || ai.marks[i])
      ? "ai"
      : "rules";
  const debrief = source === "ai" ? (ai?.debrief ?? null) : null;

  const answers = items.map((item, index): AnswerMark => {
    const { answer, analysis } = item;
    const skipped = analysis.words === 0;
    const mark = source === "ai" ? ai?.marks[index] : null;
    const score = skipped ? 0 : mark ? RATING_SCORES[mark.rating] : ruleScore(item);
    const level = levelOf(score);
    const against = item.againstCv?.tone === "improve" ? item.againstCv.text : null;
    const fix = skipped
      ? `You skipped this one. Aim for: ${answer.question.lookFor}`
      : mark
        ? mark.improve
        : level === 1 && answer.question.style !== "story"
          ? // "Add a number" is no help to someone who has hardly answered.
            `This is too thin to judge. Aim for: ${answer.question.lookFor}`
          : (firstLine(analysis, IMPROVE_ORDER, (rule) => !(rule in DELIVERY_RULES)) ??
            against ??
            (level < 3 ? `Aim for: ${answer.question.lookFor}` : null));
    return {
      index,
      question: answer.question.text,
      area: areaOf(answer.question.id, round),
      score,
      level,
      skipped,
      fix,
    };
  });

  const tested = new Set(answers.map((a) => a.area));
  const order = [...ROUND_AREAS[round], "fit" as const];
  const ids = [...order, ...tested].filter((id, i, all) => tested.has(id) && all.indexOf(id) === i);
  const areas: AreaMark[] = ids.map((id) => {
    const own = answers.filter((a) => a.area === id);
    const score = Math.round(mean(own.map((a) => a.score)));
    const best = [...own].sort((a, b) => b.score - a.score)[0];
    const good = best && items[best.index];
    return {
      id,
      ...AREAS[id],
      score,
      level: levelOf(score),
      why:
        debrief?.areas.find((a) => a.id === id)?.why ??
        (source === "rules" && good && levelOf(score) >= 3
          ? firstLine(good.analysis, GOOD_ORDER, (rule) => !/^(?:pace|fillers|length)/.test(rule))
          : null),
      answers: own,
    };
  });

  // Typing has no voice or pace, so only spoken answers are marked on how they came across.
  const spoken = items.filter((item) => item.analysis.seconds !== null);
  if (spoken.length > 0) {
    const score = Math.round(mean(spoken.map((item) => deliveryScore(item.analysis))));
    // The commonest thing to fix, or the commonest thing that went well.
    const line = (rules: readonly RuleId[]) => {
      const counted = rules
        .map((rule) => ({
          rule,
          lines: spoken.flatMap((i) => i.analysis.feedback.filter((l) => l.rule === rule)),
        }))
        .filter((r) => r.lines.length > 0)
        .sort((a, b) => b.lines.length - a.lines.length);
      return counted[0]?.lines[0]?.text ?? null;
    };
    areas.push({
      id: "delivery",
      label: "How you came across",
      checks: source === "ai" ? DELIVERY_APART : "Are you easy to follow, and sure of yourself?",
      score,
      level: levelOf(score),
      why:
        line(Object.keys(DELIVERY_RULES) as RuleId[]) ??
        line(["pace-good", "fillers-few", "length-good"]),
      answers: [],
    });
  }

  // Another go at one or two questions is not meant to cover the round.
  const untested =
    items.length < MIN_FOR_ROUND
      ? []
      : ROUND_AREAS[round].filter((id) => !tested.has(id)).map((id) => AREAS[id].label);
  const fixes = [...answers]
    .filter((a) => a.level < 3 && a.fix && !a.skipped)
    .sort((a, b) => a.score - b.score)
    .map((a) => a.fix as string);
  const priorities = debrief?.priorities.length
    ? debrief.priorities
    : source === "ai"
      ? [...new Set(fixes)].slice(0, 2)
      : summary.workOn.map((point) => point.text);

  const base = { source, areas, answers, untested, priorities } as const;
  const tooFew = summary.answered === 0 || (summary.answered < 2 && items.length > 1);
  if (tooFew)
    return {
      ...base,
      score: null,
      verdict: {
        id: "too-little",
        title: "Too little to judge",
        why: `You answered ${summary.answered} of ${items.length} questions. Answer at least two for a verdict.`,
      },
    };

  const weights = items.map((i) => (i.answer.question.style === "brief" ? BRIEF_WEIGHT : 1));
  const content =
    answers.reduce((sum, a, i) => sum + a.score * (weights[i] ?? 1), 0) /
    weights.reduce((sum, w) => sum + w, 0);
  const delivery =
    (source === "rules" ? areas.find((a) => a.id === "delivery")?.score : null) ?? content;
  const score = Math.round(content * (1 - DELIVERY_SHARE) + delivery * DELIVERY_SHARE);
  const verdict = verdictFor({
    source,
    score,
    round,
    areas,
    questions: items.length,
    skipped: items.length - summary.answered,
  });
  return {
    ...base,
    score,
    verdict: debrief ? { ...verdict, why: debrief.summary } : verdict,
  };
}

/** The answers worth another go, weakest first. */
export const weakAnswers = (card: Scorecard): AnswerMark[] =>
  card.answers.filter((a) => a.level < 3).sort((a, b) => a.score - b.score);

/** The scorecard as plain lines, for the copy button and the page to keep. */
export function scorecardLines(card: Scorecard): string[] {
  const by = card.source === "ai" ? "marked by AI" : "marked by fixed rules, on how it was told";
  return [
    `${card.verdict.title}${card.score === null ? "" : `: ${card.score} out of 100`} (${by})`,
    ...(card.verdict.why ? [card.verdict.why] : []),
    ...card.areas.map((a) => `${a.label}: ${LEVEL_LABELS[a.level]}`),
    ...card.priorities.map((p) => `Fix first: ${p}`),
  ];
}
