/**
 * The one place that talks to OpenRouter. Server only.
 *
 * For each job it: refuses text that is too long, checks the visitor's limit, sends the
 * prompt to free models with `data_collection: deny`, checks the answer's shape (asking
 * once more if it is wrong), and runs the number guard over every field.
 *
 * What it never does: send the key or a provider's error text to the browser, loosen the
 * privacy setting on its own, or log a person's CV or answers. Logs hold only the job,
 * the model, the outcome and the time taken.
 */
import { collectNumbers, createGuard } from "./guard";
import { PROMPTS, type ChatMessage } from "./prompts";
import { INPUT_SCHEMAS, OUTPUT_SCHEMAS, modelJsonObjects } from "./schemas";
import type { AiServerEnv } from "./env.server";
import type { RateLimiter } from "./limits.server";
import type { AiErrorCode, AiJob, AiJobTypes, AiResult } from "./types";

/**
 * Free models, best first. OpenRouter tries the next one when a model is down, busy or
 * has no private endpoint. Change this list when the free models change.
 */
export const FREE_MODELS = [
  "nvidia/nemotron-3-ultra-550b-a55b:free",
  "google/gemma-4-31b-it:free",
  "meta/muse-ember-1.1:free",
] as const;

export const TIMEOUT_MS = 25_000;
const SITE_URL = "https://clarity-open-tools.lovable.app";
const SITE_NAME = "Clarity Open Tools";
/** How much of an error body is read, only to tell "no private model" from other errors. */
const ERROR_BODY_CHARS = 2_000;

export interface JobDeps {
  env: AiServerEnv;
  fetch: typeof fetch;
  limiter: RateLimiter;
  /** Who is asking, for the limit. On Cloudflare this is the visitor's IP address. */
  visitor: string;
  now?: () => number;
  timeoutMs?: number;
  log?: (entry: LogEntry) => void;
}

export interface LogEntry {
  job: AiJob;
  model: string | null;
  status: "ok" | AiErrorCode;
  /** The upstream HTTP status, when there was one. */
  http?: number;
  ms: number;
  attempts: number;
  adjusted?: boolean;
  /** Why an answer could not be used; see `AiResult`. */
  why?: string;
}

type CallResult =
  /** `cutOff`: the model stopped because it ran out of room, so the content may be partial. */
  | { ok: true; content: string; model: string | null; cutOff: boolean }
  | { ok: false; code: AiErrorCode; http?: number; why?: string };

/** Words OpenRouter uses when no endpoint is left after the privacy filter. */
const NO_ENDPOINT = /no endpoints? (found|available)|data policy|data_collection|privacy/i;

/** Maps an OpenRouter HTTP status (and, for 404, its message) to a code for the page. */
export function codeForStatus(status: number, message = ""): AiErrorCode {
  if (status === 401) return "not_configured"; // no key, or a key that was revoked
  if (status === 402) return "busy"; // out of credit: for free models, a daily limit
  if (status === 404) return NO_ENDPOINT.test(message) ? "no_private_model" : "failed";
  if (status === 408 || status === 429) return "busy";
  if (status === 502 || status === 503 || status === 504 || status === 529) return "busy";
  return "failed";
}

function errorMessage(body: unknown): string {
  if (body && typeof body === "object" && "error" in body) {
    const error = (body as { error: unknown }).error;
    if (error && typeof error === "object" && "message" in error) {
      const message = (error as { message: unknown }).message;
      if (typeof message === "string") return message;
    }
  }
  return "";
}

function errorStatus(body: unknown): number | undefined {
  if (body && typeof body === "object" && "error" in body) {
    const error = (body as { error: unknown }).error;
    if (error && typeof error === "object" && "code" in error) {
      const code = Number((error as { code: unknown }).code);
      if (Number.isInteger(code) && code >= 400) return code;
    }
  }
  return undefined;
}

function finishReason(body: unknown): unknown {
  return (body as { choices?: { finish_reason?: unknown }[] })?.choices?.[0]?.finish_reason;
}

