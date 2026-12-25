/**
 * The person's scores over time.
 *
 * Scores are held in the page's memory for this visit. They are kept on the device only when
 * the person asks for it, and only as dates and numbers: never a word of a CV or an answer.
 * Nothing is sent anywhere, and one button deletes it all.
 */
import { useSyncExternalStore } from "react";

export interface CvEntry {
  kind: "cv";
  /** When it happened, in milliseconds. */
  at: number;
  score: number;
  lines: number;
  /** Which way of scoring gave this score. Set by the store. */
  scale?: number;
}

/**
 * Goes up when the rules in cv/line-score.ts give the same CV a different score. Scores from
 * an older scale are kept but not compared, or a new rule would look like a worse CV.
 */
export const CV_SCALE = 3;

export interface InterviewEntry {
  kind: "interview";
  at: number;
  answered: number;
  words: number;
  fillers: number;
  /** Null when every answer was typed. */
  pace: number | null;
}

export type ProgressEntry = CvEntry | InterviewEntry;

export interface Progress {
  /** True when the scores are kept on this device. */
  kept: boolean;
  entries: ProgressEntry[];
}

export const STORAGE_KEY = "clarity-progress";
/** The oldest scores make way for new ones after this many. */
export const MAX_ENTRIES = 100;

const EMPTY: Progress = { kept: false, entries: [] };
let progress = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

const isCount = (value: unknown, max: number): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= max;

type Counted = "answered" | "words" | "fillers" | "pace";

/** Reads one stored entry, taking only the numbers it should have. */
function entryFrom(raw: unknown): ProgressEntry | null {
  const e = raw as Partial<
    Record<"kind" | "at" | "score" | "lines" | "scale" | Counted, unknown>
  > | null;
  if (!e || typeof e !== "object" || !isCount(e.at, 1e14)) return null;
  if (e.kind === "cv" && isCount(e.score, 100) && isCount(e.lines, 1e4))
    return {
      kind: "cv",
      at: e.at,
      score: e.score,
      lines: e.lines,
      scale: isCount(e.scale, 100) ? e.scale : 1,
    };
  if (
    e.kind === "interview" &&
    isCount(e.answered, 100) &&
    isCount(e.words, 1e6) &&
    isCount(e.fillers, 1e6) &&
    (e.pace === null || isCount(e.pace, 1000))
  )
    return {
      kind: "interview",
      at: e.at,
      answered: e.answered,
      words: e.words,
      fillers: e.fillers,
      pace: e.pace,
    };
  return null;
}

/** What is kept on this device, or null when nothing is. */
function read(): ProgressEntry[] | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return null;
    const list: unknown = JSON.parse(raw);
    return Array.isArray(list)
      ? list.map(entryFrom).filter((e): e is ProgressEntry => e !== null)
      : [];
  } catch {
    return null;
  }
}

function write(entries: ProgressEntry[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    return true;
  } catch {
    // Private windows and full devices can refuse. The scores still last for this visit.
    return false;
  }
}

function set(next: Progress) {
  progress = next;
  for (const listener of listeners) listener();
}

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  const kept = read();
  if (kept) progress = { kept: true, entries: kept };
}

export const progressStore = {
  get(): Progress {
    load();
    return progress;
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  add(added: ProgressEntry) {
    load();
    const entry = added.kind === "cv" ? { ...added, scale: CV_SCALE } : added;
    // Another tab may have added scores, or deleted them all, since this one looked.
    const stored = progress.kept ? read() : null;
    const kept = stored !== null;
    const before = progress.kept ? (stored ?? []) : progress.entries;
    const last = before.filter((e) => e.kind === entry.kind).at(-1);
    // Checking the same CV twice is not progress.
    if (
      entry.kind === "cv" &&
      last?.kind === "cv" &&
      last.scale === CV_SCALE &&
      last.score === entry.score &&
      last.lines === entry.lines
    )
      return;
    const entries = [...before, entry].slice(-MAX_ENTRIES);
    set({ kept: kept && write(entries), entries });
  },
  /** Starts keeping the scores on this device. False when the browser refuses. */
  keep(): boolean {
    load();
    const entries = [...(read() ?? []), ...progress.entries]
      .filter((e, i, all) => all.findIndex((x) => x.at === e.at && x.kind === e.kind) === i)
      .sort((a, b) => a.at - b.at)
      .slice(-MAX_ENTRIES);
    const kept = write(entries);
    set({ kept, entries });
    return kept;
  },
  /** Deletes every score, here and on the device. */
  forget() {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Nothing was kept.
    }
    set(EMPTY);
  },
  /** For tests: as if the page had just been opened. */
  reopen() {
    loaded = false;
    set(EMPTY);
  },
};

export const useProgress = (): Progress =>
  useSyncExternalStore(progressStore.subscribe, progressStore.get, () => EMPTY);

/** Filler words in every 100 words, to one decimal place. */
export const fillerRate = (e: InterviewEntry) =>
  e.words ? Math.round((e.fillers / e.words) * 1000) / 10 : 0;

/** The CV scores that can be compared with a check made today. */
export const cvEntries = (p: Progress) =>
  p.entries.filter((e): e is CvEntry => e.kind === "cv" && e.scale === CV_SCALE);
export const interviewEntries = (p: Progress) =>
  p.entries.filter((e): e is InterviewEntry => e.kind === "interview");
