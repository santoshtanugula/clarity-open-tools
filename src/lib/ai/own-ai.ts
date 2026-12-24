/**
 * "Use my own AI account": connecting a person's own OpenRouter account.
 *
 * The person presses one button, signs in at OpenRouter and allows this site. OpenRouter
 * sends them back to /connect-ai with a one-time code, and this file, in their browser,
 * swaps the code for a key (OAuth with PKCE). The code is useless without the verifier,
 * which never leaves the browser.
 *
 * Where the key lives: in this page's memory, and in local storage only when the person
 * left "Remember on this device" on. It is sent to OpenRouter and nowhere else: never to
 * this site's server, and never to a log.
 */
import { useSyncExternalStore } from "react";

import { isModelId } from "./models";

const API = "https://openrouter.ai/api/v1";
const SIGN_IN = "https://openrouter.ai/auth";
/** Where a person can see, limit or delete the keys on their account. */
export const OPENROUTER_KEYS_URL = "https://openrouter.ai/keys";
/** Where a person adds credit, which paid models need. */
export const OPENROUTER_CREDIT_URL = "https://openrouter.ai/settings/credits";
export const CALLBACK_PATH = "/connect-ai";

export const KEY_STORAGE = "clarity-own-ai";
export const PENDING_STORAGE = "clarity-own-ai-pending";
/** OpenRouter's one-time code lasts ten minutes; signing up can take a while before it. */
const PENDING_MS = 60 * 60 * 1000;
const CHANNEL = "clarity-own-ai";

export interface ChosenModel {
  id: string;
  name: string;
}

export interface OwnAi {
  /** The person's own OpenRouter key, or null when no account is connected. */
  key: string | null;
  /** True when the key is kept on this device after the page closes. */
  remember: boolean;
  /** The paid model the person chose, paid for with their own credit. Null for free models. */
  model: ChosenModel | null;
}

const NONE: OwnAi = { key: null, remember: true, model: null };
let own = NONE;
let started = false;
const listeners = new Set<() => void>();
let channel: BroadcastChannel | null = null;

const KEY_SHAPE = /^sk-or-[A-Za-z0-9_-]{8,300}$/;

