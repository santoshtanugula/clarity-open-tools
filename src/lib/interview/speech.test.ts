import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  canListen,
  canSpeak,
  createListener,
  createSpeaker,
  pickVoice,
  type ListenHandlers,
  type ListenProblem,
} from "./speech";
import { FakeAudio, FakeRecognition, FakeSynthesis, fakeWindow } from "./speech.fakes";

const voice = (name: string, lang: string) => ({ name, lang });

describe("feature detection", () => {
  it("says no when there is no window, as on the server", () => {
    // `undefined` means "use the real window", which in jsdom exists; the server case,
    // with no window at all, is covered in speech.server.test.ts.
    expect(canListen(undefined)).toBe(false);
  });

  it("says no in a browser without the speech features", () => {
    expect(canSpeak(fakeWindow())).toBe(false);
    expect(canListen(fakeWindow())).toBe(false);
    // jsdom, which the tests run in, cannot listen. It has an audio element, which is
    // enough to play the natural-voice recordings.
    expect(canSpeak()).toBe(true);
    expect(canListen()).toBe(false);
  });

  it("finds speech synthesis", () => {
    expect(canSpeak(fakeWindow({ synthesis: new FakeSynthesis() }))).toBe(true);
  });

  it("finds speech recognition under its standard or its webkit name", () => {
    expect(canListen(fakeWindow({ recognition: "standard" }))).toBe(true);
    expect(canListen(fakeWindow({ recognition: "webkit" }))).toBe(true);
  });
});

describe("pickVoice", () => {
  it("prefers an English (India) voice", () => {
    const voices = [voice("US", "en-US"), voice("Hindi", "hi-IN"), voice("India", "en-IN")];
    expect(pickVoice(voices)?.name).toBe("India");
  });

  it("recognises the en_IN spelling some Android phones use", () => {
    expect(pickVoice([voice("US", "en_US"), voice("India", "en_IN")])?.name).toBe("India");
  });

  it("falls back to any English voice", () => {
    expect(pickVoice([voice("Hindi", "hi-IN"), voice("US", "en-US")])?.name).toBe("US");
    expect(pickVoice([voice("French", "fr-FR"), voice("Plain", "en")])?.name).toBe("Plain");
  });

  it("prefers a natural-sounding voice over a basic one, even in another English", () => {
    const voices = [
      voice("Rishi", "en-IN"),
      voice("Samantha (Enhanced)", "en-US"),
      voice("Google US English", "en-US"),
    ];
    expect(pickVoice(voices)?.name).toBe("Samantha (Enhanced)");
  });

  it("takes an Indian English natural voice first when there is one", () => {
    const voices = [
      voice("Microsoft Aria Online (Natural) - English (United States)", "en-US"),
      voice("Microsoft Neerja Online (Natural) - English (India)", "en-IN"),
      voice("Microsoft Ravi - English (India)", "en-IN"),
    ];
    expect(pickVoice(voices)?.name).toBe("Microsoft Neerja Online (Natural) - English (India)");
  });

  it("prefers Chrome's Google voices over the basic ones", () => {
    const voices = [
      voice("Fred", "en-US"),
      voice("Daniel", "en-GB"),
      voice("Google UK English Female", "en-GB"),
    ];
    expect(pickVoice(voices)?.name).toBe("Google UK English Female");
  });

  it("never picks a novelty or robot voice while a real one exists", () => {
    const novelty = [
      "Albert",
      "Bad News",
      "Bubbles",
      "Fred",
      "Junior",
      "Ralph",
      "Zarvox",
      "Whisper",
      "Eddy (English (US))",
      "Grandpa (English (UK))",
    ];
    const voices = [...novelty.map((name) => voice(name, "en-US")), voice("Karen", "en-AU")];
    expect(pickVoice(voices)?.name).toBe("Karen");
  });

  it("still speaks with a novelty voice rather than none at all", () => {
    expect(pickVoice([voice("Zarvox", "en-US")])?.name).toBe("Zarvox");
  });

  it("keeps the order the browser gives within the same kind of voice", () => {
    expect(pickVoice([voice("Rishi", "en-IN"), voice("Veena", "en-IN")])?.name).toBe("Rishi");
  });

  it("returns nothing when there is no English voice", () => {
    expect(pickVoice([voice("Hindi", "hi-IN")])).toBeNull();
    expect(pickVoice([])).toBeNull();
  });
});

