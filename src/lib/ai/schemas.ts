/**
 * Checks for what goes into and comes out of each AI job. The input checks run on the
 * server, because anything can be sent to a server function. The output checks make sure
 * a model's answer has exactly the shape the page expects before anyone sees it.
 */
import { z } from "zod";

import { AI_LIMITS as L, type AiJob } from "./types";

const text = (max: number) => z.string().trim().max(max);
const required = (max: number) => text(max).min(1);

export const INPUT_SCHEMAS = {
  interview_followup: z.object({
    round: text(L.round),
    role: text(L.role),
    question: required(L.question),
    answer: required(L.answer),
  }),
  interview_turn: z.object({
    round: text(L.round),
    role: text(L.role),
    manner: required(L.round),
    question: required(L.question),
    about: text(L.requirement).optional(),
    said: z
      .array(z.object({ who: z.enum(["you", "candidate"]), text: required(L.turnLine) }))
      .min(1)
      .max(L.turnLines),
    earlier: z
      .array(z.object({ question: required(L.question), answer: text(L.turnEarlier) }))
      .max(L.debriefAnswers),
    followupsLeft: z.number().int().min(0).max(5),
    task: z.enum(["interview", "their_question"]),
    picks: z.array(z.object({ id: required(L.round), text: required(L.role) })).max(30),
  }),
  interview_review: z.object({
    round: text(L.round),
    role: text(L.role),
    question: required(L.question),
    answer: required(L.answer),
    followup: text(L.question).optional(),
    followupAnswer: text(L.answer).optional(),
    looksFor: text(L.looksFor).optional(),
    tests: text(L.looksFor).optional(),
  }),
  interview_debrief: z.object({
    round: text(L.round),
    role: text(L.role),
    areas: z
      .array(
        z.object({ id: required(L.round), label: required(L.round), checks: text(L.looksFor) }),
      )
      .min(1)
      .max(L.debriefAnswers),
    answers: z
      .array(
        z.object({
          question: required(L.question),
          answer: text(L.debriefAnswer),
          area: required(L.round),
          rating: z.number().int().min(0).max(4),
        }),
      )
      .min(1)
      .max(L.debriefAnswers),
  }),
  cv_rewrite: z.object({
    line: required(L.line),
    role: text(L.role).optional(),
  }),
  fit_explain: z.object({
    cv: required(L.cv),
    job: required(L.job),
    verdict: text(L.verdict),
    requirements: z
      .array(
        z.object({
          text: required(L.requirement),
          kind: z.enum(["must", "nice"]),
          status: z.enum(["met", "missing", "unknown", "have", "na"]),
        }),
      )
      .max(L.requirements),
  }),
} satisfies Record<AiJob, z.ZodType>;

/** A short sentence or phrase from a model: not empty, and not a wall of text. */
const sentence = (maxWords: number) =>
  z
    .string()
    .trim()
    .min(1)
    .refine((value) => countWords(value) <= maxWords, `At most ${maxWords} words`);

export function countWords(value: string): number {
  return value.split(/\s+/).filter(Boolean).length;
}

/**
 * A list from a model: keeps the items that have the right shape, up to `max`, rather
 * than failing the whole answer for one bad or extra item. A missing list is empty.
 */
const upTo = <T extends z.ZodType>(item: T, max: number) =>
  z
    .preprocess((value) => value ?? [], z.array(z.unknown()))
    .transform((items) =>
      items
        .flatMap((value) => {
          const checked = item.safeParse(value);
          return checked.success ? [checked.data as z.output<T>] : [];
        })
        .slice(0, max),
    );

export const OUTPUT_SCHEMAS = {
  interview_followup: z.object({ followup: sentence(30) }),
  interview_turn: z.object({
    move: z.enum(["ask", "next", "repeat"]),
    say: sentence(45),
    pick: z
      .string()
      .max(L.round)
      .nullish()
      .transform((id) => id ?? ""),
  }),
  interview_review: z.object({
    // Some models write "3" or 3.0. Anything else is no rating, and the rest is still useful.
    rating: z
      .preprocess(
        (value) => (typeof value === "string" ? Number.parseInt(value, 10) : value),
        z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
      )
      .nullable()
      .catch(null),
    star: z.object({
      situation: z.boolean(),
      task: z.boolean(),
      action: z.boolean(),
      result: z.boolean(),
    }),
    strongest: sentence(60),
    improve: sentence(60),
    stronger_answer: sentence(400),
  }),
  interview_debrief: z.object({
    summary: sentence(80),
    areas: upTo(z.object({ id: sentence(3), why: sentence(45) }), L.debriefAnswers),
    priorities: upTo(sentence(40), 3),
  }),
  cv_rewrite: z.object({
    versions: z.tuple([sentence(60), sentence(60)]),
  }),
  fit_explain: z.object({
    summary: sentence(90),
    gaps: upTo(
      z.object({
        requirement: sentence(40),
        why: sentence(60),
        how_to_show: sentence(60),
      }),
      4,
    ),
    tailored_bullets: upTo(sentence(60), 3),
  }),
} satisfies Record<AiJob, z.ZodType>;

/**
 * Pulls the JSON object out of a model's reply. Some models wrap it in a code fence, add a
 * line before or after it, show their thinking first, or give a draft before the answer,
 * even when asked not to. Takes the last complete object. Returns `undefined` when there
 * is none.
 */
export function parseModelJson(content: string): unknown {
  return modelJsonObjects(content).at(-1);
}

/** Every complete JSON object in a model's reply, in order. */
export function modelJsonObjects(content: string): unknown[] {
  const text = content.replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/```(?:json)?/gi, "");
  const found: unknown[] = [];
  let from = text.indexOf("{");
  while (from !== -1) {
    const end = objectEnd(text, from);
    const parsed = end === -1 ? undefined : tryParse(text.slice(from, end + 1));
    if (parsed !== undefined) {
      found.push(parsed);
      from = text.indexOf("{", end + 1);
    } else {
      from = text.indexOf("{", from + 1);
    }
  }
  return found;
}

/** Where the object that starts at `start` ends, skipping braces inside strings; -1 if it never does. */
function objectEnd(text: string, start: number): number {
  let depth = 0;
  let inString = false;
  for (let i = start; i < text.length; i += 1) {
    const char = text[i];
    if (inString) {
      if (char === "\\") i += 1;
      else if (char === '"') inString = false;
    } else if (char === '"') inString = true;
    else if (char === "{") depth += 1;
    else if (char === "}" && --depth === 0) return i;
  }
  return -1;
}

function tryParse(json: string): unknown {
  try {
    const value: unknown = JSON.parse(json);
    return value && typeof value === "object" && !Array.isArray(value) ? value : undefined;
  } catch {
    return undefined;
  }
}
