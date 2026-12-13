// The pages are rendered on the server first, where there is no `window`.
// These tests take `window` away to prove the speech code is safe there.

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { canListen, canSpeak, createListener, createSpeaker } from "./speech";

describe("speech on the server", () => {
  // On the server the name `window` does not exist at all, so reading it throws. Setting it
  // to `undefined` would not show that, so it is removed outright and put back afterwards.
  const realWindow = globalThis.window;

  beforeEach(() => {
    Reflect.deleteProperty(globalThis, "window");
  });

  afterEach(() => {
    globalThis.window = realWindow;
  });

  it("really has no window in this test", () => {
    expect(typeof window).toBe("undefined");
    expect(() => window).toThrow(ReferenceError);
  });

  it("reports that it can neither speak nor listen", () => {
    expect(canSpeak()).toBe(false);
    expect(canListen()).toBe(false);
  });

  it("gives a speaker and a listener that do nothing", () => {
    const speaker = createSpeaker();
    const listener = createListener();
    expect(speaker.supported).toBe(false);
    expect(listener.supported).toBe(false);
    expect(() => {
      speaker.speak("Hello.");
      speaker.cancel();
      listener.start({ onText: () => {}, onProblem: () => {}, onEnd: () => {} });
      listener.stop();
      listener.abort();
    }).not.toThrow();
  });
});
