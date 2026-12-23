/**
 * What the person could have said, built only from their own CV.
 *
 * For each question the rules look for the CV line that answers it, and lay the line out the
 * way interviewers listen: the background, what you did, what changed. Every sentence is a CV
 * line said out loud, and carries the line it came from. What the CV does not say is never
 * filled in: that part is a prompt, telling the person what only they can add.
 *
 * Some questions cannot be answered from any CV ("Tell me about a conflict"). For those there
 * is no answer here, because one would have to be made up.
 */
import { isJob, latestRole, type CvDraft, type DraftRole } from "@/lib/cv/draft";
import { headingParts, letterFacts, type LetterFacts } from "@/lib/cv/letter";
import { lineScore } from "@/lib/cv/line-score";
import { isCurrent } from "@/lib/cv/checks";
import { findDateRange } from "@/lib/cv/parse";

import type { Question } from "./questions";
import { tellLine, type ToldLine } from "./say-line";
import { PART_LABELS } from "./report";
import type { StoryPart } from "./structure";

export interface ModelPart {
  part: StoryPart;
  text: string;
  /** The CV line this says. Null when it is a prompt for the person. */
  from: string | null;
}

export interface ModelAnswer {
  parts: ModelPart[];
  /** What each part is called here. An introduction has other parts than a story. */
  labels: Record<StoryPart, string>;
  /** True when nothing is left for the person to add. */
  whole: boolean;
}

interface Evidence {
  line: string;
  told: ToldLine;
  title: string;
  company: string;
  current: boolean;
  role: string;
  /** How strong the line is by itself, and how recent. */
  strength: number;
  /** What the job asks for that it answers, and how much that is worth. */
  answers: string[];
  fit: number;
}

export interface AnswerSource {
  draft: CvDraft;
  /** The job post, or "" when there is none. */
  job: string;
  now?: Date;
}

const PEOPLE =
  /\bteam of (?:\d|two|three|four|five|six|seven|eight|nine|ten)|\b(?:led|lead|leading|managed?|managing|headed|mentor(?:ed|ing)?|supervis(?:ed|ing|e)|trained|coach(?:ed)?|handling team|hired)\b.{0,30}\b(?:team|people|reports|engineers|analysts|managers|executives|members|staff|associates|agents|workers|nurses|teachers|juniors|developers|squad|drivers|foremen)\b/i;
const SCOPE =
  /₹|\bRs\.?\s?\d|\b(?:crore|lakh|budget|P&L|team of|squad of)\b|\d[\d,]*\+?\s(?:\w+\s){0,2}(?:people|engineers|members|reports|agents|workers|employees|stores|plants|sites|customers|clients|vendors|patients|students|cities|branches|accounts|countries)\b/i;
const OTHER_TEAMS =
  /\bcross[- ]functional|\bacross (?:\w+ ){0,2}(?:teams|functions|departments|plants|countries)|\bwith (?:the )?(?:sales|marketing|finance|operations|engineering|design|product|legal|hr|it|supply|plant|client|vendor)\b/i;
const BETTER =
  /\b(?:automat\w+|reduc\w+|cut\w*|sav(?:ed|ing)|improv\w+|streamlin\w+|simplif\w+|standardi[sz]\w+|re(?:designed|built|wrote)|replac\w+|moved|introduced|started|digiti[sz]\w+|down (?:from|to))\b/i;

/** The prompts, for each part of a story the CV line leaves open. */
const ASK: Record<StoryPart, string> = {
  scene: "Say what was going wrong, or why it mattered.",
  action: "Say two or three things you did yourself, in order.",
  result: "Say what changed because of it, with a number if you have one.",
};

/** A line used for another question has to be this much better to be used again. */
const SAID_BEFORE = 6;

type Asks = Partial<Record<StoryPart, string>>;
/** How each question is answered. A question that is not here gets no model answer. */
type Plan =
  | { kind: "intro"; end: string }
  /** One story, from the best line that passes `like`. */
  | { kind: "story"; like?: RegExp; asks?: Asks; also?: string }
  /** The CV line only sets the scene: what happened next is not on any CV. */
  | { kind: "setting"; like: RegExp; asks: Required<Pick<Asks, "action" | "result">> }
  /** Several short proofs. */
  | { kind: "proofs"; like?: RegExp; count: number; end?: string };

