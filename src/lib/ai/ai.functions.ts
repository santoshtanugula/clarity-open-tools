/**
 * The AI server functions: how the browser reaches the AI with the site's own key.
 *
 * Each export is a TanStack Start server function. In the browser bundle the build swaps
 * each handler for a small network call to this site; the handler itself and the key stay
 * on the server. Every job's input is checked again on the server
 * (in runJob), because anything can be sent to a server function.
 */
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader, getRequestIP } from "@tanstack/react-start/server";

import { readAiEnv } from "./env.server";
import { createFreeUseReader, readFreeUse } from "./free-use";
import { ipLimiter } from "./limits.server";
import { runJob } from "./openrouter";
import type {
  AiJob,
  AiJobTypes,
  AiResult,
  DebriefInput,
  FitExplainInput,
  FollowupInput,
  ReviewInput,
  RewriteInput,
} from "./types";

/** Who is asking. Cloudflare sets cf-connecting-ip itself, so a visitor cannot fake it. */
function visitorKey(): string {
  const cloudflare = getRequestHeader("cf-connecting-ip");
  if (cloudflare) return cloudflare;
  try {
    return getRequestIP() ?? "unknown";
  } catch {
    return "unknown";
  }
}

/** Today's count for the site's key, kept for a few seconds per worker. */
const freeUse = createFreeUseReader(() =>
  readFreeUse(readAiEnv(), (input, init) => fetch(input, init)),
);

async function run<J extends AiJob>(
  job: J,
  data: unknown,
): Promise<AiResult<AiJobTypes[J]["output"]>> {
  const result = await runJob(job, data, {
    env: readAiEnv(),
    fetch: (input, init) => fetch(input, init),
    allow: () => ipLimiter.take(visitorKey()),
  });
  freeUse.forget();
  return result;
}

/** Whether AI is switched on for this site. Never calls OpenRouter. */
export const aiStatus = createServerFn({ method: "GET" }).handler(() => aiStatusFor(readAiEnv()));

export function aiStatusFor(env: { apiKey: string | undefined }): { enabled: boolean } {
  return { enabled: Boolean(env.apiKey) };
}

/** How much of today's shared free AI is used, as OpenRouter counts it. Asks no model. */
export const aiFreeUse = createServerFn({ method: "GET" }).handler(() => freeUse.get());

export const aiInterviewFollowup = createServerFn({ method: "POST" })
  .validator((data: FollowupInput) => data)
  .handler(({ data }) => run("interview_followup", data));

export const aiInterviewReview = createServerFn({ method: "POST" })
  .validator((data: ReviewInput) => data)
  .handler(({ data }) => run("interview_review", data));

export const aiInterviewDebrief = createServerFn({ method: "POST" })
  .validator((data: DebriefInput) => data)
  .handler(({ data }) => run("interview_debrief", data));

export const aiCvRewrite = createServerFn({ method: "POST" })
  .validator((data: RewriteInput) => data)
  .handler(({ data }) => run("cv_rewrite", data));

export const aiFitExplain = createServerFn({ method: "POST" })
  .validator((data: FitExplainInput) => data)
  .handler(({ data }) => run("fit_explain", data));
