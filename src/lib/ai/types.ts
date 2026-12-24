/**
 * What the browser and the server agree on for the optional AI features: the jobs, what
 * goes in, what comes out, and the error codes. Nothing in this file talks to a model.
 */

/** The only error codes the browser ever sees. Provider messages never reach it. */
export const AI_ERROR_CODES = [
  "not_configured",
  "busy",
  /** The account's free answers for today are used up. */
  "daily_limit",
  /** This visitor has used their share of the site's free answers for the hour. */
  "visitor_limit",
  /** The account has no credit left. */
  "no_credit",
  /** The person's own account no longer accepts this connection. */
  "reconnect",
  "no_private_model",
  "bad_output",
  "too_long",
  "failed",
] as const;

export type AiErrorCode = (typeof AI_ERROR_CODES)[number];

export type AiJob = "interview_followup" | "interview_review" | "cv_rewrite" | "fit_explain";

export type AiResult<T> =
  | {
      ok: true;
      data: T;
      /** True when the number guard removed a number the model made up. */
      adjusted: boolean;
    }
  | {
      ok: false;
      code: AiErrorCode;
      /**
       * For `bad_output`: why the answer could not be used, such as `cut_off` or
       * `wrong_shape: summary: At most 90 words`. For fixing the site; it never holds text
       * from the person or the model.
       */
      why?: string;
    };

/** Size caps, in characters. Longer text is refused with `too_long`, never cut silently. */
export const AI_LIMITS = {
  role: 160,
  round: 40,
  question: 600,
  answer: 4_000,
  line: 600,
  cv: 20_000,
  job: 12_000,
  requirement: 600,
  requirements: 40,
  verdict: 60,
} as const;

// ---------------------------------------------------------------------------
// Inputs
// ---------------------------------------------------------------------------

export interface FollowupInput {
  round: string;
  role: string;
  question: string;
  answer: string;
}

export interface ReviewInput {
  round: string;
  role: string;
  question: string;
  answer: string;
  /** The AI follow-up question, when one was asked. */
  followup?: string | undefined;
  followupAnswer?: string | undefined;
}

export interface RewriteInput {
  line: string;
  /** The role title and company line the CV line sits under, when known. */
  role?: string | undefined;
}

export type FitRequirementStatus = "met" | "missing" | "unknown" | "have" | "na";

export interface FitExplainInput {
  cv: string;
  job: string;
  /** The verdict from the fixed rules, such as "Apply after one fix". */
  verdict: string;
  requirements: { text: string; kind: "must" | "nice"; status: FitRequirementStatus }[];
}

// ---------------------------------------------------------------------------
// Outputs
// ---------------------------------------------------------------------------

export interface Followup {
  followup: string;
}

export interface Review {
  star: { situation: boolean; task: boolean; action: boolean; result: boolean };
  strongest: string;
  improve: string;
  stronger_answer: string;
}

export interface Rewrite {
  versions: [string, string];
}

export interface FitGap {
  requirement: string;
  why: string;
  how_to_show: string;
}

export interface FitExplanation {
  summary: string;
  gaps: FitGap[];
  tailored_bullets: string[];
}

export interface AiJobTypes {
  interview_followup: { input: FollowupInput; output: Followup };
  interview_review: { input: ReviewInput; output: Review };
  cv_rewrite: { input: RewriteInput; output: Rewrite };
  fit_explain: { input: FitExplainInput; output: FitExplanation };
}
