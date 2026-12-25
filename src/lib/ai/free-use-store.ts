/**
 * The browser's copy of today's shared free AI count, one for the whole page.
 *
 * It is asked for when something shows it, again after every AI call through the site, when
 * the person comes back to the tab, and once a minute while they are looking.
 */
import { useEffect, useSyncExternalStore } from "react";

import type { FreeUse } from "./free-use";

export const EVERY_MS = 60_000;
/** OpenRouter needs a moment to count a request that has just finished. */
const AFTER_CALL_MS = 1_500;

type Ask = () => Promise<FreeUse>;

let use: FreeUse | null = null;
let ask: Ask | null = null;
let asking = false;
let askAgain = false;
let watchers = 0;
let every: ReturnType<typeof setInterval> | undefined;
let soon: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

async function refresh() {
  if (!ask) return;
  if (asking) {
    askAgain = true;
    return;
  }
  asking = true;
  let next: FreeUse;
  try {
    next = await ask();
  } catch {
    next = { status: "unknown" };
  }
  asking = false;
  if (watchers > 0) {
    use = next;
    for (const listener of listeners) listener();
  }
  if (askAgain) {
    askAgain = false;
    if (watchers > 0) void refresh();
  }
}

const refreshIfSeen = () => {
  if (document.visibilityState === "visible") void refresh();
};

function watch(from: Ask) {
  ask = from;
  watchers += 1;
  if (watchers === 1) {
    void refresh();
    every = setInterval(refreshIfSeen, EVERY_MS);
    document.addEventListener("visibilitychange", refreshIfSeen);
  }
  return () => {
    watchers -= 1;
    if (watchers > 0) return;
    clearInterval(every);
    clearTimeout(soon);
    document.removeEventListener("visibilitychange", refreshIfSeen);
  };
}

/** Called after an AI call that used the site's shared free AI. */
export function sharedAiUsed() {
  if (watchers === 0) return;
  clearTimeout(soon);
  soon = setTimeout(() => void refresh(), AFTER_CALL_MS);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Today's count, or null until it is known. `wanted` is false when nobody needs it. */
export function useFreeUse(from: Ask, wanted: boolean): FreeUse | null {
  useEffect(() => (wanted ? watch(from) : undefined), [from, wanted]);
  return useSyncExternalStore(
    subscribe,
    () => use,
    () => null,
  );
}

/** For tests. */
export function resetFreeUse() {
  use = null;
  ask = null;
  askAgain = false;
}
