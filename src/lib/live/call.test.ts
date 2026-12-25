import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CLOSING_QUESTION, QUESTIONS, type Question } from "@/lib/interview/questions";
import type { TurnInput } from "@/lib/ai/types";

import { createCall, type CallConfig } from "./call";
import type { Ears, Heard } from "./ears";
import type { Mouth } from "./mouth";
import type { Brain, BrainMove } from "./own-brain";

const question = (id: string) => QUESTIONS.find((q) => q.id === id) as Question;
const OPENER = question("manager-opener");
const STORY = question("manager-improved-process");

const VENDOR =
  "So, we had this packaging vendor who was always late. We had many meetings with them, we made a tracker, and we kept following up with everyone.";
const MINE =
  "I went to their factory and sat with their planner for two days. So I moved our cut-off to Wednesday.";
const INTRO =
  "I lead sourcing for a packaging company in Pune, with a team of six. I started on the shop floor eleven years ago and moved into buying in 2018, and now I want to run a bigger category.";

/** A person who answers each of her lines with what the script says. Null is silence. */
function person(script: (line: string, count: number) => string | null) {
  let line = "";
  let words = "";
  let first: number | null = null;
  let last: number | null = null;
  const counts = new Map<string, number>();
  let over: string | null = null;
  const said: string[] = [];
  const say = (text: string) => {
    words = text;
    first = Date.now();
    last = Date.now() + Math.min(20_000, 900 + text.split(" ").length * 380);
  };
  const ears: Ears = {
    kind: "own",
    lagMs: 0,
    hearsFillers: false,
    open: async () => null,
    mark() {
      words = "";
      first = null;
      last = null;
    },
    saying() {},
    heard(): Heard {
      const talking = last !== null && Date.now() < last;
      return {
        words: talking ? "" : words,
        interim: "",
        talking,
        firstVoiceAt: first,
        lastVoiceAt: last === null ? null : Math.min(last, Date.now()),
        pending: 0,
      };
    },
    level: () => 0,
    mute() {},
    close: vi.fn(),
  };
  let stop: (() => void) | null = null;
  const mouth: Mouth = {
    unlock() {},
    warm() {},
    say: (next) =>
      new Promise((resolve) => {
        line = next.text;
        said.push(line);
        const count = (counts.get(line) ?? 0) + 1;
        counts.set(line, count);
        const end = setTimeout(() => {
          stop = null;
          resolve(true);
          const answer = script(line, count);
          if (answer !== null) setTimeout(() => say(answer), 600);
        }, 3_000);
        stop = () => {
          clearTimeout(end);
          resolve(false);
        };
        if (over !== null) {
          const text = over;
          over = null;
          setTimeout(() => say(text), 1_000);
        }
      }),
    stop: () => stop?.(),
    close: vi.fn(),
  };
  return {
    ears,
    mouth,
    said,
    /** Talks over the next thing she says. */
    interrupt(text: string) {
      over = text;
    },
  };
}

const CONFIG: CallConfig = {
  round: "manager",
  role: "Category Manager",
  manner: "friendly",
  format: "person",
  minutes: 12,
  questions: [OPENER, STORY],
};

async function play(
  who: ReturnType<typeof person>,
  config: Partial<CallConfig> = {},
  brain: Brain | null = null,
  during?: (call: ReturnType<typeof createCall>) => void,
) {
  const call = createCall({ ...CONFIG, ...config }, { ...who, brain, now: Date.now });
  const done = call.run();
  during?.(call);
  await vi.advanceTimersByTimeAsync(15 * 60_000);
  await done;
  const { result } = call.getState();
  if (!result) throw new Error("the call did not end");
  return { result, call };
}

