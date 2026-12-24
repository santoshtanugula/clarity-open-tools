import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CV_SCALE,
  cvEntries,
  fillerRate,
  MAX_ENTRIES,
  progressStore,
  STORAGE_KEY,
  type CvEntry,
  type InterviewEntry,
} from "./progress";
import { cvFacts, interviewFacts } from "./share-card";

const cv = (at: number, score: number, lines = 7): CvEntry => ({ kind: "cv", at, score, lines });
const talk = (at: number, fillers = 5): InterviewEntry => ({
  kind: "interview",
  at,
  answered: 5,
  words: 400,
  fillers,
  pace: 128,
});
const scores = () => cvEntries(progressStore.get()).map((e) => e.score);

beforeEach(() => {
  window.localStorage.clear();
  progressStore.reopen();
});

describe("progress", () => {
  it("stores nothing until the person asks", () => {
    progressStore.add(cv(1, 49));
    expect(window.localStorage.length).toBe(0);
    progressStore.reopen();
    expect(scores()).toEqual([]);
  });

  it("keeps this visit's scores, and later ones, once they do", () => {
    progressStore.add(cv(1, 49));
    expect(progressStore.keep()).toBe(true);
    progressStore.add(cv(2, 58));
    progressStore.reopen();
    expect(progressStore.get().kept).toBe(true);
    expect(scores()).toEqual([49, 58]);
  });

  it("stores numbers only, whatever it is given", () => {
    progressStore.keep();
    progressStore.add(cv(1, 49));
    progressStore.add(talk(2));
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "") as object[];
    for (const entry of stored)
      for (const [key, value] of Object.entries(entry))
        expect(key === "kind" || typeof value === "number").toBe(true);
  });

  it("deletes everything on request, also when another tab did it", () => {
    progressStore.keep();
    progressStore.add(cv(1, 49));
    progressStore.forget();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(scores()).toEqual([]);

    progressStore.keep();
    progressStore.add(cv(2, 50));
    window.localStorage.clear();
    progressStore.add(cv(3, 60));
    expect(window.localStorage.length).toBe(0);
    expect(scores()).toEqual([60]);
  });

  it("does not count the same check twice, and lets the oldest go", () => {
    progressStore.add(cv(1, 49));
    progressStore.add(cv(2, 49));
    expect(scores()).toEqual([49]);
    for (let i = 0; i < MAX_ENTRIES + 5; i++) progressStore.add(cv(10 + i, i % 100));
    expect(progressStore.get().entries).toHaveLength(MAX_ENTRIES);
  });

  it("ignores stored data that is broken or not its own", () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        { ...cv(1, 49), scale: CV_SCALE },
        { kind: "cv", at: 2, score: "<b>" },
        null,
        { ...cv(3, 400) },
      ]),
    );
    expect(scores()).toEqual([49]);
    window.localStorage.setItem(STORAGE_KEY, "{nope");
    progressStore.reopen();
    expect(scores()).toEqual([]);
  });

  it("does not compare a score from an older way of scoring", () => {
    // Kept by an earlier version of the site, which wrote no scale.
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([cv(1, 54), talk(2)]));
    progressStore.add(cv(3, 50));
    expect(scores()).toEqual([50]);
    progressStore.reopen();
    expect(scores()).toEqual([50]);
    expect(progressStore.get().entries).toHaveLength(3);
  });

  it("says so when the browser refuses to store", () => {
    const refuse = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    progressStore.add(cv(1, 49));
    expect(progressStore.keep()).toBe(false);
    expect(progressStore.get()).toMatchObject({ kept: false });
    expect(scores()).toEqual([49]);
    refuse.mockRestore();
  });

  it("works out filler words in every 100", () => {
    expect(fillerRate(talk(1, 5))).toBe(1.3);
    expect(fillerRate({ ...talk(1), words: 0 })).toBe(0);
  });
});

describe("what the share card says", () => {
  it("claims a rise only when there was one", () => {
    expect(cvFacts([cv(1, 49), cv(2, 58)])).toMatchObject({ big: "58", from: "49" });
    expect(cvFacts([cv(1, 58), cv(2, 49)])).toMatchObject({ big: "49", from: null });
    expect(cvFacts([cv(1, 58)])?.title).toBe("I checked my CV, line by line");
    expect(cvFacts([])).toBeNull();
  });

  it("adds up the questions of every practice", () => {
    expect(interviewFacts([talk(1), talk(2)])).toMatchObject({
      big: "10",
      facts: ["2 practices", "128 words a minute"],
    });
    expect(interviewFacts([{ ...talk(1), pace: null }])?.facts[1]).toBe("400 words");
  });
});
