import { describe, expect, it } from "vitest";

import { scoreLines } from "./checks";
import { DEMO_CV } from "./demo";
import { bestAndFirst, markOf, pageOf, readingOf } from "./reading";
import { reviewCv } from "./review";

const repeat = (line: string) => scoreLines([line, line, line]);

describe("how a CV reads", () => {
  it.each([
    ["Cut delivery time from 40 to 20 minutes for 200 customers", "proof"],
    ["Managed 3 stores", "scorekeeper"],
    ["Managed vendors for packaging", "quiet"],
    ["Improved the rota so that nobody worked back to back", "storyteller"],
    ["Area of 40 stores", "statistician"],
    ["Responsible for weekly reporting", "duties"],
  ])("names the pattern in %j", (line, id) => expect(readingOf(repeat(line))?.id).toBe(id));

  it("needs half of the lines, not all of them", () => {
    const lines = scoreLines([
      "Managed 3 stores",
      "Managed 4 stores",
      "Responsible for reporting",
      "Worked with finance",
    ]);
    expect(readingOf(lines)?.id).toBe("scorekeeper");
  });

  it("names nothing when there are too few lines", () => {
    expect(readingOf(scoreLines(["Managed 3 stores", "Managed 4 stores"]))).toBeNull();
    expect(readingOf([])).toBeNull();
  });
});

describe("the page of marked lines", () => {
  it("keeps the order of the CV and shows where each job starts", () => {
    const page = pageOf(reviewCv(DEMO_CV, null));
    expect(page.map((l) => l.opens)).toEqual([false, false, false, false, true, false, false]);
    expect(page.every((l) => l.width >= 0.4 && l.width <= 1)).toBe(true);
  });

  it("carries scores and shapes, and no words", () => {
    for (const line of pageOf(reviewCv(DEMO_CV, null)))
      expect(Object.keys(line).sort()).toEqual(["mark", "opens", "score", "width"]);
  });

  it("marks a line the way the rest of the page counts it", () => {
    expect([1, 3, 4, 6, 7, 10].map(markOf)).toEqual([
      "weak",
      "weak",
      "nearly",
      "nearly",
      "strong",
      "strong",
    ]);
  });
});

describe("the strongest line and the one to fix first", () => {
  it("picks the earlier of two that tie", () => {
    const lines = scoreLines([
      "Managed 3 stores",
      "Responsible for reporting",
      "Managed 4 stores",
      "Worked with finance",
    ]);
    expect(bestAndFirst(lines)).toMatchObject({
      best: { text: "Managed 3 stores" },
      first: { text: "Responsible for reporting" },
    });
  });

  it("says nothing when every line scores the same", () => {
    expect(bestAndFirst(repeat("Managed 3 stores"))).toBeNull();
    expect(bestAndFirst([])).toBeNull();
  });
});
