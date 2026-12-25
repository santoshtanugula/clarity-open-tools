import { describe, expect, it } from "vitest";

import { DEMO_CV } from "./cv/demo";
import type { PageLine } from "./cv/reading";
import { reviewCv } from "./cv/review";
import { beatFrom, cardLink, cardText, cvCard, layPage, shareLinks, squares } from "./cv-card";

const card = cvCard(reviewCv(DEMO_CV, null))!;
const lines = (n: number): PageLine[] =>
  Array.from({ length: n }, (_, i) => ({
    score: 1 + (i % 10),
    mark: "strong",
    width: 1,
    opens: i % 6 === 5,
  }));

describe("the result a person can share", () => {
  it("says the same numbers as the result on the page", () => {
    const { overall } = reviewCv(DEMO_CV, null);
    expect(overall).toMatchObject({ score: card.score, strongLines: card.strong });
    expect(cardText(card)).toBe(
      `My CV reads like a scorekeeper: ${card.score} out of 100. 4 of 7 lines are strong.\n\n🟩⬜🟩⬜🟩⬜🟩\n\nWhat does yours say?`,
    );
  });

  it("never carries a word of the CV", () => {
    const shared = JSON.stringify([card, shareLinks(card), cardLink(card)]).toLowerCase();
    for (const word of ["kavya", "raman", "northwind", "fabrikam", "warehouse", "bengaluru"])
      expect(shared).not.toContain(word);
  });

  it("is not offered when there are too few lines for a score", () => {
    expect(cvCard(reviewCv("Asha Verma\nExperience\n- Managed 3 stores", null))).toBeNull();
  });

  it("puts eight squares on a row, and leaves them out for a very long CV", () => {
    expect(
      squares(lines(17))
        .split("\n")
        .map((r) => [...r].length),
    ).toEqual([8, 8, 1]);
    expect(squares(lines(60))).toBe("");
  });

  it("fits a post on X, where an emoji counts as two and a link as 23", () => {
    const longest = { ...card, page: lines(48) };
    const text = cardText({
      ...longest,
      alt: "My CV reads like a closing argument: 100 out of 100. 48 of 48 lines are strong.",
    });
    expect(text.length + 1 + 23).toBeLessThanOrEqual(280);
  });

  it.each([1, 7, 24, 48, 120])("keeps %i lines on the page", (n) => {
    const last = layPage(lines(n), 510).at(-1)!;
    expect(last.y + last.thick).toBeLessThanOrEqual(510);
    expect(last.thick).toBeGreaterThan(1);
  });
});

describe("the score in a shared link", () => {
  it("comes back out of the link", () => {
    expect(beatFrom(new URL(cardLink(card)).searchParams.get("beat"))).toBe(card.score);
  });

  it.each([undefined, null, "", "-1", "101", "5.5", "1e2", "abc", "<b>9</b>", {}])(
    "ignores %j",
    (value) => expect(beatFrom(value)).toBeUndefined(),
  );

  it("takes a whole number from 0 to 100", () => {
    expect([0, "0", 53, "100"].map(beatFrom)).toEqual([0, 0, 53, 100]);
  });
});