describe("the speaker", () => {
  it("speaks the question with the English (India) voice", () => {
    const synthesis = new FakeSynthesis([voice("US", "en-US"), voice("India", "en-IN")]);
    const speaker = createSpeaker(fakeWindow({ synthesis }));

    speaker.speak("Tell me about yourself.");

    expect(speaker.supported).toBe(true);
    expect(synthesis.spoken).toHaveLength(1);
    expect(synthesis.spoken[0]?.text).toBe("Tell me about yourself.");
    expect(synthesis.spoken[0]?.voice?.name).toBe("India");
    expect(synthesis.spoken[0]?.lang).toBe("en-IN");
  });

  it("asks for the chosen voice's own language, so the browser keeps that voice", () => {
    const synthesis = new FakeSynthesis([
      voice("Rishi", "en-IN"),
      voice("Google UK English Female", "en_GB"),
    ]);
    createSpeaker(fakeWindow({ synthesis })).speak("Hello.");
    expect(synthesis.spoken[0]?.voice?.name).toBe("Google UK English Female");
    expect(synthesis.spoken[0]?.lang).toBe("en-GB");
  });

  it("asks for en-IN when the voices have not loaded yet", () => {
    const synthesis = new FakeSynthesis([]);
    createSpeaker(fakeWindow({ synthesis })).speak("Hello.");
    expect(synthesis.spoken[0]?.voice).toBeNull();
    expect(synthesis.spoken[0]?.lang).toBe("en-IN");
  });

  it("stops whatever it was saying before it speaks again", () => {
    const synthesis = new FakeSynthesis([voice("India", "en-IN")]);
    const speaker = createSpeaker(fakeWindow({ synthesis }));
    speaker.speak("First question.");
    const cancelledBefore = synthesis.cancelled;
    speaker.speak("Second question.");
    expect(synthesis.cancelled).toBe(cancelledBefore + 1);
    expect(synthesis.spoken.map((utterance) => utterance.text)).toEqual([
      "First question.",
      "Second question.",
    ]);
  });

  it("does not cancel when nothing is being said, so the first question is not cut off", () => {
    const synthesis = new FakeSynthesis([voice("India", "en-IN")]);
    createSpeaker(fakeWindow({ synthesis })).speak("First question.");
    expect(synthesis.cancelled).toBe(0);
    expect(synthesis.spoken).toHaveLength(1);
  });

  it("asks the browser for its voices straight away, because they load slowly", () => {
    const synthesis = new FakeSynthesis();
    createSpeaker(fakeWindow({ synthesis }));
    expect(synthesis.voiceLookups).toBe(1);
  });

  it("still cancels first in a browser that does not say whether it is speaking", () => {
    const synthesis = new FakeSynthesis();
    Object.assign(synthesis, { speaking: undefined, pending: undefined });
    createSpeaker(fakeWindow({ synthesis })).speak("Hello.");
    expect(synthesis.cancelled).toBe(1);
  });

  it("cancels on request", () => {
    const synthesis = new FakeSynthesis();
    const speaker = createSpeaker(fakeWindow({ synthesis }));
    speaker.cancel();
    expect(synthesis.cancelled).toBe(1);
  });

  it("does nothing, quietly, where the browser cannot speak", () => {
    const speaker = createSpeaker(fakeWindow());
    expect(speaker.supported).toBe(false);
    expect(() => {
      speaker.speak("Hello.");
      speaker.cancel();
    }).not.toThrow();
  });

  it("does not break the page if the browser's speech throws", () => {
    const synthesis = new FakeSynthesis();
    synthesis.speak = () => {
      throw new Error("speech is not allowed yet");
    };
    const speaker = createSpeaker(fakeWindow({ synthesis }));
    expect(() => speaker.speak("Hello.")).not.toThrow();
  });
});

