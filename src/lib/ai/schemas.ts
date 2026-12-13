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
  interview_review: z.object({
    round: text(L.round),
    role: text(L.role),
    question: required(L.question),
    answer: required(L.answer),
    followup: text(L.question).optional(),
    followupAnswer: text(L.answer).optional(),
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

/** Keeps the first `max` items rather than failing when a model gives one too many. */
const upTo = <T extends z.ZodType>(item: T, max: number) =>
  z.array(item).transform((items) => items.slice(0, max));

export const OUTPUT_SCHEMAS = {
  interview_followup: z.object({ followup: sentence(30) }),
  interview_review: z.object({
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
 * Pulls the JSON object out of a model's reply. Some models wrap it in a code fence or
 * add a line before it, even when asked not to. Returns `undefined` when there is none.
 */
export function parseModelJson(content: string): unknown {
  const unfenced = content.replace(/```(?:json)?/gi, "");
  const start = unfenced.indexOf("{");
  const end = unfenced.lastIndexOf("}");
  if (start === -1 || end <= start) return undefined;
  try {
    return JSON.parse(unfenced.slice(start, end + 1));
  } catch {
    return undefined;
  }
}
