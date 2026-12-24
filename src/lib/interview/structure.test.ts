import { describe, expect, it } from "vitest";

import { analyseAnswer } from "./delivery";
import { ANSWERS, UNSEEN_ANSWERS } from "./structure.fixtures";
import { SPOKEN, TRICKY_SPOKEN, UNSEEN_SPOKEN } from "./spoken.fixtures";
import { nextQuestion, storyShape } from "./structure";

const answer = (id: string) => ANSWERS.find((a) => a.id === id)?.text ?? "";
const rules = (text: string, style: "story" | "explain" = "story") =>
  analyseAnswer(text, null, style).feedback.map((f) => f.rule);
const ask = (text: string) => analyseAnswer(text, null, "story").next?.text;

describe("storyShape", () => {
  it.each([...ANSWERS, ...UNSEEN_ANSWERS])("splits $id as a person would", ({ text, parts }) => {
    const shape = storyShape(text);
    const pieces = shape?.pieces ?? [];
    expect(pieces.map((p) => p.part)).toEqual(parts.map(([part]) => part));
    parts.forEach(([, start], i) =>
      expect(pieces[i]?.text.trim().startsWith(start), pieces[i]?.text).toBe(true),
    );
    // The person's words are shown back to them, so none may be lost or changed.
    expect(pieces.map((p) => p.text).join("")).toBe(text);
    const { scene, action, result } = shape!.share;
    expect(scene + action + result).toBe(100);
  });

  it("does not judge the shape of a short answer", () => {
    expect(storyShape("I called the client and fixed it the same day.")).toBeNull();
    expect(storyShape("")).toBeNull();
  });

  it("keeps the text whole whatever the marks in it", () => {
    const text = `${"Rs. 3.4 crore... was at stake?! (yes) \n\n".repeat(12)}I rang them`;
    expect(
      storyShape(text)
        ?.pieces.map((p) => p.text)
        .join(""),
    ).toBe(text);
  });

  it("is quick on a very long answer without full stops", () => {
    const start = performance.now();
    storyShape("and then i went from here to there because of it ".repeat(4_000));
    storyShape("i also then first ".repeat(10_000));
    expect(performance.now() - start).toBeLessThan(1_000);
  });
});

describe("feedback on the shape", () => {
  it("says how much was background and when the action began", () => {
    const line = analyseAnswer(answer("nearly all background"), null, "story").feedback.find(
      (f) => f.rule === "shape-long-scene",
    );
    expect(line?.text).toContain("90% of this answer is background");
    expect(line?.text).toMatch(/starts after \d\d words/);
  });

  it("praises a story with all three parts", () => {
    expect(rules(answer("a well-shaped story"))).toContain("shape-good");
  });

  it("says when nothing in the answer is something the person did", () => {
    expect(rules(answer("never says what was done"))).toContain("shape-no-action");
  });

  it("asks for one real time when the answer is about what usually happens", () => {
    const text =
      "I always start by listening to both sides. Usually people just want to be heard. I generally give them a day to cool down and then I try to find the middle.";
    expect(rules(text)).toContain("general-talk");
    expect(rules(text)).not.toContain("shape-no-action");
  });

  it("counts words that sound unsure, but not one or two", () => {
    expect(rules("I think it was maybe a good call and I guess they agreed.")).toContain("hedging");
    expect(rules("I think it was a good call and they agreed.")).not.toContain("hedging");
  });

  it("leaves questions that did not ask for a story alone", () => {
    const text = answer("nearly all background");
    const analysis = analyseAnswer(text, null, "explain");
    expect(analysis.shape).toBeNull();
    expect(analysis.next).toBeNull();
    expect(rules(text, "explain").some((r) => r.startsWith("shape"))).toBe(false);
  });
});