const usual = (line: string) => {
  if (/hear me/.test(line)) return "Yes, I can hear you.";
  if (/yourself, and about/.test(line)) return INTRO;
  if (/process or a way/.test(line)) return VENDOR;
  if (/own part/.test(line)) return MINE;
  if (/came of it/.test(line)) return "Late deliveries came down from fourteen a month to three.";
  return null;
};

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("a live call run by the rules", () => {
  it("greets, asks, follows up on the story and says goodbye", async () => {
    const who = person(usual);
    const { result } = await play(who);
    expect(who.said).toEqual([
      expect.stringMatching(/^Hello/),
      "Good. Let's begin.",
      expect.stringMatching(/^Tell me about yourself/),
      expect.any(String),
      STORY.text,
      "What was your own part in that?",
      "And what came of it?",
      expect.stringMatching(/^That's everything/),
    ]);
    expect(result.early).toBe(false);
    expect(result.answers).toHaveLength(2);
    expect(result.answers[1]?.text).toBe(
      `${VENDOR} ${MINE} Late deliveries came down from fourteen a month to three.`,
    );
    expect(result.answers[1]?.seconds).toBeGreaterThan(20);
    expect(result.answers[1]?.fillersUnknown).toBe(true);
    const moment = result.moments[1];
    expect(moment?.said.filter((s) => s.kind === "followup")).toHaveLength(2);
    expect(who.ears.close).toHaveBeenCalled();
  });

  it("asks again when they missed it, and does not count that as an answer", async () => {
    const who = person((line, count) =>
      line === STORY.text && count === 1 ? "Sorry, could you say that again?" : usual(line),
    );
    const { result } = await play(who);
    expect(who.said.filter((line) => line === STORY.text)).toHaveLength(2);
    expect(result.moments[1]?.repeats).toBe(1);
    expect(result.answers[1]?.text).not.toMatch(/again/);
  });

  it("offers to ask again after a silence, then leaves the question", async () => {
    const who = person((line) => (line === STORY.text ? null : usual(line)));
    const { result } = await play(who);
    expect(who.said).toContain("Take your time. Or shall I ask it again?");
    expect(who.said).toContain("That's all right. Let's leave that one and move on.");
    expect(result.moments[1]?.skipped).toBe(true);
    expect(result.answers[1]?.text).toBe("");
  });

  it("gives them half a minute when they ask to think", async () => {
    const who = person((line) => (line === STORY.text ? "Give me a moment" : usual(line)));
    await play(who);
    expect(who.said).toContain("Of course. Take your time.");
  });

  it("stops when they talk over her, and listens", async () => {
    const who = person(usual);
    const { result } = await play(who, { questions: [STORY] }, null, () => {
      // Her next line but one: the question itself.
      setTimeout(() => who.interrupt(VENDOR), 10_500);
    });
    expect(result.answers[0]?.text).toContain(VENDOR);
  });

  it("says the question again after a cough stopped her", async () => {
    const who = person(usual);
    const original = who.mouth.say;
    let once = false;
    who.mouth.say = (line) => {
      if (line.text === STORY.text && !once) {
        once = true;
        who.interrupt("");
      }
      return original(line);
    };
    await play(who, { questions: [STORY] });
    expect(who.said.filter((line) => line === STORY.text)).toHaveLength(2);
  });

  it("asks for their questions at the end, and does not make up an answer", async () => {
    const who = person((line) =>
      /ask me\?$/.test(line) ? "What would success look like in six months?" : usual(line),
    );
    const { result } = await play(who, { questions: [OPENER, CLOSING_QUESTION] });
    expect(who.said.at(-2)).toMatch(/practice interviewer/);
    expect(result.answers.at(-1)?.question.id).toBe(CLOSING_QUESTION.id);
  });

  it("leaves out questions there is no time for, but not the goodbye", async () => {
    const who = person(usual);
    const { result } = await play(who, {
      minutes: 1,
      questions: [OPENER, STORY, CLOSING_QUESTION],
    });
    expect(result.moments.map((m) => m.question.id)).toEqual([OPENER.id, CLOSING_QUESTION.id]);
    expect(who.said.at(-1)).toMatch(/^That's everything/);
  });

  it("keeps what was said when they leave halfway", async () => {
    const who = person(usual);
    const { result } = await play(who, {}, null, (call) => {
      setTimeout(() => call.leave(), 45_000);
    });
    expect(result.early).toBe(true);
    expect(result.answers[0]?.text).toBe(INTRO);
    expect(who.said.at(-1)).toMatch(/we'll stop here/);
  });

  it("can be typed from start to finish", async () => {
    const who = person(() => null);
    const call = createCall(
      { ...CONFIG, questions: [STORY] },
      { mouth: who.mouth, ears: null, brain: null, now: Date.now },
    );
    const done = call.run();
    for (const text of ["Yes", VENDOR, MINE, "It came down from fourteen to three."]) {
      await vi.advanceTimersByTimeAsync(8_000);
      expect(call.getState().phase).toBe("listening");
      call.submit(text);
    }
    await vi.advanceTimersByTimeAsync(20_000);
    await done;
    const { result } = call.getState();
    expect(result?.answers[0]?.seconds).toBeNull();
    expect(result?.answers[0]?.text).toContain("fourteen to three");
  });

  it("goes quiet at once when the page is left", async () => {
    const who = person(usual);
    const call = createCall(CONFIG, { ...who, brain: null, now: Date.now });
    const done = call.run();
    await vi.advanceTimersByTimeAsync(9_000);
    call.close();
    await vi.advanceTimersByTimeAsync(1_000);
    await done;
    expect(who.mouth.close).toHaveBeenCalled();
    expect(call.getState().result).toBeNull();
  });
});

describe("a live call run by the person's own AI", () => {
  const ai = (decide: (input: TurnInput) => BrainMove | null, ms = 500) => {
    const inputs: TurnInput[] = [];
    const brain: Brain = {
      decide: (input) => {
        inputs.push(input);
        return new Promise((resolve) => setTimeout(() => resolve(decide(input)), ms));
      },
    };
    return { brain, inputs };
  };

  it("says the AI's words, and gives it the conversation so far", async () => {
    const who = person((line) => (/tracker\?/.test(line) ? MINE : usual(line)));
    const { brain, inputs } = ai(({ said }) =>
      said.at(-1)?.text === VENDOR
        ? { move: "ask", line: { text: "Who made that tracker?", ai: true }, id: null }
        : { move: "next", line: null },
    );
    const { result } = await play(who, { questions: [STORY] }, brain);
    expect(who.said).toContain("Who made that tracker?");
    expect(
      inputs
        .at(-1)
        ?.said.slice(-4)
        .map((s) => s.who),
    ).toEqual(["you", "candidate", "you", "candidate"]);
    expect(result.moments[0]?.said.some((s) => s.ai)).toBe(true);
  });

  it("falls back to the rules when the AI has nothing usable", async () => {
    const who = person(usual);
    await play(who, { questions: [STORY] }, ai(() => null).brain);
    expect(who.said).toContain("What was your own part in that?");
  });

  it("keeps the line alive while a slow AI thinks", async () => {
    const who = person(usual);
    await play(who, { questions: [STORY] }, ai(() => ({ move: "next", line: null }), 6_000).brain);
    expect(who.said).toContain("Okay.");
  });

  it("asks it another way when the AI sees they did not follow", async () => {
    const who = person((line) => {
      if (line === STORY.text) return "I am not sure what kind of process you are after here.";
      return /made better/.test(line) ? VENDOR : usual(line);
    });
    const { brain } = ai(({ said }) =>
      said.at(-1)?.text.startsWith("I am not sure")
        ? { move: "repeat", line: { text: "Tell me one thing you made better.", ai: true } }
        : { move: "next", line: null },
    );
    const { result } = await play(who, { questions: [STORY] }, brain);
    expect(result.answers[0]?.text).toBe(VENDOR);
  });
});
