/**
 * The browser's side of the AI features: one small client that calls the server
 * functions and turns error codes into plain messages.
 *
 * Two ways to reach the AI: this site's own server functions, whose key the browser never
 * sees, or, for a person who connected their own OpenRouter account, straight from their
 * browser to OpenRouter (own-client.ts). If anything goes wrong, the result is an error code, and
 * the fixed-rule feedback on the page carries on as before.
 */
import {
  aiCvRewrite,
  aiFitExplain,
  aiFreeUse,
  aiInterviewDebrief,
  aiInterviewFollowup,
  aiInterviewReview,
  aiStatus,
} from "./ai.functions";
import type { FreeUse } from "./free-use";
import { sharedAiUsed } from "./free-use-store";
import { ownAi, type OwnAi } from "./own-ai";
import {
  AI_ERROR_CODES,
  type AiErrorCode,
  type AiJob,
  type AiJobTypes,
  type AiResult,
  type Debrief,
  type DebriefInput,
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
  /** How much of today's shared free AI is used. Does not call any model. */
  freeUse(): Promise<FreeUse>;
  followup(input: FollowupInput): Promise<AiResult<Followup>>;
  review(input: ReviewInput): Promise<AiResult<Review>>;
  debrief(input: DebriefInput): Promise<AiResult<Debrief>>;
  rewrite(input: RewriteInput): Promise<AiResult<Rewrite>>;
  explainFit(input: FitExplainInput): Promise<AiResult<FitExplanation>>;
}

/** The wording is deliberate: it always says the fixed rules still work. */
export const AI_MESSAGES: Record<AiErrorCode, string> = {
  not_configured:
    "AI is not switched on for this site right now. The fixed-rule feedback still works.",
  busy: "The free AI is overloaded right now. The fixed-rule feedback still works.",
  daily_limit:
    "Today’s free AI answers for everyone on this site are used up. The fixed-rule feedback still works.",
  visitor_limit:
    "You have used this hour’s share of the site’s free AI. The fixed-rule feedback still works.",
  no_credit: "The free AI is overloaded right now. The fixed-rule feedback still works.",
  reconnect: "Your AI account is no longer connected. Connect it again to carry on.",
  no_private_model: "No private AI model is free right now. Try again later.",
  too_long: "This text is too long for the AI to look at. The fixed-rule feedback still works.",
  bad_output: "The AI gave an answer we could not use. Try again.",
  failed: "The AI could not answer just now. Try again in a moment.",
};

/** When the free answers for the day start again: midnight UTC, on the person's own clock. */
export function freeAgainAt(now = new Date()): string {
  const reset = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  return reset.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
}

/** With an own account, the message is about that account and the model chosen for it. */
export function messageFor(code: AiErrorCode, { key, model }: OwnAi = ownAi.get()): string {
  if (key && model) {
    if (code === "no_credit" || code === "daily_limit")
      return "Your OpenRouter account has no credit for this AI. Add credit, or choose Free.";
    if (code === "busy") return `${model.name} is busy right now. Try again, or choose another AI.`;
    if (code === "no_private_model")
      return `No private provider offers ${model.name} right now. Choose another AI.`;
    if (code === "failed")
      return `${model.name} could not answer just now. Try again, or choose another AI.`;
  }
  if (key && code === "daily_limit")
    return `Your account’s free AI answers for today are used up. They start again at ${freeAgainAt()}, or choose a paid AI.`;
  if (key && code === "no_credit")
    return "Your OpenRouter account owes credit, which also stops free answers. Add credit to carry on.";
  if (code === "daily_limit")
    return `Today’s free AI answers for everyone on this site are used up. They start again at ${freeAgainAt()}. The fixed-rule feedback still works.`;
  return AI_MESSAGES[code] ?? AI_MESSAGES.failed;
}

/** The problems that connecting an own account gets a person past. */
export const ownAccountHelps = (code: AiErrorCode) =>
  ["busy", "daily_limit", "visitor_limit", "no_credit", "no_private_model", "reconnect"].includes(
    code,
  );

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

/** The client that uses the site's own key. The status is asked for once per page load. */
export const serverAiClient: AiClient = {
  status() {
    statusOnce ??= aiStatus()
      .then((result) => result?.enabled === true)
      .catch(() => false);
    return statusOnce;
  },
  freeUse: () => aiFreeUse().catch((): FreeUse => ({ status: "unknown" })),
  followup: (data) => safely(() => aiInterviewFollowup({ data })),
  review: (data) => safely(() => aiInterviewReview({ data })),
  debrief: (data) => safely(() => aiInterviewDebrief({ data })),
  rewrite: (data) => safely(() => aiCvRewrite({ data })),
  explainFit: (data) => safely(() => aiFitExplain({ data })),
};

/** Uses the person's own account when one is connected, and the site's otherwise. */
function through<J extends AiJob>(
  job: J,
  input: AiJobTypes[J]["input"],
  site: () => Promise<AiResult<AiJobTypes[J]["output"]>>,
): Promise<AiResult<AiJobTypes[J]["output"]>> {
  const own = ownAi.get();
  if (!own.key) return site().finally(sharedAiUsed);
  return safely(async () => (await import("./own-client")).runOwn(job, input, own));
}

/** The real client, used on the site. */
export const siteAiClient: AiClient = {
  status: async () => ownAi.get().key !== null || serverAiClient.status(),
  freeUse: serverAiClient.freeUse,
  followup: (data) => through("interview_followup", data, () => serverAiClient.followup(data)),
  review: (data) => through("interview_review", data, () => serverAiClient.review(data)),
  debrief: (data) => through("interview_debrief", data, () => serverAiClient.debrief(data)),
  rewrite: (data) => through("cv_rewrite", data, () => serverAiClient.rewrite(data)),
  explainFit: (data) => through("fit_explain", data, () => serverAiClient.explainFit(data)),
};

const off = async () => ({ ok: false, code: "not_configured" }) as const;

/** A client with AI switched off. Used wherever no client is given, such as in tests. */
export const disabledAiClient: AiClient = {
  status: async () => false,
  freeUse: async () => ({ status: "off" }),
  followup: off,
  review: off,
  debrief: off,
  rewrite: off,
  explainFit: off,
};