describe("the question that may come next", () => {
  it("follows from what the answer has and lacks", () => {
    expect(ask(answer("a team story told with we"))).toBe("What was your own part in that?");
    expect(ask(answer("never says what was done"))).toBe("So what did you do about it?");
    expect(
      ask("I called the client and I rebuilt the whole report with two people over one weekend."),
    ).toBe("And what came of it?");
    expect(
      ask(
        "I always listen first. Usually that is enough for most people in the team to calm down.",
      ),
    ).toBe("Can you give me one real example of that?");
  });

  it("asks where a lesson was used", () => {
    expect(ask(answer("a failure with a lesson"))).toBe("Where have you used that lesson since?");
  });

  it("asks about the number in the result, not the first number said", () => {
    const next = analyseAnswer(answer("speech with no full stops"), null, "story").next;
    expect(next?.text).toBe("How did you measure that result?");
    expect(next?.why).toContain("eleven percent to two percent");
  });

  it("stays quiet on a very short answer", () => {
    expect(
      nextQuestion({
        text: "I did.",
        shape: null,
        number: null,
        change: null,
        iCount: 1,
        weCount: 0,
      }),
    ).toBeNull();
  });
});

describe("answers the way people speak them", () => {
  it.each([...SPOKEN, ...UNSEEN_SPOKEN, ...TRICKY_SPOKEN])(
    "$id",
    ({ text, parts, ended, number, next }) => {
      const result = analyseAnswer(text, 40, "story");
      const pieces = result.shape?.pieces ?? [];
      expect(pieces.map((p) => p.part)).toEqual(parts.map(([part]) => part));
      parts.forEach(([, start], i) =>
        expect(pieces[i]?.text.trim().slice(0, start.length)).toBe(start),
      );
      expect(pieces.map((p) => p.text).join("")).toBe(text);
      if (pieces.some((p) => p.part === "action")) expect(result.resultPhrase !== null).toBe(ended);
      expect(result.number).toBe(number);
      expect(result.next?.text).toBe(next);
    },
  );

  it("does not take a no in the middle of the story for its end", () => {
    const text =
      "Our internet provider was down for two days and the whole office was sitting idle. I called their help line and asked for a visit. They refused because it was a holiday. So I went to their office and I brought the engineer back with me. The line was working again by four.";
    const parts = storyShape(text)?.pieces.map((p) => p.part);
    expect(parts?.slice(0, 2)).toEqual(["scene", "action"]);
    expect(storyShape(text)?.pieces[1]?.text).toContain("They refused");
  });

  it("quotes the ending, not the trouble it began with", () => {
    const said = (id: string) =>
      analyseAnswer(SPOKEN.find((a) => a.id === id)?.text ?? "", 40, "story").resultPhrase;
    expect(said("exam results went up")).toBe("By the final exam thirty four out…");
    expect(said("a saving that never happened")).toBeNull();
  });

  const FIXING =
    "The invoices for one client were going out with last month's date and they were angry about it. I fixed the wrong date in the billing software and documented the correction for everyone else in the two teams to follow.";

  it.each([
    ["Customer satisfaction improved.", "How big was the difference?"],
    ["The account grew and they stayed.", "How big was the difference?"],
  ])("takes %s after the last step as the end", (end, next) => {
    const result = analyseAnswer(`${FIXING} ${end}`, 40, "story");
    expect(result.shape?.pieces.map((p) => p.part)).toEqual(["scene", "action", "result"]);
    expect(result.resultPhrase).toBe(end.replace(".", ""));
    expect(result.next?.text).toBe(next);
  });

  it("tells mending a mistake from making one", () => {
    const parts = (text: string) => storyShape(text)?.pieces.map((p) => p.part);
    expect(parts(`${FIXING} As a result we saved ten hours a week.`)).toEqual([
      "scene",
      "action",
      "result",
    ]);
    expect(
      storyShape(FIXING.replace("I fixed", "I sent the file with the wrong name. I fixed"))
        ?.firstAction,
    ).toMatch(/^I fixed/);
  });
});