function parse(text: string | null): unknown {
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

function read(name: string): unknown {
  try {
    return parse(localStorage.getItem(name));
  } catch {
    return null;
  }
}

/** Returns false when the browser refuses to store anything, such as in some private windows. */
function write(name: string, value: unknown): boolean {
  try {
    if (value === null) localStorage.removeItem(name);
    else localStorage.setItem(name, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function modelFrom(value: unknown): ChosenModel | null {
  const model = value as Partial<ChosenModel> | null | undefined;
  if (!isModelId(model?.id) || typeof model?.name !== "string") return null;
  return { id: model.id, name: model.name.slice(0, 80) };
}

function stored(): OwnAi | null {
  const saved = read(KEY_STORAGE) as { key?: unknown; model?: unknown } | null;
  if (typeof saved?.key !== "string" || !KEY_SHAPE.test(saved.key)) return null;
  return { key: saved.key, remember: true, model: modelFrom(saved.model) };
}

function apply(next: OwnAi) {
  if (next.key === own.key && next.remember === own.remember && next.model?.id === own.model?.id)
    return;
  own = next;
  for (const listener of listeners) listener();
}

/** Changes the connection here, on the device if wanted, and in this site's other open tabs. */
function change(next: OwnAi) {
  const kept = write(
    KEY_STORAGE,
    next.key && next.remember ? { key: next.key, model: next.model } : null,
  );
  apply(next.key && next.remember && !kept ? { ...next, remember: false } : next);
  channel?.postMessage(own);
}

/** Reads the device and starts listening to other tabs. Safe to call often. */
function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  own = stored() ?? NONE;
  if (typeof BroadcastChannel !== "undefined") {
    channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = (event: MessageEvent<OwnAi>) => {
      const { key, remember, model } = event.data ?? {};
      if (key !== null && (typeof key !== "string" || !KEY_SHAPE.test(key))) return;
      apply({ key, remember: remember !== false, model: modelFrom(model) });
    };
  }
  // A phone can put this tab to sleep, and it then misses messages from other tabs.
  window.addEventListener("storage", catchUp);
  window.addEventListener("focus", catchUp);
  document.addEventListener("visibilitychange", catchUp);
}

/** Matches the device: connected, disconnected or changed in another tab. */
function catchUp() {
  // A key the person did not want remembered is never on the device, so there is nothing to match.
  if (own.key && !own.remember) return;
  apply(stored() ?? NONE);
}

export const ownAi = {
  get(): OwnAi {
    start();
    return own;
  },
  subscribe(listener: () => void) {
    start();
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  connect(key: string, remember: boolean) {
    start();
    change({ key, remember, model: null });
  },
  /** Chooses a paid model, or null to go back to free models. */
  setModel(model: ChosenModel | null) {
    start();
    if (own.key) change({ ...own, model });
  },
  /** Forgets the key here and in every open tab of this site. */
  disconnect() {
    start();
    change(NONE);
  },
  /** For tests. */
  reset() {
    write(KEY_STORAGE, null);
    write(PENDING_STORAGE, null);
    apply(NONE);
  },
};

const onServer = () => NONE;

export function useOwnAi(): OwnAi {
  return useSyncExternalStore(ownAi.subscribe, ownAi.get, onServer);
}

// ---------------------------------------------------------------------------
// Signing in
// ---------------------------------------------------------------------------

interface Pending {
  verifier: string;
  state: string;
  remember: boolean;
  at: number;
}

const base64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

const random = (bytes: number) => base64Url(crypto.getRandomValues(new Uint8Array(bytes)));

export async function challengeFor(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(digest));
}

/** Notes what is needed to finish, and returns the OpenRouter address to send the person to. */
export async function signInAddress(
  remember: boolean,
  origin = window.location.origin,
): Promise<string> {
  const pending: Pending = { verifier: random(48), state: random(16), remember, at: Date.now() };
  // Local storage, because the person comes back in another tab. Deleted as soon as it is used.
  if (!write(PENDING_STORAGE, pending)) throw new Error("storage is blocked");
  const url = new URL(SIGN_IN);
  url.searchParams.set("callback_url", `${origin}${CALLBACK_PATH}`);
  url.searchParams.set("code_challenge", await challengeFor(pending.verifier));
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("state", pending.state);
  url.searchParams.set("key_label", "Clarity Open Tools");
  return url.toString();
}

export type ConnectProblem = "denied" | "expired" | "offline" | "refused";

/** Finishes signing in, from the query string OpenRouter sent the person back with. */
export async function finishSignIn(
  search: string,
  fetchImpl: typeof fetch = (input, init) => fetch(input, init),
): Promise<{ ok: true } | { ok: false; problem: ConnectProblem }> {
  const params = new URLSearchParams(search);
  const code = params.get("code");
  const state = params.get("state");
  const pending = read(PENDING_STORAGE) as Partial<Pending> | null;
  write(PENDING_STORAGE, null);
  if (!code) return { ok: false, problem: "denied" };
  if (
    typeof pending?.verifier !== "string" ||
    typeof pending.at !== "number" ||
    Date.now() - pending.at > PENDING_MS ||
    // A code from another sign-in also fails at OpenRouter, because the verifier is not its own.
    (state !== null && state !== pending.state)
  ) {
    return { ok: false, problem: "expired" };
  }
  try {
    const response = await fetchImpl(`${API}/auth/keys`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        code_verifier: pending.verifier,
        code_challenge_method: "S256",
      }),
    });
    if (!response.ok) {
      return { ok: false, problem: response.status === 403 ? "expired" : "refused" };
    }
    const key = ((await response.json()) as { key?: unknown } | null)?.key;
    if (typeof key !== "string" || !KEY_SHAPE.test(key)) return { ok: false, problem: "refused" };
    ownAi.connect(key, pending.remember !== false);
    return { ok: true };
  } catch {
    return { ok: false, problem: "offline" };
  }
}

// ---------------------------------------------------------------------------
// Asking OpenRouter about a key
// ---------------------------------------------------------------------------

export interface FreeLeft {
  left: number;
  limit: number;
}

/**
 * How a key is doing: whether it works, how many free answers are left today, if known, and
 * whether the account has ever bought credit, which paid models need.
 */
export async function checkKey(
  key: string,
  fetchImpl: typeof fetch = (input, init) => fetch(input, init),
): Promise<
  { status: "works"; free: FreeLeft | null; everPaid: boolean } | { status: "refused" | "offline" }
> {
  if (!KEY_SHAPE.test(key)) return { status: "refused" };
  try {
    const response = await fetchImpl(`${API}/key`, { headers: { Authorization: `Bearer ${key}` } });
    if (response.status === 401 || response.status === 403) return { status: "refused" };
    if (!response.ok) return { status: "offline" };
    const body = (await response.json()) as {
      data?: {
        is_free_tier?: unknown;
        free_model_daily_requests?: { remaining?: unknown; limit?: unknown } | null;
      };
    } | null;
    const daily = body?.data?.free_model_daily_requests;
    const left = daily?.remaining;
    const limit = daily?.limit;
    const known = typeof left === "number" && typeof limit === "number" && limit > 0;
    return {
      status: "works",
      free: known ? { left: Math.max(0, left), limit } : null,
      everPaid: body?.data?.is_free_tier !== true,
    };
  } catch {
    return { status: "offline" };
  }
}
