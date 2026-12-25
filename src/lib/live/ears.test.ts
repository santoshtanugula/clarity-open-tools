import { describe, expect, it, vi } from "vitest";

import type { VoiceResult } from "@/lib/ai/own-voice";
import { FakeRecognition, fakeWindow } from "@/lib/interview/speech.fakes";
import { createListener } from "@/lib/interview/speech";

import { browserEars, ownEars, type Mic } from "./ears";
import { base64Of, HEAR_RATE, toHearRate, wavOf } from "./sound";

function setup(write: (wav: string) => Promise<VoiceResult<string>>) {
  let push: (block: Float32Array, rate: number) => void = () => {};
  let time = 0;
  const mic: Mic = {
    start: async (onBlock) => {
      push = onBlock;
    },
    stop: vi.fn(),
  };
  const ears = ownEars(write, mic, () => time);
  const sound = (level: number, ms: number) => {
    for (let t = 0; t < ms; t += 50) {
      time += 50;
      push(new Float32Array(2_400).fill(level), 48_000);
    }
  };
  return { ears, sound, mic };
}
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("listening with the person's own account", () => {
  it("sends each stretch of speech, and joins the words in the order they were said", async () => {
    const waiting: ((text: string) => void)[] = [];
    const { ears, sound } = setup(
      () => new Promise((resolve) => waiting.push((value) => resolve({ ok: true, value }))),
    );
    await ears.open(() => {});
    sound(0.002, 500);
    sound(0.1, 1_500);
    expect(ears.heard()).toMatchObject({ talking: true, pending: 0 });
    sound(0.002, 700);
    sound(0.1, 1_500);
    sound(0.002, 700);
    expect(ears.heard()).toMatchObject({ talking: false, pending: 2, words: "" });
    waiting[1]?.("and moved the cut-off.");
    waiting[0]?.("I went to the factory");
    await flush();
    expect(ears.heard()).toMatchObject({
      pending: 0,
      words: "I went to the factory and moved the cut-off.",
    });
  });

  it("does not take a noise for a thank you, nor her last words for theirs", async () => {
    const { ears, sound } = setup(async () => ({ ok: true, value: "Thank you." }));
    await ears.open(() => {});
    sound(0.1, 300);
    sound(0.002, 700);
    await flush();
    expect(ears.heard().words).toBe("");
  });

  it("forgets the last turn, even when its words come back late", async () => {
    let answer: (text: string) => void = () => {};
    const { ears, sound } = setup(
      () => new Promise((resolve) => (answer = (value) => resolve({ ok: true, value }))),
    );
    await ears.open(() => {});
    sound(0.1, 1_500);
    sound(0.002, 700);
    ears.mark();
    answer("Something old");
    await flush();
    expect(ears.heard()).toMatchObject({ words: "", pending: 0, lastVoiceAt: null });
  });

  it("tries once more after a failure, and says so when the account has no credit", async () => {
    const write = vi
      .fn<(wav: string) => Promise<VoiceResult<string>>>()
      .mockResolvedValueOnce({ ok: false, problem: "failed" })
      .mockResolvedValueOnce({ ok: true, value: "I am here now." })
      .mockResolvedValue({ ok: false, problem: "credit" });
    const { ears, sound } = setup(write);
    const problem = vi.fn();
    await ears.open(problem);
    sound(0.1, 1_500);
    sound(0.002, 700);
    await flush();
    expect(ears.heard().words).toBe("I am here now.");
    expect(problem).not.toHaveBeenCalled();
    sound(0.1, 1_500);
    sound(0.002, 700);
    await flush();
    expect(problem).toHaveBeenCalledWith("credit");
  });

  it("hears nothing while muted", async () => {
    const write = vi.fn(async () => ({ ok: true as const, value: "x" }));
    const { ears, sound } = setup(write);
    await ears.open(() => {});
    ears.mute(true);
    sound(0.2, 2_000);
    sound(0.002, 700);
    expect(write).not.toHaveBeenCalled();
    expect(ears.level()).toBe(0);
  });

  it("says when the microphone was refused", async () => {
    const mic: Mic = {
      start: async () => {
        throw new DOMException("no", "NotAllowedError");
      },
      stop: vi.fn(),
    };
    const ears = ownEars(async () => ({ ok: true, value: "" }), mic);
    expect(await ears.open(() => {})).toBe("blocked");
  });
});

