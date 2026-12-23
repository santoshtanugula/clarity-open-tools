/**
 * What the person has brought to the tools on this visit: their CV, the job, and the
 * results. It lets Mock Interview ask about the CV that CV Check has just read, and brings
 * everything back when they return to CV Check.
 *
 * Kept in memory and nowhere else: not in a cookie, not in local storage, never sent. A
 * reload forgets it. On the server it is always empty.
 */
import { useSyncExternalStore } from "react";

import type { FitAnalysis, Override } from "@/lib/cv/fit";
import type { CvReview } from "@/lib/cv/review";

export interface CareerSession {
  cvText: string;
  /** Name and page count of the file the text came from, if it came from one. */
  file: { name: string; pages: number | null } | null;
  jobText: string;
  review: CvReview | null;
  fit: { job: string; analysis: FitAnalysis } | null;
  overrides: Record<string, Override>;
  /** True once an interview built from this CV has been finished. */
  practised: boolean;
}

const EMPTY: CareerSession = {
  cvText: "",
  file: null,
  jobText: "",
  review: null,
  fit: null,
  overrides: {},
  practised: false,
};

let session = EMPTY;
const listeners = new Set<() => void>();

export const sessionStore = {
  get: () => session,
  set(changes: Partial<CareerSession>) {
    session = { ...session, ...changes };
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
    sessionStore.set(EMPTY);
  },
};

const serverSnapshot = () => EMPTY;

export function useSession(): CareerSession {
  return useSyncExternalStore(sessionStore.subscribe, sessionStore.get, serverSnapshot);
}