function messageContent(body: unknown): string | undefined {
  const choice = (body as { choices?: { message?: { content?: unknown } }[] })?.choices?.[0];
  const content = choice?.message?.content;
  if (typeof content === "string") return content;
  // Some providers send the content as a list of parts.
  if (Array.isArray(content)) {
    return content.map((part) => (part && typeof part.text === "string" ? part.text : "")).join("");
  }
  return undefined;
}

export async function callOpenRouter(
  messages: ChatMessage[],
  env: AiServerEnv,
  fetchImpl: typeof fetch,
  timeoutMs = TIMEOUT_MS,
): Promise<CallResult> {
  if (!env.apiKey) return { ok: false, code: "not_configured" };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(`${env.baseUrl}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${env.apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": SITE_URL,
        "X-Title": SITE_NAME,
      },
      body: JSON.stringify({
        models: FREE_MODELS,
        messages,
        // Only providers that do not store or train on the text. Never loosened on our own.
        provider: { data_collection: env.dataCollection },
        response_format: { type: "json_object" },
        temperature: 0.4,
        // Some free models think before they answer, and the thinking counts towards
        // max_tokens: with too little room the answer is cut off or never starts.
        max_tokens: 4_000,
        reasoning: { effort: "low", exclude: true },
      }),
    });

    if (!response.ok) {
      const raw = (await response.text().catch(() => "")).slice(0, ERROR_BODY_CHARS);
      let message = raw;
      try {
        message = errorMessage(JSON.parse(raw)) || raw;
      } catch {
        // Not JSON: look at the raw text.
      }
      return { ok: false, code: codeForStatus(response.status, message), http: response.status };
    }

    let body: unknown;
    try {
      body = await response.json();
    } catch {
      return { ok: false, code: "bad_output", http: response.status, why: "unreadable" };
    }
    // OpenRouter can answer 200 with an error inside, when a provider fails mid-way.
    const inner = errorStatus(body);
    if (inner) return { ok: false, code: codeForStatus(inner, errorMessage(body)), http: inner };

    const cutOff = finishReason(body) === "length";
    const content = messageContent(body);
    if (!content) {
      const why = cutOff ? "cut_off" : "no_content";
      return { ok: false, code: "bad_output", http: response.status, why };
    }
    const model = (body as { model?: unknown }).model;
    return { ok: true, content, model: typeof model === "string" ? model : null, cutOff };
  } catch {
    // A timeout means the free models are slow or overloaded; anything else is a failure.
    return controller.signal.aborted ? { ok: false, code: "busy" } : { ok: false, code: "failed" };
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// The number guard, field by field
// ---------------------------------------------------------------------------

type Guarded<J extends AiJob> = { data: AiJobTypes[J]["output"]; removed: number };

/**
 * Runs the number guard over every text field of an answer. Feedback fields are checked
 * for digits only (so "add one or two figures" stays); fields that speak for the person
 * (the stronger answer, CV versions, tailored bullets) are also checked for number words.
 */
export const GUARDS: {
  [J in AiJob]: (output: AiJobTypes[J]["output"], input: AiJobTypes[J]["input"]) => Guarded<J>;
} = {
  interview_followup(output, input) {
    const g = createGuard(collectNumbers(input.question, input.answer));
    const data = { followup: g.text(output.followup, { words: false }) };
    return { data, removed: g.removed };
  },
  interview_review(output, input) {
    const g = createGuard(
      collectNumbers(input.question, input.answer, input.followup, input.followupAnswer),
    );
    const data = {
      star: output.star,
      strongest: g.text(output.strongest, { words: false }),
      improve: g.text(output.improve, { words: false }),
      stronger_answer: g.text(output.stronger_answer),
    };
    return { data, removed: g.removed };
  },
  cv_rewrite(output, input) {
    const g = createGuard(collectNumbers(input.line, input.role));
    const data = {
      versions: [g.text(output.versions[0]), g.text(output.versions[1])] as [string, string],
    };
    return { data, removed: g.removed };
  },
  fit_explain(output, input) {
    const everything = collectNumbers(
      input.cv,
      input.job,
      ...input.requirements.map((r) => r.text),
    );
    // Bullets go on the person's CV, so they may use the CV's numbers only, not the job's.
    const cvOnly = collectNumbers(input.cv);
    const g = createGuard(everything);
    const data = {
      summary: g.text(output.summary, { words: false }),
      gaps: output.gaps.map((gap) => ({
        requirement: g.text(gap.requirement, { words: false }),
        why: g.text(gap.why, { words: false }),
        how_to_show: g.text(gap.how_to_show, { words: false }),
      })),
      tailored_bullets: output.tailored_bullets.map((bullet) => g.text(bullet, { only: cvOnly })),
    };
    return { data, removed: g.removed };
  },
};

// ---------------------------------------------------------------------------
// Running a job
// ---------------------------------------------------------------------------

const MAX_ATTEMPTS = 2;

export async function runJob<J extends AiJob>(
  job: J,
  rawInput: unknown,
  deps: JobDeps,
): Promise<AiResult<AiJobTypes[J]["output"]>> {
  const now = deps.now ?? Date.now;
  const started = now();
  let model: string | null = null;
  let attempts = 0;
  const finish = <T extends AiResult<AiJobTypes[J]["output"]>>(
    result: T,
    extra: { http?: number } = {},
  ): T => {
    const entry: LogEntry = {
      job,
      model,
      status: result.ok ? "ok" : result.code,
      ms: now() - started,
      attempts,
      ...extra,
      ...(result.ok ? { adjusted: result.adjusted } : result.why ? { why: result.why } : {}),
    };
    (deps.log ?? defaultLog)(entry);
    return result;
  };

  if (!deps.env.apiKey) return finish({ ok: false, code: "not_configured" });

  const parsed = INPUT_SCHEMAS[job].safeParse(rawInput);
  if (!parsed.success) {
    const tooLong = parsed.error.issues.some((issue) => issue.code === "too_big");
    return finish({ ok: false, code: tooLong ? "too_long" : "failed" });
  }
  const input = parsed.data as AiJobTypes[J]["input"];

  if (!deps.limiter.take(deps.visitor)) return finish({ ok: false, code: "busy" });

  const messages = PROMPTS[job](input);
  const schema = OUTPUT_SCHEMAS[job];
  let why: string | undefined;
  while (attempts < MAX_ATTEMPTS) {
    attempts += 1;
    const call = await callOpenRouter(messages, deps.env, deps.fetch, deps.timeoutMs);
    if (!call.ok) {
      // Only a malformed answer is worth asking again for; busy or refused will not change.
      if (call.code === "bad_output") {
        why = call.why;
        if (attempts < MAX_ATTEMPTS) continue;
      }
      const failure = {
        ok: false as const,
        code: call.code,
        ...(call.why ? { why: call.why } : {}),
      };
      return finish(failure, call.http ? { http: call.http } : {});
    }
    model = call.model;
    // The last object in the reply that has the right shape: a draft or a note can come first or after.
    const results = modelJsonObjects(call.content).map((value) => schema.safeParse(value));
    const checked = results.filter((result) => result.success).at(-1);
    if (!checked?.success) {
      const last = results.at(-1);
      why = call.cutOff ? "cut_off" : last ? `wrong_shape: ${firstIssue(last.error)}` : "no_json";
      continue;
    }
    const guarded = GUARDS[job](checked.data as AiJobTypes[J]["output"], input);
    return finish({ ok: true, data: guarded.data, adjusted: guarded.removed > 0 });
  }
  return finish({ ok: false, code: "bad_output", ...(why ? { why } : {}) });
}

/** Where an answer went wrong, by field name and rule only: no values from the answer. */
function firstIssue(error: { issues: { path: PropertyKey[]; message: string }[] } | undefined) {
  const issue = error?.issues[0];
  if (!issue) return "unknown";
  return `${issue.path.map(String).join(".") || "(top)"}: ${issue.message}`;
}

/** One line per call, with no text from the person in it. */
function defaultLog(entry: LogEntry) {
  console.info(`[ai] ${JSON.stringify(entry)}`);
}
