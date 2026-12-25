import { describe, expect, it, vi } from "vitest";

import type { AiResult, Turn, TurnInput } from "@/lib/ai/types";

import { ownBrain, sayable, THINK_MS } from "./own-brain";

const INPUT: TurnInput = {
  round: "manager",
  role: "",
  manner: "friendly",
  question: "Describe a process that you improved.",
  said: [{ who: "candidate", text: "I moved the cut-off to Wednesday." }],
  earlier: [],
  followupsLeft: 1,
  task: "interview",
  picks: [{ id: "live-came-of-it", text: "And what came of it?" }],
};
const OWN = { key: "sk-or-v1-madeupkey", remember: false, model: null };
const ASK: Turn = {
  move: "ask",
  say: "You moved the cut-off. And what came of it?",
  pick: "live-came-of-it",
};

const brainWith = (
  result: AiResult<Turn>,
  { voice = true, sound = true }: { voice?: boolean; sound?: boolean } = {},
) => {
  const run = vi.fn(async () => result);
  const say = vi.fn(async () =>
    sound
      ? { ok: true as const, value: new Blob(["x"]) }
      : { ok: false as const, problem: "credit" as const },
  );
  URL.createObjectURL = () => "blob:made-up";
  return { brain: ownBrain(OWN, { voice, run: run as never, say }), run, say };
};
const ok = (data: Turn, adjusted = false): AiResult<Turn> => ({ ok: true, data, adjusted });

describe("the person's own AI as interviewer", () => {
  it("speaks its own words when the live voice is on", async () => {
    const { brain } = brainWith(ok(ASK));
    expect(await brain.decide(INPUT)).toMatchObject({
      move: "ask",
      line: { text: ASK.say, clip: "blob:made-up", ai: true },
    });
  });
  it("only picks a recorded line when the live voice is off, and spends nothing on voice", async () => {
    const { brain, say } = brainWith(ok(ASK), { voice: false });
    expect(await brain.decide(INPUT)).toMatchObject({
      line: { text: "And what came of it?", clip: "/voice/live-came-of-it.mp3" },
    });
    expect(say).not.toHaveBeenCalled();
  });
  it("stops asking for a voice once the account has no credit", async () => {
    const { brain, say } = brainWith(ok(ASK), { sound: false });
    expect(await brain.decide(INPUT)).toMatchObject({ id: "live-came-of-it" });
    await brain.decide(INPUT);
    expect(say).toHaveBeenCalledTimes(1);
  });
  it("does not say a line with a made-up number taken out of it", async () => {
    const { brain } = brainWith(ok({ ...ASK, say: "You cut [number]. How?" }, true));
    expect(await brain.decide(INPUT)).toMatchObject({ line: { text: "And what came of it?" } });
  });
  it("moves on when there is no time for a follow-up, whatever the AI wants", async () => {
    const { brain } = brainWith(ok(ASK));
    expect(await brain.decide({ ...INPUT, followupsLeft: 0 })).toEqual({
      move: "next",
      line: null,
    });
  });
  it("gives up after two failures, so the call does not stall every time", async () => {
    const { brain, run } = brainWith({ ok: false, code: "busy" });
    for (let i = 0; i < 4; i += 1) expect(await brain.decide(INPUT)).toBeNull();
    expect(run).toHaveBeenCalledTimes(2);
  });
  it("leaves it to the rules when the whole turn takes too long", async () => {
    vi.useFakeTimers();
    try {
      const onProblem = vi.fn();
      const run = vi.fn(() => new Promise(() => {}));
      const brain = ownBrain(OWN, { voice: true, run: run as never, onProblem });
      const move = brain.decide(INPUT);
      await vi.advanceTimersByTimeAsync(THINK_MS);
      expect(await move).toBeNull();
      expect(onProblem).toHaveBeenCalledWith("failed");
    } finally {
      vi.useRealTimers();
    }
  });
  it("says the recorded line it picked when the voice comes too late, then stops asking for one", async () => {
    vi.useFakeTimers();
    try {
      const run = vi.fn(async () => ok(ASK));
      const say = vi.fn(() => new Promise<never>(() => {}));
      const brain = ownBrain(OWN, { voice: true, run: run as never, say });
      for (let i = 0; i < 3; i += 1) {
        const move = brain.decide(INPUT);
        await vi.advanceTimersByTimeAsync(THINK_MS);
        expect(await move).toMatchObject({ line: { clip: "/voice/live-came-of-it.mp3" } });
      }
      expect(say).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("sayable", () => {
  const say = (text: string, move: Turn["move"] = "ask") =>
    sayable({ move, say: text, pick: "" }, "interview");
  it.each([
    ["Great answer! What came of it?", false],
    ["What came of it? And who helped?", false],
    ["You cut costs by [number]. How?", false],
    ["You spoke to the planner. What did he say?", true],
  ])("%s", (text, expected) => {
    expect(say(text)).toBe(expected);
  });
  it("does not let a new question slip in when moving on", () => {
    expect(say("Fourteen down to three. Okay, thank you.", "next")).toBe(true);
    expect(say("Okay. What else?", "next")).toBe(false);
  });
});