const WHY_ROLE = "Say in one line why this role is the next step for you.";
const PLANS: Record<string, Plan> = {
  "general-opener": { kind: "intro", end: WHY_ROLE },
  "hr-opener": { kind: "intro", end: WHY_ROLE },
  "manager-opener": { kind: "intro", end: WHY_ROLE },
  "panel-opener": { kind: "intro", end: "Say what you would bring to this team." },
  "cxo-opener": { kind: "intro", end: WHY_ROLE },
  "cv-current-role": {
    kind: "intro",
    end: "Say what you want next that this role cannot give you, without running it down.",
  },

  "general-proud-work": { kind: "story", also: "Say why this one makes you proud." },
  "manager-best-result": { kind: "story", also: "Say how you measure it." },
  "cxo-business-impact": { kind: "story", also: "Say what it meant in money, risk or customers." },
  "panel-depth": {
    kind: "story",
    also: "Say what someone with less experience would have done instead.",
  },
  "manager-improved-process": {
    kind: "story",
    like: BETTER,
    also: "Say how you got people to use the new way.",
  },
  "panel-cross-functional": {
    kind: "story",
    like: OTHER_TEAMS,
    asks: { scene: "Say who you needed, and what each of them cared about." },
  },

  "manager-low-performer": {
    kind: "setting",
    like: PEOPLE,
    asks: {
      action: "Say who was struggling, how you noticed, and what you did to help.",
      result: "Say where that person ended up.",
    },
  },
  "cxo-grow-leaders": {
    kind: "setting",
    like: PEOPLE,
    asks: {
      action: "Name one person, where they started, and the stretch work you gave them.",
      result: "Say where they are today.",
    },
  },
  "general-led-change": {
    kind: "setting",
    like: PEOPLE,
    asks: {
      action: "Say what had to change, who was against it, and how you brought them along.",
      result: "Say how it ended.",
    },
  },
  "cv-team-lead": {
    kind: "setting",
    like: PEOPLE,
    asks: {
      action: "Say who was struggling, how you noticed, and the talk you had with them.",
      result: "Say where that person ended up.",
    },
  },
  "manager-delegate": {
    kind: "setting",
    like: PEOPLE,
    asks: {
      action: "Say how you decide who does what, with one real example.",
      result: "Say how you check on work, and what came of it that time.",
    },
  },
  "cxo-build-team": {
    kind: "setting",
    like: PEOPLE,
    asks: {
      action: "Say who you hired first, and what you looked for beyond skills.",
      result: "Say what that team went on to do.",
    },
  },

  "manager-scope": {
    kind: "proofs",
    like: SCOPE,
    count: 3,
    end: "Say where your responsibility stops.",
  },
  "general-why-you": { kind: "proofs", count: 3 },
  "job-years": { kind: "proofs", count: 2 },
  "general-strengths": {
    kind: "proofs",
    count: 2,
    end: "Name one honest area to grow, and what you are doing about it.",
  },

  "cv-result-how": { kind: "story" },
  "cv-result-hardest": {
    kind: "story",
    also: "Say which part was hardest, and what you would do differently today.",
  },
  "cv-result-business": {
    kind: "story",
    also: "Say what it meant in money, risk or customers.",
  },
  "cv-line-change": {
    kind: "story",
    asks: { result: "Say what was different afterwards, and how you know." },
  },
  "cv-line-example": {
    kind: "story",
    asks: { scene: "Name one real example: where, when, and what was needed." },
  },
  "cv-duty-line": {
    kind: "story",
    asks: { action: "Say what you did with your own hands or decisions." },
  },
  "job-proof-time": { kind: "story" },
  "job-proof-best": { kind: "story" },
};

/** Questions about something the CV does not show. An honest answer starts with the nearest thing. */
const NEAREST: Record<string, string> = {
  "job-gap-closest": "Say which part of it carries over, and how you would learn the rest.",
  "job-gap-learn": "Say how you would learn the rest in your first 90 days, week by week.",
  "job-near-tool": "Say what works the same way in the new tool, and what you would have to learn.",
  "job-near-switch":
    "Say which tool you moved from and to, and how long it took you to be as fast.",
  "job-duty-approach": "Say who you would talk to first, and one early win you would go for.",
  "job-duty-wrong": "Say what usually goes wrong with it, and the early sign you watch for.",
};

