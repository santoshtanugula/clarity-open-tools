/**
 * The browser's side of the AI features: one small client that calls the server
 * functions and turns error codes into plain messages.
 *
 * The browser never talks to OpenRouter and never sees the key: every call goes to this
 * site's own server functions. If anything goes wrong, the result is an error code, and
 * the fixed-rule feedback on the page carries on as before.
 */
import {
  aiCvRewrite,
  aiFitExplain,
  aiInterviewFollowup,
  aiInterviewReview,
  aiStatus,
} from "./ai.functions";
import {
  AI_ERROR_CODES,
  type AiErrorCode,
  type AiResult,
  type FitExplainInput,
  type FitExplanation,
  type Followup,
  type FollowupInput,
  type Review,
  type ReviewInput,
  type Rewrite,
  type RewriteInput,
} from "./types";

export interface AiClient {
  /** Whether AI is switched on for this site. Does not call any model. */
  status(): Promise<boolean>;
  followup(input: FollowupInput): Promise<AiResult<Followup>>;
  review(input: ReviewInput): Promise<AiResult<Review>>;
  rewrite(input: RewriteInput): Promise<AiResult<Rewrite>>;
  explainFit(input: FitExplainInput): Promise<AiResult<FitExplanation>>;
}

/** The wording is deliberate: it always says the fixed rules still work. */
export const AI_MESSAGES: Record<AiErrorCode, string> = {
  not_configured:
    "AI is not switched on for this site right now. The fixed-rule feedback still works.",
  busy: "The free AI is busy right now. The fixed-rule feedback above still works. Try again in a few minutes.",
  no_private_model: "No private AI model is free right now. Try again later.",
  too_long: "This text is too long for the AI to look at. The fixed-rule feedback still works.",
  bad_output: "The AI gave an answer we could not use. Try again.",
  failed: "The AI could not answer just now. Try again in a moment.",
};

export const messageFor = (code: AiErrorCode) => AI_MESSAGES[code] ?? AI_MESSAGES.failed;

function isResult(value: unknown): value is AiResult<unknown> {
  if (!value || typeof value !== "object" || !("ok" in value)) return false;
  const result = value as { ok: unknown; code?: unknown; data?: unknown };
  if (result.ok === true) return result.data !== undefined;
  return result.ok === false && AI_ERROR_CODES.includes(result.code as AiErrorCode);
}

/** Never throws: a network error or an odd reply becomes a plain "failed". */
async function safely<T>(call: () => Promise<unknown>): Promise<AiResult<T>> {
  try {
    const result = await call();
    return isResult(result) ? (result as AiResult<T>) : { ok: false, code: "failed" };
  } catch {
    return { ok: false, code: "failed" };
  }
}

let statusOnce: Promise<boolean> | undefined;

/** The real client, used on the site. The status is asked for once per page load. */
export const serverAiClient: AiClient = {
  status() {
    statusOnce ??= aiStatus()
      .then((result) => result?.enabled === true)
      .catch(() => false);
    return statusOnce;
  },
  followup: (data) => safely(() => aiInterviewFollowup({ data })),
  review: (data) => safely(() => aiInterviewReview({ data })),
  rewrite: (data) => safely(() => aiCvRewrite({ data })),
  explainFit: (data) => safely(() => aiFitExplain({ data })),
};

const off = async () => ({ ok: false, code: "not_configured" }) as const;

/** A client with AI switched off. Used wherever no client is given, such as in tests. */
export const disabledAiClient: AiClient = {
  status: async () => false,
  followup: off,
  review: off,
  rewrite: off,
  explainFit: off,
};
