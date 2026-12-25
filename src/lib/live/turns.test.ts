import { describe, expect, it } from "vitest";

import { createGate, GATE, intentOf, PAUSE_MS, pauseNeeded, withoutEcho } from "./turns";

describe("pauseNeeded", () => {
  it("waits longest in the middle of a sentence", () => {
    expect(pauseNeeded("So I went to the vendor and")).toBe(PAUSE_MS.unfinished);
    expect(pauseNeeded("I moved the cut-off to Wednesday, because")).toBe(PAUSE_MS.unfinished);
  });
  it("gives someone who has only begun more time than a finished answer", () => {
    expect(pauseNeeded("I lead a sourcing team")).toBe(PAUSE_MS.few);
    expect(
      pauseNeeded("I went to their factory and sat with their planner for two whole days."),
    ).toBe(PAUSE_MS.finished);
  });
  it("answers a short request quickly", () => {
    expect(pauseNeeded("Can you repeat that?")).toBeLessThan(PAUSE_MS.finished);
  });
});

describe("intentOf", () => {
  it.each([
    ["Sorry, could you say that again?", "repeat"],
    // As a speech-to-text really wrote it.
    ["Sorry, could you save that again?", "repeat"],
    ["I didn't quite catch that", "repeat"],
    ["What do you mean by scope?", "repeat"],
    ["Hmm, let me think for a moment.", "wait"],
    ["Give me a second", "wait"],
    ["Can we skip this one?", "skip"],
    ["Next question please", "skip"],
    ["I want to stop the interview", "stop"],
    ["Yes, I can hear you well.", "yes"],
    ["No, nothing from my side", "no"],
  ])("%s is a request: %s", (said, intent) => {
    expect(intentOf(said)).toBe(intent);
  });

  it.each([
    "",
    "Two months, and I am open to a buy-out.",
    "We never skip a quality check, so I told the vendor to stop the line until it was fixed.",
    "I had to stop the shipment.",
    "Let me think, it was in 2019 when I joined the Pune plant and the team was only four people.",
    "I had to do the whole audit again with a new team because the first one was not complete.",
  ])("“%s” is not a request", (said) => {
    expect(intentOf(said)).toBeNull();
  });
});

describe("withoutEcho", () => {
  const line = "Tell me about a time you missed a deadline or a target.";
  it("drops her own words coming back through the speaker", () => {
    expect(withoutEcho("tell me about a time you missed a deadline", line)).toBe("");
    expect(withoutEcho("tell me about a time sorry which company", line)).toBe(
      "sorry which company",
    );
  });
  it("keeps an answer that only shares small words with her line", () => {
    expect(withoutEcho("a vendor of ours was late", line)).toBe("a vendor of ours was late");
  });
});

describe("the gate that hears speech", () => {
  const push = (gate: ReturnType<typeof createGate>, level: number, ms: number, her = false) => {
    const events: string[] = [];
    for (let t = 0; t < ms; t += 50) {
      const event = gate.push(level, 50, her);
      if (event) events.push(event);
    }
    return events;
  };
  it("opens on speech and closes after a silence", () => {
    const gate = createGate();
    expect(push(gate, 0.002, 1_000)).toEqual([]);
    expect(push(gate, 0.08, 1_000)).toEqual(["start"]);
    expect(push(gate, 0.002, GATE.endMs + 100)).toEqual(["end"]);
  });
  it("ignores a knock, and her own voice coming back quietly", () => {
    const gate = createGate();
    expect(push(gate, 0.3, 50)).toEqual([]);
    expect(push(gate, 0.02, 2_000, true)).toEqual([]);
    expect(push(gate, 0.1, 500, true)).toEqual(["start"]);
  });
  it("still hears speech over a fan", () => {
    const gate = createGate();
    push(gate, 0.02, 60_000);
    expect(gate.talking).toBe(false);
    expect(push(gate, 0.12, 500)).toEqual(["start"]);
  });
});