describe("the listener", () => {
  let texts: [string, string][];
  let problems: ListenProblem[];
  let ends: number;
  let handlers: ListenHandlers;
  let clock: number;

  const listener = () => createListener(fakeWindow({ recognition: "webkit" }), () => clock);
  const lastText = () => texts.at(-1);

  beforeEach(() => {
    FakeRecognition.reset();
    texts = [];
    problems = [];
    ends = 0;
    clock = 1_000;
    handlers = {
      onText: (finalText, interimText) => texts.push([finalText, interimText]),
      onProblem: (problem) => problems.push(problem),
      onEnd: () => {
        ends += 1;
      },
    };
  });

  it("is not supported where the browser has no speech recognition", () => {
    const none = createListener(fakeWindow(), () => clock);
    expect(none.supported).toBe(false);
    expect(() => {
      none.start(handlers);
      none.stop();
      none.abort();
    }).not.toThrow();
    expect(FakeRecognition.instances).toHaveLength(0);
  });

  it("listens in English (India), continuously, with interim results", () => {
    const voiceIn = listener();
    expect(voiceIn.supported).toBe(true);
    voiceIn.start(handlers);
    const recogniser = FakeRecognition.latest;
    expect(recogniser.lang).toBe("en-IN");
    expect(recogniser.continuous).toBe(true);
    expect(recogniser.interimResults).toBe(true);
    expect(recogniser.started).toBe(1);
  });

  it("shows interim words live but only keeps final words", () => {
    const voiceIn = listener();
    voiceIn.start(handlers);
    const recogniser = FakeRecognition.latest;

    recogniser.emitResults([{ interim: "i led" }]);
    expect(lastText()).toEqual(["", "i led"]);

    recogniser.emitResults([{ interim: "i led the team" }]);
    expect(lastText()).toEqual(["", "i led the team"]);

    recogniser.emitResults(["I led the team"]);
    expect(lastText()).toEqual(["I led the team", ""]);

    recogniser.emitResults(["I led the team", { interim: " and we" }], 1);
    expect(lastText()).toEqual(["I led the team", "and we"]);

    // The person taps "done" before the last interim words became final: they are not kept.
    voiceIn.stop();
    recogniser.emitEnd();
    expect(lastText()).toEqual(["I led the team", ""]);
  });

  it("joins several final results in order", () => {
    const voiceIn = listener();
    voiceIn.start(handlers);
    const recogniser = FakeRecognition.latest;
    recogniser.emitResults(["I led the team"]);
    recogniser.emitResults(["I led the team", " and we shipped in March "], 1);
    expect(lastText()).toEqual(["I led the team and we shipped in March", ""]);
  });

  it("does not repeat a final result that the browser sends again (Android Chrome)", () => {
    const voiceIn = listener();
    voiceIn.start(handlers);
    const recogniser = FakeRecognition.latest;

    recogniser.emitResults(["I led the team"]);
    // The same final result arrives a second and a third time.
    recogniser.emitResults(["I led the team"]);
    recogniser.emitResults(["I led the team"], 0);
    expect(lastText()).toEqual(["I led the team", ""]);

    recogniser.emitResults(["I led the team", "we shipped in March"], 1);
    recogniser.emitResults(["I led the team", "we shipped in March"], 1);
    expect(lastText()).toEqual(["I led the team we shipped in March", ""]);
  });

  it("does not repeat words when each final result restates the one before it", () => {
    const voiceIn = listener();
    voiceIn.start(handlers);
    const recogniser = FakeRecognition.latest;
    recogniser.emitResults(["I led"]);
    recogniser.emitResults(["I led", "I led the team"], 1);
    recogniser.emitResults(["I led", "I led the team", "I led the team of eight"], 2);
    expect(lastText()).toEqual(["I led the team of eight", ""]);
  });

  it("keeps a sentence that only happens to start like the one before", () => {
    const voiceIn = listener();
    voiceIn.start(handlers);
    FakeRecognition.latest.emitResults(["I led", "I ledgers checked"], 1);
    expect(lastText()).toEqual(["I led I ledgers checked", ""]);
  });

  it("starts again when the browser stops by itself after a silence", () => {
    const voiceIn = listener();
    voiceIn.start(handlers);
    const first = FakeRecognition.latest;
    first.emitResults(["I led the team"]);

    clock += 9_000;
    first.emitEnd(); // the browser gave up after a pause; the person is still answering

    expect(ends).toBe(0);
    expect(FakeRecognition.instances).toHaveLength(2);
    const second = FakeRecognition.latest;
    expect(second).not.toBe(first);
    expect(second.started).toBe(1);
    expect(second.lang).toBe("en-IN");
    expect(lastText()).toEqual(["I led the team", ""]);

    // The new recogniser numbers its results from zero again. Earlier words are kept.
    second.emitResults([{ interim: "and then" }]);
    expect(lastText()).toEqual(["I led the team", "and then"]);
    second.emitResults(["and then we shipped"]);
    expect(lastText()).toEqual(["I led the team and then we shipped", ""]);
  });

  it("does not start again once the person has tapped 'done'", () => {
    const voiceIn = listener();
    voiceIn.start(handlers);
    const recogniser = FakeRecognition.latest;
    recogniser.emitResults([{ interim: "thank you" }]);

    voiceIn.stop();
    expect(recogniser.stopped).toBe(1);
    expect(ends).toBe(0);

    // The browser sends the last words as final after stop, and then ends.
    recogniser.emitResults(["thank you"]);
    recogniser.emitEnd();

    expect(lastText()).toEqual(["thank you", ""]);
    expect(ends).toBe(1);
    expect(FakeRecognition.instances).toHaveLength(1);
  });

  it("begins a fresh transcript each time it is started", () => {
    const voiceIn = listener();
    voiceIn.start(handlers);
    FakeRecognition.latest.emitResults(["first part"]);
    voiceIn.stop();
    FakeRecognition.latest.emitEnd();

    voiceIn.start(handlers);
    FakeRecognition.latest.emitResults(["second part"]);
    expect(lastText()).toEqual(["second part", ""]);
  });

  it.each([
    ["not-allowed", "blocked"],
    ["service-not-allowed", "blocked"],
    ["audio-capture", "no-microphone"],
    ["network", "network"],
    ["language-not-supported", "failed"],
  ])("stops for good on the '%s' error and reports '%s'", (error, problem) => {
    const voiceIn = listener();
    voiceIn.start(handlers);
    const recogniser = FakeRecognition.latest;
    recogniser.emitResults(["some words"]);

    recogniser.emitError(error);
    recogniser.emitEnd();

    expect(problems).toEqual([problem]);
    expect(ends).toBe(1);
    expect(FakeRecognition.instances).toHaveLength(1); // no restart
    expect(lastText()).toEqual(["some words", ""]); // what was heard is kept
  });

  it("keeps listening after 'no-speech', and says that nothing was heard", () => {
    const voiceIn = listener();
    voiceIn.start(handlers);
    const first = FakeRecognition.latest;

    clock += 8_000;
    first.emitError("no-speech");
    first.emitEnd();

    expect(problems).toEqual(["no-speech"]);
    expect(ends).toBe(0);
    expect(FakeRecognition.instances).toHaveLength(2);
    expect(FakeRecognition.latest.started).toBe(1);
  });

  it("ignores the 'aborted' error", () => {
    const voiceIn = listener();
    voiceIn.start(handlers);
    FakeRecognition.latest.emitError("aborted");
    expect(problems).toEqual([]);
  });

  it("gives up instead of restarting for ever when the browser ends at once each time", () => {
    const voiceIn = listener();
    voiceIn.start(handlers);
    for (let i = 0; i < 10 && ends === 0; i += 1) {
      clock += 50;
      FakeRecognition.latest.emitEnd();
    }
    expect(FakeRecognition.instances.length).toBeLessThanOrEqual(4);
    expect(problems).toEqual(["failed"]);
    expect(ends).toBe(1);
  });

  it("does not give up when the restarts are ordinary pauses", () => {
    const voiceIn = listener();
    voiceIn.start(handlers);
    for (let i = 0; i < 6; i += 1) {
      clock += 7_000;
      FakeRecognition.latest.emitEnd();
    }
    expect(problems).toEqual([]);
    expect(FakeRecognition.instances).toHaveLength(7);
  });

  it("reports 'failed' when the browser refuses to start", () => {
    FakeRecognition.failNextStart = true;
    const voiceIn = listener();
    voiceIn.start(handlers);
    expect(problems).toEqual(["failed"]);
    expect(ends).toBe(1);
  });

  it("goes silent after abort: no restart and no more callbacks", () => {
    const voiceIn = listener();
    voiceIn.start(handlers);
    const recogniser = FakeRecognition.latest;
    recogniser.emitResults(["some words"]);
    const before = texts.length;

    voiceIn.abort();
    expect(recogniser.aborted).toBe(1);
    recogniser.emitResults(["some words", "late words"], 1);
    recogniser.emitError("aborted");
    recogniser.emitEnd();

    expect(texts).toHaveLength(before);
    expect(ends).toBe(0);
    expect(FakeRecognition.instances).toHaveLength(1);
  });

  it("does nothing when stop is called after listening has already ended", () => {
    const voiceIn = listener();
    voiceIn.start(handlers);
    FakeRecognition.latest.emitError("network");
    FakeRecognition.latest.emitEnd();
    expect(ends).toBe(1);
    voiceIn.stop();
    expect(ends).toBe(1); // already ended; nothing more to report
  });

  it("uses the real clock when none is given", () => {
    const spy = vi.spyOn(Date, "now");
    const voiceIn = createListener(fakeWindow({ recognition: "standard" }));
    voiceIn.start(handlers);
    expect(spy).toHaveBeenCalled();
    voiceIn.abort();
    spy.mockRestore();
  });
});

