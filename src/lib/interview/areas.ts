/**
 * What each kind of interview is really checking, and which question checks it.
 *
 * An HR screen, a panel and a final round listen for different things. Each round has its own
 * short list of areas, and every question in the bank belongs to one of them, so a scorecard
 * can say what was tested, how it went, and what was never asked about.
 */
import type { RoundId } from "./questions";
import { TAILORED, type Topic } from "./tailored";

export type AreaId =
  | "story"
  | "motive"
  | "interest"
  | "practical"
  | "self"
  | "scope"
  | "results"
  | "people"
  | "judgement"
  | "learning"
  | "depth"
  | "business"
  | "leaders"
  | "fit";

export interface Area {
  label: string;
  /** The question in the interviewer's head. */
  checks: string;
}

export const AREAS: Record<AreaId, Area> = {
  story: { label: "Your story", checks: "Is it clear who you are and what you have done?" },
  motive: { label: "Why you want to move", checks: "Is there a good reason, looking forward?" },
  interest: { label: "Interest in this job", checks: "Do you want this job, or any job?" },
  practical: { label: "Practical fit", checks: "Will notice, pay and place work out?" },
  self: { label: "Knowing yourself", checks: "Are you honest about how you work?" },
  scope: { label: "Size of your role", checks: "How much do you really own today?" },
  results: { label: "Results and proof", checks: "What changed because of you?" },
  people: { label: "Working with people", checks: "Can you handle people who disagree?" },
  judgement: { label: "Decisions", checks: "How do you choose when it is not clear?" },
  learning: { label: "Owning mistakes", checks: "Do you own it, and do better next time?" },
  depth: { label: "Depth in your field", checks: "Do you know your work inside out?" },
  business: { label: "Business view", checks: "Do you see beyond your own function?" },
  leaders: { label: "Building a team", checks: "Do people grow under you?" },
  fit: { label: "Fit for this job", checks: "Can you do what this job asks for?" },
};

/**
 * The areas of each round, most telling first. "Fit for this job" is left out of the list
 * because only questions about the person's own CV and job test it.
 */
export const ROUND_AREAS: Record<RoundId, readonly AreaId[]> = {
  general: ["story", "results", "people", "judgement", "learning", "motive", "interest"],
  hr: ["story", "motive", "interest", "practical", "self"],
  manager: ["story", "scope", "results", "people", "judgement", "learning", "interest"],
  panel: ["story", "depth", "people", "judgement", "learning", "interest"],
  cxo: ["story", "business", "results", "judgement", "leaders", "learning", "interest"],
};

/** "Ready for a panel". */
export const ROUND_NAMES: Record<RoundId, string> = {
  general: "an interview",
  hr: "an HR screen",
  manager: "a hiring manager",
  panel: "a panel",
  cxo: "a final round",
};

const BANK: Record<AreaId, readonly string[]> = {
  story: [
    "general-opener",
    "hr-opener",
    "hr-career-gap",
    "hr-job-changes",
    "manager-opener",
    "panel-opener",
    "cxo-opener",
  ],
  motive: [
    "general-next-role",
    "general-why-leave",
    "general-five-years",
    "hr-why-move",
    "hr-counter-offer",
  ],
  interest: ["hr-why-company", "hr-know-about-us", "closing-your-questions"],
  practical: [
    "hr-notice-period",
    "hr-current-ctc",
    "hr-expected-ctc",
    "hr-relocation",
    "hr-other-interviews",
    "hr-office-days",
  ],
  self: ["hr-culture", "hr-manager-view"],
  scope: ["manager-scope"],
  results: [
    "general-proud-work",
    "general-why-you",
    "manager-best-result",
    "manager-improved-process",
    "cxo-business-impact",
  ],
  people: [
    "general-led-change",
    "general-disagreement",
    "general-keep-informed",
    "manager-conflict",
    "manager-low-performer",
    "manager-how-managed",
    "manager-push-back",
    "manager-delegate",
    "panel-cross-functional",
    "panel-opposing-stakeholders",
    "panel-disagree-senior",
    "panel-bad-news",
    "panel-win-over",
  ],
  judgement: [
    "general-urgent",
    "general-first-90",
    "general-incomplete-info",
    "manager-hard-decision",
    "manager-first-90",
    "manager-prioritise",
    "panel-pressure",
    "panel-data-changed-mind",
    "panel-unclear-data",
    "cxo-unpopular-call",
    "cxo-budget-cut",
    "cxo-disagree-ceo",
    "cxo-what-you-need",
  ],
  learning: [
    "general-setback",
    "general-strengths",
    "general-learn-fast",
    "manager-failure",
    "manager-missed-target",
    "manager-hardest-part",
    "panel-functional-mistake",
    "panel-hard-to-work-with",
    "cxo-failed-bet",
  ],
  depth: ["panel-depth", "panel-explain-simply", "panel-weekly-numbers", "panel-field-changing"],
  business: ["cxo-strategy", "cxo-three-years", "cxo-biggest-risk", "cxo-short-long-term"],
  leaders: ["cxo-build-team", "cxo-let-go", "cxo-grow-leaders", "cxo-legacy"],
  fit: [],
};

/** Questions about the person's own CV and job: the first of these that the round has. */
const TOPICS: Record<Topic, readonly AreaId[]> = {
  result: ["results", "depth", "story"],
  line: ["results", "depth", "story"],
  "duty-line": ["results", "depth", "story"],
  team: ["leaders", "people", "story"],
  current: ["scope", "story"],
  move: ["motive", "story"],
  break: ["story"],
  near: ["fit"],
  gap: ["fit"],
  years: ["fit"],
  proof: ["fit"],
  duty: ["fit"],
};

const AREA_OF = new Map(
  (Object.entries(BANK) as [AreaId, readonly string[]][]).flatMap(([area, ids]) =>
    ids.map((id) => [id, area] as const),
  ),
);
const TOPIC_OF = new Map(TAILORED.map((t) => [t.id, t.topic]));

/** The area a question tests in this round. */
export function areaOf(questionId: string, round: RoundId): AreaId {
  const known = AREA_OF.get(questionId);
  if (known) return known;
  const topic = TOPIC_OF.get(questionId);
  const choices = topic ? TOPICS[topic] : [];
  return choices.find((a) => a === "fit" || ROUND_AREAS[round].includes(a)) ?? "story";
}
