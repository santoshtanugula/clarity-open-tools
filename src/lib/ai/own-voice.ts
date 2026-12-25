/**
 * Hearing and speaking for the live interview, through the person's own OpenRouter account.
 *
 * Runs in the person's browser with their key, like own-client.ts: nothing passes through
 * this site. These two models cost money (a small part of a US cent for a call), so they are
 * used only when the person switched the live voice on. They are never swapped for others.
 */
import { DEFAULT_BASE_URL } from "./openrouter";

/** The same voice as the recorded questions, so an AI's own words sound like the same person. */
export const SPEAK_MODEL = "hexgrad/kokoro-82m";
export const SPEAK_VOICE = "af_heart";
export const HEAR_MODEL = "openai/whisper-large-v3-turbo";

/** US dollars, from OpenRouter's pages on 23 and 24 Dec 2026. The dearer provider of each. */
const SPEAK_PER_CHARACTER = 4 / 1_000_000;
const HEAR_PER_SECOND = 0.000011;

const HEAR_TIMEOUT_MS = 12_000;
const SPEAK_TIMEOUT_MS = 6_000;

/**
 * "credit": the account has none, or owes some. "key": the key is no longer accepted.
 * "none": no private provider offers it. "failed": anything else, worth another try.
 */
export type VoiceProblem = "credit" | "key" | "none" | "failed";
export type VoiceResult<T> = { ok: true; value: T } | { ok: false; problem: VoiceProblem };

const problemFor = (status: number): VoiceProblem =>
  status === 402 ? "credit" : status === 401 ? "key" : status === 404 ? "none" : "failed";

async function post<T>(
  path: string,
  key: string,
  body: object,
  timeoutMs: number,
  read: (response: Response) => Promise<T>,
  fetchImpl: typeof fetch,
): Promise<VoiceResult<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(`${DEFAULT_BASE_URL}${path}`, {
      method: "POST",
      signal: controller.signal,
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, provider: { data_collection: "deny" } }),
    });
    if (!response.ok) return { ok: false, problem: problemFor(response.status) };
    return { ok: true, value: await read(response) };
  } catch {
    return { ok: false, problem: "failed" };
  } finally {
    clearTimeout(timer);
  }
}

const browserFetch: typeof fetch = (input, init) => fetch(input, init);

/** Turns a stretch of speech, as a base64 WAV file, into words. */
export function hear(key: string, wav: string, fetchImpl = browserFetch) {
  return post(
    "/audio/transcriptions",
    key,
    {
      model: HEAR_MODEL,
      input_audio: { data: wav, format: "wav" },
      language: "en",
      temperature: 0,
    },
    HEAR_TIMEOUT_MS,
    async (response) => {
      const { text } = (await response.json()) as { text?: unknown };
      if (typeof text !== "string") throw new Error("no text");
      return text.replace(/\s+/g, " ").trim();
    },
    fetchImpl,
  );
}

/** Says a line in the interviewer's voice, as an MP3 file. */
export function speak(key: string, text: string, fetchImpl = browserFetch) {
  return post(
    "/audio/speech",
    key,
    { model: SPEAK_MODEL, voice: SPEAK_VOICE, input: text, response_format: "mp3", speed: 0.95 },
    SPEAK_TIMEOUT_MS,
    async (response) => {
      const audio = await response.blob();
      if (audio.size < 500 || /json|text/.test(audio.type)) throw new Error("no audio");
      return audio;
    },
    fetchImpl,
  );
}

/**
 * What a call is likely to cost, in US cents, on the careful side. About half of a call is
 * the person speaking, and she thinks a little over once a minute, sometimes twice.
 */
export function callCents(
  minutes: number,
  model: { readPrice: number; writePrice: number } | null,
): number {
  const voice = minutes * 60 * HEAR_PER_SECOND + minutes * 250 * SPEAK_PER_CHARACTER;
  const thinking = model ? minutes * 2 * (1_600 * model.readPrice + 250 * model.writePrice) : 0;
  return 100 * (voice + thinking);
}
