import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { fillRole, QUESTIONS } from "./questions";
import { TAILORED } from "./tailored";
import { LIVE_LINES } from "@/lib/live/lines";
import { recordingFor } from "./useInterview";
import { VOICE_CLIPS } from "./voice-clips";

describe("natural-voice recordings", () => {
  it.each([...QUESTIONS, ...TAILORED].map((question) => [question.id, question] as const))(
    "%s has a recording that says the question as written",
    (id, question) => {
      // If this fails, the question's words changed: re-record with scripts/record-voice.py.
      expect(VOICE_CLIPS[id]).toBe(fillRole(question.text, ""));
      const file = resolve(__dirname, "../../../public/voice", `${id}.mp3`);
      expect(existsSync(file)).toBe(true);
      expect(statSync(file).size).toBeGreaterThan(5_000);
      expect(recordingFor(id)).toBe(`/voice/${id}.mp3`);
    },
  );

  it.each(Object.entries(LIVE_LINES))(
    "%s is recorded as the live interviewer says it",
    (id, text) => {
      expect(VOICE_CLIPS[id]).toBe(text);
      const file = resolve(__dirname, "../../../public/voice", `${id}.mp3`);
      expect(statSync(file).size).toBeGreaterThan(2_000);
    },
  );

  it("has no recording for anything that is not a question", () => {
    expect(recordingFor("toString")).toBeUndefined();
    expect(recordingFor("made-up-question")).toBeUndefined();
  });
});
