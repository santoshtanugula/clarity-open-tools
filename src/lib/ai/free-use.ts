/**
 * How much of today's shared free AI is used.
 *
 * OpenRouter counts every free request an account makes in a day, and says so when asked
 * about a key. That count is the only one shown: this site keeps no tally of its own, and
 * when OpenRouter does not say, the page says it does not know instead of guessing.
 *
 * What is counted is a try, not an answer: a try that failed can count too.
 */
import type { AiEnv } from "./openrouter";

export interface FreeCount {
  used: number;
  left: number;
  limit: number;
}

export type FreeUse =
  /** AI is not switched on for this site. */
  | { status: "off" }
  /** AI is on, but OpenRouter did not give a count. */
  | { status: "unknown" }
  | ({ status: "known" } & FreeCount);

const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

/** Finds today's count in OpenRouter's answer about a key. Null when it is not there. */
export function freeCountFrom(body: unknown): FreeCount | null {
  const daily = (
    body as {
      data?: { free_model_daily_requests?: { remaining?: unknown; limit?: unknown } | null } | null;
    } | null
  )?.data?.free_model_daily_requests;
  const limit = daily?.limit;
  // It can be below zero for an account that went over.
  const remaining = typeof daily?.remaining === "number" ? Math.max(0, daily.remaining) : undefined;
  if (!isCount(limit) || limit === 0 || !isCount(remaining)) return null;
  const left = Math.min(remaining, limit);
  return { used: limit - left, left, limit };
}

const TIMEOUT_MS = 4_000;

/** Asks OpenRouter how the site's own key is doing. Never throws, and never hands back the key. */
export async function readFreeUse(
  env: AiEnv,
  fetchImpl: typeof fetch,
  timeoutMs = TIMEOUT_MS,
): Promise<FreeUse> {
  if (!env.apiKey) return { status: "off" };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(`${env.baseUrl}/key`, {
      headers: { Authorization: `Bearer ${env.apiKey}` },
      signal: controller.signal,
    });
    const count = response.ok ? freeCountFrom(await response.json()) : null;
    return count ? { status: "known", ...count } : { status: "unknown" };
  } catch {
    return { status: "unknown" };
  } finally {
    clearTimeout(timer);
  }
}

/** Long enough that a crowd costs few requests, short enough to look live. */
export const KEEP_MS = 15_000;

/**
 * Keeps the last count for a few seconds, so a crowd of visitors is one question to
 * OpenRouter and not hundreds. Only finished answers are kept: a worker may not share one
 * visitor's unfinished request with another.
 */
export function createFreeUseReader(read: () => Promise<FreeUse>, now: () => number = Date.now) {
  let kept: { at: number; use: FreeUse } | null = null;
  return {
    async get(): Promise<FreeUse> {
      if (kept && now() - kept.at < KEEP_MS) return kept.use;
      const use = await read();
      kept = { at: now(), use };
      return use;
    },
    /** After an AI call the count has moved on. */
    forget() {
      kept = null;
    },
  };
}

/** One interview can use up to ten tries, so fewer than that is always "nearly gone". */
const ONE_INTERVIEW = 10;

export type FreeLevel = "plenty" | "low" | "gone";

export function freeLevel({ left, limit }: FreeCount): FreeLevel {
  if (left === 0) return "gone";
  return left < ONE_INTERVIEW || left / limit <= 0.2 ? "low" : "plenty";
}
