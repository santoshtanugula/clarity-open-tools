import { describe, expect, it } from "vitest";

import type { AnswerStyle } from "@/lib/interview/questions";
import { nextQuestion, storyShape } from "@/lib/interview/structure";

import { bridgeFor, followupByRules, followupsFor, type MoveRequest } from "./interviewer";
import { LIVE_LINES } from "./lines";

const VENDOR =
  "So, we had this packaging vendor who was always late. We had many meetings with them, we made a tracker, and we kept following up with everyone.";
const MINE =
  "I went to their factory and sat with their planner for two days. So I moved our cut-off to Wednesday.";
const RESULT = "Within two months, late deliveries came down from fourteen a month to three.";

const move = (text: string, more: Partial<MoveRequest> = {}, style: AnswerStyle = "story") =>
  followupByRules({
    question: { id: "manager-improved-process", text: "?", lookFor: "", style },
    text,
    asked: [],
    askedInCall: [],
    followupsLeft: 2,
    manner: "friendly",
    ...more,
  });

describe("the follow-up the rules ask", () => {
  it("digs through a story one step at a time, then moves on", () => {
    expect(move(VENDOR)).toBe("live-own-part");
    expect(move(`${VENDOR} ${MINE}`, { asked: ["live-own-part"] })).toBe("live-came-of-it");
    expect(
      move(`${VENDOR} ${MINE} ${RESULT}`, { asked: ["live-own-part", "live-came-of-it"] }),
    ).toBe("live-measured");
    expect(move(VENDOR, { followupsLeft: 0 })).toBeNull();
  });
  it("never asks the same thing twice about one question", () => {
    expect(move(VENDOR, { asked: ["live-own-part"] })).toBeNull();
    expect(move(VENDOR, { asked: ["live-tough-own-part"], manner: "tough" })).toBeNull();
  });
  it("asks how it was measured only once in a call", () => {
    expect(move(`${MINE} ${RESULT}`, { askedInCall: ["live-measured"] })).toBeNull();
  });
  it("pushes harder when the interviewer is tough", () => {
    expect(move(VENDOR, { manner: "tough" })).toBe("live-tough-own-part");
  });
  it("lets a short answer to a factual question be", () => {
    expect(move("Sixty days, and yes to a buy-out.", {}, "brief")).toBeNull();
    expect(move("Sixty.", {}, "brief")).toBe("live-more");
  });
  it("says exactly what nextQuestion() would ask, in every case it has", () => {
    // If this fails, a follow-up was reworded: change LIVE_LINES and record it again.
    const texts = [
      "I usually call them and I always check the numbers because I like to be sure of it all.",
      VENDOR,
      "It was a hard year at the plant and the client was unhappy about every single thing there.",
      `${MINE} They agreed to it.`,
      `${MINE} ${RESULT}`,
      `${MINE} In the end they cancelled the contract and left.`,
    ];
    for (const text of texts) {
      const next = nextQuestion({
        text,
        shape: storyShape(text),
        number: null,
        change: null,
        iCount: 1,
        weCount: text === VENDOR ? 4 : 0,
      });
      if (next) expect(Object.values(LIVE_LINES)).toContain(next.text);
    }
  });
});

describe("how the interviewer behaves", () => {
  it("follows up least in a screening call and most when tough", () => {
    expect(followupsFor("tough", "screening")).toBe(1);
    expect(followupsFor("tough", "person")).toBeGreaterThan(followupsFor("friendly", "person"));
  });
  it("says nothing between questions in a screening call", () => {
    expect(bridgeFor("friendly", "screening", 1)).toBeNull();
    expect(bridgeFor("friendly", "person", 1)).not.toBeNull();
  });
  it("never praises", () => {
    for (const line of Object.values(LIVE_LINES))
      expect(line).not.toMatch(/great|excellent|impressive|amazing|well done|good answer/i);
  });
});