describe("the speaker with a natural-voice recording", () => {
  beforeEach(() => FakeAudio.reset());

  it("plays the recording instead of the browser's voice", () => {
    const synthesis = new FakeSynthesis([voice("India", "en-IN")]);
    const speaker = createSpeaker(fakeWindow({ synthesis, audio: true }));
    speaker.speak("Tell me about yourself.", "/voice/general-opener.mp3");
    expect(FakeAudio.made.map((audio) => audio.src)).toEqual(["/voice/general-opener.mp3"]);
    expect(synthesis.spoken).toHaveLength(0);
  });

  it("uses the browser's voice when the recording fails to load", () => {
    const synthesis = new FakeSynthesis([voice("India", "en-IN")]);
    const speaker = createSpeaker(fakeWindow({ synthesis, audio: true }));
    speaker.speak("Tell me about yourself.", "/voice/general-opener.mp3");
    FakeAudio.made[0]?.onerror?.();
    expect(synthesis.spoken.map((utterance) => utterance.text)).toEqual([
      "Tell me about yourself.",
    ]);
  });

  it("uses the browser's voice when the browser refuses to play the recording", async () => {
    FakeAudio.fail = "reject";
    const synthesis = new FakeSynthesis([voice("India", "en-IN")]);
    createSpeaker(fakeWindow({ synthesis, audio: true })).speak("Hello.", "/voice/x.mp3");
    await Promise.resolve();
    await Promise.resolve();
    expect(synthesis.spoken).toHaveLength(1);
  });

  it("uses the browser's voice when playing throws", () => {
    FakeAudio.fail = "throw";
    const synthesis = new FakeSynthesis([voice("India", "en-IN")]);
    createSpeaker(fakeWindow({ synthesis, audio: true })).speak("Hello.", "/voice/x.mp3");
    expect(synthesis.spoken).toHaveLength(1);
  });

  it("stays quiet when the recording was stopped before it began", async () => {
    FakeAudio.fail = "abort";
    const synthesis = new FakeSynthesis([voice("India", "en-IN")]);
    createSpeaker(fakeWindow({ synthesis, audio: true })).speak("Hello.", "/voice/x.mp3");
    await Promise.resolve();
    await Promise.resolve();
    expect(synthesis.spoken).toHaveLength(0);
  });

  it("stops the recording when cancelled or when something else is said", () => {
    const synthesis = new FakeSynthesis([voice("India", "en-IN")]);
    const speaker = createSpeaker(fakeWindow({ synthesis, audio: true }));
    speaker.speak("First.", "/voice/a.mp3");
    speaker.speak("A follow-up with no recording.");
    expect(FakeAudio.made[0]?.paused).toBe(true);
    expect(synthesis.spoken.map((utterance) => utterance.text)).toEqual([
      "A follow-up with no recording.",
    ]);
    speaker.speak("Next.", "/voice/b.mp3");
    speaker.cancel();
    expect(FakeAudio.made[1]?.paused).toBe(true);
  });

  it("does not fall back to the browser's voice for a recording that was replaced", () => {
    const synthesis = new FakeSynthesis([voice("India", "en-IN")]);
    const speaker = createSpeaker(fakeWindow({ synthesis, audio: true }));
    speaker.speak("First.", "/voice/a.mp3");
    const first = FakeAudio.made[0];
    const failLate = first?.onerror;
    speaker.speak("Second.", "/voice/b.mp3");
    failLate?.();
    expect(synthesis.spoken).toHaveLength(0);
  });

  it("can speak with recordings alone, where the browser has no voice of its own", () => {
    const speaker = createSpeaker(fakeWindow({ audio: true }));
    expect(speaker.supported).toBe(true);
    speaker.speak("Hello.", "/voice/x.mp3");
    expect(FakeAudio.made).toHaveLength(1);
  });
});
