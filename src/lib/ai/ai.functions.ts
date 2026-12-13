/**
 * The AI server functions: the only way the browser can reach the AI.
 *
 * Each export is a TanStack Start server function. In the browser bundle the build swaps
 * each handler for a small network call to this site; the handler itself, the key and the
 * prompts stay on the server. Every job's input is checked again on the server
 * (in runJob), because anything can be sent to a server function.
 */
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader, getRequestIP } from "@tanstack/react-start/server";

import { readAiEnv } from "./env.server";
import { ipLimiter } from "./limits.server";
import { runJob } from "./openrouter.server";
import type {
  AiJob,
  AiJobTypes,
  AiResult,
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

function run<J extends AiJob>(job: J, data: unknown): Promise<AiResult<AiJobTypes[J]["output"]>> {
  return runJob(job, data, {
    env: readAiEnv(),
    fetch: (input, init) => fetch(input, init),
    limiter: ipLimiter,
    visitor: visitorKey(),
  });
}

/** Whether AI is switched on for this site. Never calls OpenRouter. */
export const aiStatus = createServerFn({ method: "GET" }).handler(() => aiStatusFor(readAiEnv()));

export function aiStatusFor(env: { apiKey: string | undefined }): { enabled: boolean } {
  return { enabled: Boolean(env.apiKey) };
}

export const aiInterviewFollowup = createServerFn({ method: "POST" })
  .validator((data: FollowupInput) => data)
  .handler(({ data }) => run("interview_followup", data));

export const aiInterviewReview = createServerFn({ method: "POST" })
  .validator((data: ReviewInput) => data)
  .handler(({ data }) => run("interview_review", data));

export const aiCvRewrite = createServerFn({ method: "POST" })
  .validator((data: RewriteInput) => data)
  .handler(({ data }) => run("cv_rewrite", data));

export const aiFitExplain = createServerFn({ method: "POST" })
  .validator((data: FitExplainInput) => data)
  .handler(({ data }) => run("fit_explain", data));