describe("listening with the browser", () => {
  it("takes only the words of this turn, without her own voice", async () => {
    FakeRecognition.reset();
    const ears = browserEars(createListener(fakeWindow({ recognition: "webkit" })), () => 5);
    const opened = ears.open(() => {});
    const recogniser = FakeRecognition.latest;
    recogniser.emitResults(["yes I can hear you"]);
    expect(await opened).toBeNull();
    ears.mark();
    ears.saying("Tell me about a time you missed a deadline.");
    recogniser.emitResults(["yes I can hear you", { interim: "tell me about a time" }]);
    expect(ears.heard()).toMatchObject({ talking: false, interim: "" });
    recogniser.emitResults([
      "yes I can hear you",
      { interim: "tell me about a time sorry which job" },
    ]);
    expect(ears.heard()).toMatchObject({ talking: true, interim: "sorry which job" });
  });

  it("knows her words when they come late, after her next line or after she has finished", async () => {
    FakeRecognition.reset();
    const ears = browserEars(createListener(fakeWindow({ recognition: "webkit" })), () => 5);
    const opened = ears.open(() => {});
    const recogniser = FakeRecognition.latest;
    recogniser.emitResults(["hello"]);
    await opened;
    ears.mark();
    ears.saying("Good. Let's begin.");
    ears.saying("Tell me about yourself, and about what you own.");
    recogniser.emitResults(["hello", { interim: "good let's begin tell me about" }]);
    expect(ears.heard().talking).toBe(false);
    ears.saying(null);
    ears.mark();
    recogniser.emitResults(["hello", { interim: "good let's begin tell me about yourself and" }]);
    expect(ears.heard().talking).toBe(false);
    recogniser.emitResults([
      "hello",
      { interim: "good let's begin tell me about yourself and I run sourcing in Pune" },
    ]);
    expect(ears.heard()).toMatchObject({ talking: true, interim: "I run sourcing in Pune" });
  });

  it("listens again after a dropped connection, and keeps the words so far", async () => {
    vi.useFakeTimers();
    try {
      FakeRecognition.reset();
      const ears = browserEars(createListener(fakeWindow({ recognition: "standard" })));
      const problem = vi.fn();
      const opened = ears.open(problem);
      FakeRecognition.latest.emitResults(["hello"]);
      await opened;
      ears.mark();
      FakeRecognition.latest.emitResults(["hello", { interim: "I run sourcing" }]);
      const first = FakeRecognition.latest;
      first.emitError("network");
      first.emitEnd();
      expect(problem).toHaveBeenLastCalledWith("missed");
      await vi.advanceTimersByTimeAsync(600);
      expect(FakeRecognition.latest).not.toBe(first);
      FakeRecognition.latest.emitResults(["in Pune"]);
      expect(ears.heard().words).toBe("I run sourcing in Pune");
      // Again at once: the connection is gone, so the call has to be told.
      FakeRecognition.latest.emitError("network");
      expect(problem).toHaveBeenLastCalledWith("network");
    } finally {
      vi.useRealTimers();
    }
  });

  it("leaves out what was said while muted", async () => {
    FakeRecognition.reset();
    const ears = browserEars(createListener(fakeWindow({ recognition: "standard" })));
    const opened = ears.open(() => {});
    const recogniser = FakeRecognition.latest;
    recogniser.emitResults(["I run sourcing"]);
    await opened;
    ears.mute(true);
    recogniser.emitResults(["I run sourcing", "dinner is at eight"]);
    ears.mute(false);
    recogniser.emitResults(["I run sourcing", "dinner is at eight", "in Pune"]);
    expect(ears.heard().words).toBe("I run sourcing in Pune");
  });

  it("says when the browser refuses", async () => {
    FakeRecognition.reset();
    const ears = browserEars(createListener(fakeWindow({ recognition: "standard" })));
    const opened = ears.open(() => {});
    FakeRecognition.latest.emitError("not-allowed");
    expect(await opened).toBe("blocked");
  });
});

describe("sound", () => {
  it("makes a WAV file of the right length at the lower rate", () => {
    const low = toHearRate(new Float32Array(48_000).fill(0.5), 48_000);
    expect(low).toHaveLength(HEAR_RATE);
    expect(low[100]).toBeCloseTo(0.5);
    const wav = wavOf([low, low], HEAR_RATE);
    expect(wav).toHaveLength(44 + HEAR_RATE * 4);
    expect(atob(base64Of(wav)).slice(0, 4)).toBe("RIFF");
  });
});