const tidy = (text: string) => text.replace(/\s+/g, " ").trim();
const words = (text: string) => text.toLowerCase().match(/[a-z0-9+#&]{3,}/g) ?? [];

function evidenceIn(draft: CvDraft, facts: LetterFacts): Evidence[] {
  const byId = new Map(facts.points.map((p) => [p.id, p]));
  const roles: DraftRole[] = draft.sections
    .filter((s) => s.kind === "experience")
    .flatMap((s) => s.roles)
    .filter(isJob);
  const loose = draft.sections
    .filter((s) => ["experience", "projects", "achievements"].includes(s.kind))
    .flatMap((s) => (s.lines.length ? [{ id: s.id, heading: "", dates: "", lines: s.lines }] : []));
  return [...roles, ...loose].flatMap((role, i) => {
    const { title, company } = role.heading
      ? headingParts(role.heading)
      : { title: "", company: "" };
    const current = isCurrent(findDateRange(role.dates)?.end);
    return role.lines.flatMap((line) => {
      const told = tellLine(line.text, current);
      if (!told) return [];
      const point = byId.get(line.id);
      const score = lineScore(line.text).score;
      return [
        {
          line: tidy(line.text),
          told,
          title,
          company,
          current,
          role: role.heading,
          strength: score - Math.min(i, 4) * 0.5 + (told.change ? 2 : 0) + (told.did ? 1 : 0),
          answers: point?.answers ?? [],
          fit: point ? point.points - score : 0,
        },
      ];
    });
  });
}

const anA = (title: string) => (/^(?:[aeiou]|HR\b|MIS\b)/i.test(title) ? "an" : "a");
const said = (part: StoryPart, text: string, from: string): ModelPart => ({ part, text, from });
const ask = (part: StoryPart, text: string): ModelPart => ({ part, text, from: null });
const INTRO = { scene: "Who you are", action: "Your proof", result: "Why you are here" };
const PROOF = { scene: "What you know", action: "Your proof", result: "How to finish" };
const answer = (parts: ModelPart[], labels = PART_LABELS): ModelAnswer => ({
  parts,
  labels,
  whole: parts.every((p) => p.from !== null),
});

/** How a line that names its means starts: "I worked on it by ...". */
const ONE_STEP = "I worked on it";

/** "I was a Staff Nurse at Example Hospital." */
function placeOf(e: Evidence): ModelPart[] {
  if (!e.title) return [];
  const where = e.company ? ` at ${e.company.replace(/\.$/, "")}` : "";
  return [
    said("scene", `I ${e.current ? "am" : "was"} ${anA(e.title)} ${e.title}${where}.`, e.role),
  ];
}

function storyOf(e: Evidence, asks: Asks = {}, also?: string): ModelAnswer {
  const { before, did, change } = e.told;
  const parts = [...placeOf(e)];
  parts.push(before ? said("scene", before, e.line) : ask("scene", asks.scene ?? ASK.scene));
  parts.push(did ? said("action", did, e.line) : ask("action", asks.action ?? ASK.action));
  // "By ..." is one step of several, and the interviewer wants the others.
  if (did?.startsWith(ONE_STEP))
    parts.push(ask("action", "Say what you did first, and what came next."));
  parts.push(change ? said("result", change, e.line) : ask("result", asks.result ?? ASK.result));
  if (also) parts.push(ask("result", also));
  return answer(parts);
}

/** The whole line in one breath, for a list of proofs. */
const inOneBreath = (e: Evidence): string => {
  const { did, change } = e.told;
  if (did?.startsWith(ONE_STEP) && change)
    return `${change.replace(/\.$/, "")} ${did.slice(ONE_STEP.length + 1)}`;
  return [did, change].filter(Boolean).join(" ");
};

/** Several lines as they would be said, naming each employer once. */
const proofsOf = (lines: Evidence[]): ModelPart[] => {
  const firstAt = (e: Evidence) => lines.findIndex((x) => x.company === e.company);
  const list = [...lines].sort((a, b) => firstAt(a) - firstAt(b));
  return list.map((e, i) => {
    const text = inOneBreath(e);
    if (!e.company || !/^(?:I|We)\s/.test(text)) return said("action", text, e.line);
    const place =
      list[i - 1]?.company === e.company
        ? i > 1
          ? "And there"
          : "Also there"
        : `At ${e.company.replace(/\.$/, "")}`;
    return said("action", `${place}, ${text.replace(/^We\s/, "we ")}`, e.line);
  });
};

function introOf(facts: LetterFacts, best: Evidence[], end: string): ModelAnswer | null {
  if (!facts.opening || !best.length) return null;
  return answer(
    [said("scene", facts.opening.text, facts.opening.from), ...proofsOf(best), ask("result", end)],
    INTRO,
  );
}

/**
 * A model answer for each question of one interview, in the same order. A CV line is said
 * twice only when nothing else comes near it.
 */
export function modelAnswers(
  questions: readonly Pick<Question, "id" | "quote">[],
  { draft, job, now = new Date() }: AnswerSource,
): (ModelAnswer | null)[] {
  const facts = letterFacts(draft, job, now);
  const all = evidenceIn(draft, facts);
  const used = new Set<string>();
  const current = latestRole(draft, now)?.heading;

  const aboutQuote = (q: (typeof questions)[number]): Evidence | undefined => {
    if (q.quote?.from !== "cv") return undefined;
    const text = tidy(q.quote.text).replace(/…$/, "");
    return all.find((e) => e.line.startsWith(text));
  };
  // The lines an interviewer asks about are kept for those questions.
  for (const q of questions) {
    const own = aboutQuote(q);
    if (own) used.add(own.line);
  }

  const take = (rate: (e: Evidence) => number, count = 1): Evidence[] => {
    const rated = all
      .map((e) => ({ e, rate: rate(e) }))
      .filter((r) => r.rate > 0)
      .map((r) => ({ ...r, rate: r.rate - (used.has(r.e.line) ? SAID_BEFORE : 0) }))
      .sort((a, b) => b.rate - a.rate)
      .map((r) => r.e);
    const chosen = rated.slice(0, count);
    for (const e of chosen) used.add(e.line);
    return chosen;
  };
  const here = (e: Evidence) => (e.role === current ? 3 : 0);
  const strong = (e: Evidence) => e.strength + Math.min(e.fit, 12) * 0.5;
  /** How much of what the job line says this CV line shows. */
  const onSubject = (asked: string) => {
    const wanted = new Set(words(asked));
    return (e: Evidence) => {
      const shared = e.answers.filter((a) => asked.toLowerCase().includes(a.toLowerCase())).length;
      const own = words(e.line).filter((w) => wanted.has(w) && !EVERYDAY.has(w)).length;
      return shared || own ? shared * 6 + own * 2 + e.strength * 0.2 : 0;
    };
  };

  return questions.map((q) => {
    if (NEAREST[q.id]) {
      const [e] = take(onSubject(q.quote?.text ?? ""));
      const near =
        facts.near && q.quote && q.quote.text.includes(facts.near.asked) ? facts.near : null;
      if (near && !e) {
        const [withTool] = take((x) =>
          x.line.toLowerCase().includes(near.have.toLowerCase()) ? 1 : 0,
        );
        return answer(
          [
            said(
              "scene",
              `I know ${near.have}, which does the same kind of work as ${near.asked}.`,
              near.have,
            ),
            ...(withTool
              ? proofsOf([withTool])
              : [ask("action", `Say one thing you built or ran in ${near.have}.`)]),
            ask("result", NEAREST[q.id] ?? ""),
          ],
          PROOF,
        );
      }
      if (!e) return null;
      return answer(
        [
          said("action", `The closest thing I have done: ${lowerI(inOneBreath(e))}`, e.line),
          ask("result", NEAREST[q.id] ?? ""),
        ],
        PROOF,
      );
    }
    const plan = PLANS[q.id];
    if (!plan) return null;
    if (plan.kind === "intro") {
      // The introduction may name what comes up again later. The best lines belong in it.
      const best = [...all].sort((a, b) => strong(b) + here(b) - strong(a) - here(a)).slice(0, 2);
      return introOf(facts, best, plan.end);
    }
    if (plan.kind === "proofs") {
      const like = plan.like;
      const proofs = take((e) => (!like || like.test(e.line) ? strong(e) : 0), plan.count);
      if (!proofs.length) return null;
      return answer([...proofsOf(proofs), ...(plan.end ? [ask("result", plan.end)] : [])], PROOF);
    }
    const quoted = aboutQuote(q);
    if (q.quote?.from === "cv" && !quoted) return null;
    const like = plan.like;
    const [e] = quoted
      ? [quoted]
      : q.quote
        ? take(onSubject(q.quote.text))
        : take((x) => (!like || like.test(x.line) ? strong(x) + (x.told.change ? 3 : 0) : 0));
    if (!e) return null;
    if (plan.kind === "story") return storyOf(e, plan.asks, plan.also);
    return answer([
      ...placeOf(e),
      said("scene", inOneBreath(e), e.line),
      ask("action", plan.asks.action),
      ask("result", plan.asks.result),
    ]);
  });
}

const lowerI = (text: string) =>
  /^(?:I\b|[A-Z]{2})/.test(text) ? text : text.charAt(0).toLowerCase() + text.slice(1);
/** Shared by nearly every line, so they show nothing about the subject. */
const EVERYDAY = new Set(
  "and the for with from you your our will who all has have are that this into across new team teams work working years year experience strong good must using used manage managed knowledge such like more plus job role jobs customers every month day week own other them they their".split(
    " ",
  ),
);

/** The answer as plain text, with what is left to add in square brackets. */
export const modelAsText = (model: ModelAnswer): string =>
  model.parts.map((p) => (p.from === null ? `[${p.text}]` : p.text)).join(" ");
