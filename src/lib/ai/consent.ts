/**
 * Whether the person has agreed to send their text to the AI, for this visit only.
 *
 * Kept in memory and nowhere else: not in a cookie, not in local storage. A reload asks
 * again. On the server it is always "unknown".
 */
import { useSyncExternalStore } from "react";

export type AiConsent = "unknown" | "granted" | "declined";

let consent: AiConsent = "unknown";
const listeners = new Set<() => void>();

export const consentStore = {
  get: () => consent,
  set(next: AiConsent) {
    if (next === consent) return;
    consent = next;
    for (const listener of listeners) listener();
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  /** For tests. */
  reset() {
    consentStore.set("unknown");
  },
};

const serverSnapshot = (): AiConsent => "unknown";

export function useAiConsent(): AiConsent {
  return useSyncExternalStore(consentStore.subscribe, consentStore.get, serverSnapshot);
}
