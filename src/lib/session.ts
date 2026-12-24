/**
 * What the person has brought to the tools on this visit: their CV, the job, and the
 * results. It lets Mock Interview ask about the CV that CV Check has just read, and brings
 * everything back when they return to CV Check.
 *
 * Kept in memory and nowhere else: not in a cookie, not in local storage, never sent. A
 * reload forgets it. On the server it is always empty.
 */
import { useSyncExternalStore } from "react";

import type { Corrections } from "@/lib/cv/compare-jobs";
import type { CvDraft } from "@/lib/cv/draft";
import type { FitAnalysis, Override } from "@/lib/cv/fit";
import type { CvReview } from "@/lib/cv/review";
import type { LinkedInChoices } from "@/lib/cv/linkedin";
import type { LetterChoices } from "@/lib/cv/letter";
import type { Tailored } from "@/lib/cv/tailor";
import type { FileLayout } from "@/lib/cv/robot";

export interface CareerSession {
  cvText: string;
  /** Name and page count of the file the text came from, if it came from one. */
  file: { name: string; pages: number | null } | null;
  jobText: string;
  review: CvReview | null;
  /** How the uploaded file is laid out. Null for pasted text. */
  layout: FileLayout | null;
  /** The clean CV, with the person's edits. */
  draft: CvDraft | null;
  fit: { job: string; analysis: FitAnalysis } | null;
  /** The corrections for the job on the page. */
  overrides: Record<string, Override>;
  /** The corrections for every job. */
  corrections: Corrections;
  /** The changes made for this job, each of which can be undone. */
  tailored: Tailored | null;
  /** The clean CV as it was when it was last checked, for "Undo all edits". */
  base: { draft: CvDraft; tailored: Tailored | null } | null;
  /** What the person chose and typed for the cover letter. */
  letter: LetterChoices;
  /** The same for the LinkedIn profile. */
  linkedin: LinkedInChoices;
  /** Every job compared on this visit. */
  jobs: string[];
  /** The step of the results the person was on. */
  step: "check" | "fix" | "apply" | "practise";
  /** True once an interview built from this CV has been finished. */
  practised: boolean;
}

const EMPTY: CareerSession = {
  cvText: "",
  file: null,
  jobText: "",
  review: null,
  layout: null,
  draft: null,
  fit: null,
  overrides: {},
  corrections: {},
  tailored: null,
  base: null,
  letter: {},
  linkedin: {},
  jobs: [],
  step: "check",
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
