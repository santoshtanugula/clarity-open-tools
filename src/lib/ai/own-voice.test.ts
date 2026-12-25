import { describe, expect, it, vi } from "vitest";

import { TOP_PICKS } from "./models";
import { callCents, hear, HEAR_MODEL, speak, SPEAK_MODEL } from "./own-voice";

const KEY = "sk-or-v1-madeupkey";
const answer = (response: Response) => vi.fn<typeof fetch>(async () => response);

describe("hearing and speaking with the person's own account", () => {
  it("sends the sound to OpenRouter only, and asks for private providers", async () => {
    const fetchImpl = answer(Response.json({ text: " I led  a team. " }));
    expect(await hear(KEY, "UklGRg==", fetchImpl)).toEqual({ ok: true, value: "I led a team." });
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toBe("https://openrouter.ai/api/v1/audio/transcriptions");
    expect(JSON.parse(String(init?.body))).toMatchObject({
      model: HEAR_MODEL,
      input_audio: { data: "UklGRg==", format: "wav" },
      provider: { data_collection: "deny" },
    });
  });
  it("returns the spoken line as sound", async () => {
    const mp3 = new Response(new Uint8Array(2_000), { headers: { "Content-Type": "audio/mpeg" } });
    const fetchImpl = answer(mp3);
    const result = await speak(KEY, "And what came of it?", fetchImpl);
    expect(result.ok && result.value.size).toBe(2_000);
    expect(JSON.parse(String(fetchImpl.mock.calls[0]![1]?.body))).toMatchObject({
      model: SPEAK_MODEL,
      provider: { data_collection: "deny" },
    });
  });
  it.each([
    [402, "credit"],
    [401, "key"],
    [404, "none"],
    [500, "failed"],
  ])("a %i is a problem with: %s", async (status, problem) => {
    expect(await hear(KEY, "", answer(new Response("{}", { status })))).toEqual({
      ok: false,
      problem,
    });
  });
  it("does not play an error as if it were sound", async () => {
    expect(await speak(KEY, "Hi", answer(Response.json({ error: "x".repeat(900) })))).toEqual({
      ok: false,
      problem: "failed",
    });
  });
});

describe("callCents", () => {
  it("costs more with a longer call and a dearer model", () => {
    const [cheap, , , dear] = TOP_PICKS;
    expect(callCents(5, null)).toBeLessThan(1);
    expect(callCents(12, cheap!)).toBeLessThan(callCents(12, dear!));
    expect(callCents(25, dear!)).toBeGreaterThan(callCents(5, dear!));
  });
});
