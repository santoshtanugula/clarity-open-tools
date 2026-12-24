import { describe, expect, it } from "vitest";

import { modelJsonObjects, OUTPUT_SCHEMAS, parseModelJson } from "./schemas";

const gap = {
  requirement: "Vendor management",
  why: "The role runs suppliers.",
  how_to_show: "Name the vendors you onboarded.",
};
const fit = (extra: Record<string, unknown>) =>
  OUTPUT_SCHEMAS.fit_explain.safeParse({ summary: "A fair fit with two gaps.", ...extra });

describe("fit_explain output", () => {
  it("keeps the good gaps and lines and drops only the bad ones", () => {
    const result = fit({
      gaps: [
        gap,
        { requirement: "SAP", why: "", how_to_show: "Mention it." },
        { requirement: "Lean" },
      ],
      tailored_bullets: [
        "Led the warehouse team of [number] people.",
        { text: "not a string" },
        "",
      ],
    });
    expect(result.success).toBe(true);
    expect(result.data?.gaps).toEqual([gap]);
    expect(result.data?.tailored_bullets).toEqual(["Led the warehouse team of [number] people."]);
  });

  it("reads a missing or null list as empty", () => {
    expect(fit({}).data).toEqual({
      summary: "A fair fit with two gaps.",
      gaps: [],
      tailored_bullets: [],
    });
    expect(fit({ gaps: null, tailored_bullets: null }).success).toBe(true);
  });

  it("still keeps at most 4 gaps and 3 lines", () => {
    const result = fit({ gaps: Array(6).fill(gap), tailored_bullets: Array(5).fill("A line.") });
    expect(result.data?.gaps).toHaveLength(4);
    expect(result.data?.tailored_bullets).toHaveLength(3);
  });

  it("still fails without a summary, or with a list that is not a list", () => {
    expect(OUTPUT_SCHEMAS.fit_explain.safeParse({ gaps: [gap] }).success).toBe(false);
    expect(fit({ gaps: "none" }).success).toBe(false);
  });

  it("still drops a line that is a wall of text", () => {
    const wall = Array(61).fill("word").join(" ");
    expect(fit({ tailored_bullets: [wall, "A short line."] }).data?.tailored_bullets).toEqual([
      "A short line.",
    ]);
  });
});

describe("interview_review output", () => {
  const review = {
    star: { situation: true, task: true, action: true, result: true },
    strongest: "a",
    improve: "b",
    stronger_answer: "c",
  };
  const rating = (value: unknown) =>
    OUTPUT_SCHEMAS.interview_review.parse({ ...review, rating: value }).rating;

  it("reads a rating written as a number or as text, and drops one that is not on the scale", () => {
    expect([3, "2", "4/4", 5, "good", null, undefined].map(rating)).toEqual([
      3,
      2,
      4,
      null,
      null,
      null,
      null,
    ]);
  });
});

describe("parseModelJson", () => {
  it("reads a plain object, a fenced one, and one with a line before it", () => {
    expect(parseModelJson('{"a":1}')).toEqual({ a: 1 });
    expect(parseModelJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(parseModelJson('Here you go:\n{"a":1}')).toEqual({ a: 1 });
  });

  it("skips a model's thinking, even when the thinking holds braces", () => {
    expect(
      parseModelJson('<think>Shape is {"summary": ...} so { goes first</think>\n{"a":1}'),
    ).toEqual({ a: 1 });
  });

  it("takes the last object when a draft comes before the answer", () => {
    expect(parseModelJson('Draft: {"a":1}\nFinal: {"a":2}')).toEqual({ a: 2 });
  });

  it("keeps braces and quotes inside strings", () => {
    expect(parseModelJson('{"a":"use {x} and \\"y}\\""}')).toEqual({ a: 'use {x} and "y}"' });
  });

  it("reads an object followed by a note with a brace in it", () => {
    expect(parseModelJson('{"a":1}\n(Note: I left out {b}.)')).toEqual({ a: 1 });
  });

  it("returns undefined when there is no object", () => {
    expect(parseModelJson("Sorry, I cannot help.")).toBeUndefined();
    expect(parseModelJson('{"a":')).toBeUndefined();
    expect(parseModelJson("[1, 2]")).toBeUndefined();
  });

  it("lists every object in order, so the caller can pick the one with the right shape", () => {
    expect(modelJsonObjects('{"summary":"x"}\nNote: {"b":2}')).toEqual([
      { summary: "x" },
      { b: 2 },
    ]);
  });
});
