/**
 * Listening during a live call. Two ways, with the same shape for the call:
 *
 *   - browserEars: the browser's own speech-to-text. Free. Works in Chrome and Edge, and in
 *     Safari. It does not open the microphone itself, because on Android only one thing on a
 *     page can listen at a time.
 *   - ownEars: the microphone, cut into stretches of speech that go to the person's own
 *     OpenRouter account to be written down. Works in any browser with a microphone.
 *
 * The sound is never stored, and never sent to this site.
 */
import {
  createListener,
  type ListenHandlers,
  type Listener,
  type ListenProblem,
} from "@/lib/interview/speech";
import type { VoiceProblem, VoiceResult } from "@/lib/ai/own-voice";

import { base64Of, HEAR_RATE, levelOf, toHearRate, wavOf } from "./sound";
import { createGate, withoutEcho } from "./turns";

export interface Heard {
  /** Words since the last `mark()`. */
  words: string;
  /** Words still being worked out. Shown, never kept. */
  interim: string;
  /** True while the person seems to be speaking. */
  talking: boolean;
  /** When they were last heard, or null when not since the last `mark()`. */
  lastVoiceAt: number | null;
  /** When they were first heard since the last `mark()`. */
  firstVoiceAt: number | null;
  /** Stretches of speech whose words have not come back yet. */
  pending: number;
}

export type EarProblem = "blocked" | "no-microphone" | "failed" | "network" | VoiceProblem;
/** "missed": the last words were lost, and it is listening again. Anything else has ended it. */
export type LaterProblem = EarProblem | "missed";

export interface Ears {
  kind: "browser" | "own";
  /** How far behind the sound its words are, which the pauses allow for. */
  lagMs: number;
  /** False when "um" and "uh" are left out of the words, so they cannot be counted. */
  hearsFillers: boolean;
  /** Asks for the microphone. Resolves to null when it is listening. */
  open(onProblem: (problem: LaterProblem) => void): Promise<EarProblem | null>;
  /** Forgets what was heard so far. */
  mark(): void;
  /** What she is saying now, or null. Her own voice is then not taken for the person's. */
  saying(line: string | null): void;
  heard(): Heard;
  /** How loud the person is now, 0 to 1. Null when it cannot be measured. */
  level(): number | null;
  mute(muted: boolean): void;
  close(): void;
}

const NOTHING: Heard = {
  words: "",
  interim: "",
  talking: false,
  lastVoiceAt: null,
  firstVoiceAt: null,
  pending: 0,
};

const tokens = (text: string) => text.split(/\s+/).filter(Boolean);

// ── The browser's own speech-to-text ────────────────────────────────────────────

/** With no new words for this long, the person is taken to have stopped. */
const TALKING_MS = 700;
/** The end of her line can still be written down for this long after she has said it. */
const TAIL_MS = 1_200;
/** After a dropped connection it listens again, once in this long. More often is no use. */
const RETRY_AFTER_MS = 30_000;
const RETRY_WAIT_MS = 500;

export function browserEars(
  listener: Listener = createListener(),
  now: () => number = Date.now,
): Ears {
  let finals = "";
  let guess = "";
  let marked = 0;
  /** Everything she has said since the last `mark()`: her words arrive late as well. */
  let hers = "";
  let ended: { at: number; line: string } | null = null;
  let first: number | null = null;
  let last: number | null = null;
  let muted = false;
  let before = "";
  /** What the browser has written since it last started, before anything is left out. */
  let raw = { finals: [] as string[], guess: [] as string[] };
  /** Words from before it last started or was muted, and how many of `raw` to leave out. */
  let base = "";
  let skip = 0;
  let restarting: ReturnType<typeof setTimeout> | null = null;
  let retriedAt = -Infinity;
  let closed = false;

  const all = () => tokens([finals, guess].filter(Boolean).join(" "));
  const since = (list: string[]) => {
    const text = list.slice(marked).join(" ");
    return hers ? withoutEcho(text, hers) : text;
  };

  /** Keeps the words so far as they are, whatever the browser writes next. */
  const freeze = () => {
    base = all().join(" ");
    finals = base;
    guess = "";
  };

  return {
    kind: "browser",
    lagMs: 300,
    hearsFillers: true,
    open(onProblem) {
      if (!listener.supported) return Promise.resolve("failed");
      return new Promise((resolve) => {
        let opened = false;
        const settle = (problem: EarProblem | null) => {
          if (opened) {
            if (problem) onProblem(problem);
            return;
          }
          opened = true;
          resolve(problem);
        };
        // The browser says when listening goes wrong, and nothing when it goes right. A
        // refusal comes at once; a person reading the question takes longer.
        const waiting = setTimeout(() => settle(null), 1_200);
        const start = () => listener.start(handlers);
        const handlers: ListenHandlers = {
          onText(finalText, interimText) {
            if (restarting) return;
            raw = { finals: tokens(finalText), guess: tokens(interimText) };
            if (muted) return;
            finals = [base, ...raw.finals.slice(skip)].filter(Boolean).join(" ");
            guess = raw.guess.slice(Math.max(0, skip - raw.finals.length)).join(" ");
            if (ended && !hers && now() - ended.at < TAIL_MS) {
              const late = all().slice(marked).join(" ");
              if (!withoutEcho(late, ended.line)) marked = all().length;
            }
            const text = since(all());
            if (text && text !== before) {
              first ??= now();
              last = now();
            }
            before = text;
            if (finalText || interimText) settle(null);
          },
          onProblem(problem: ListenProblem) {
            if (problem === "no-speech") return;
            clearTimeout(waiting);
            const dropped = problem === "network" || problem === "failed";
            if (opened && !closed && dropped && now() - retriedAt > RETRY_AFTER_MS) {
              retriedAt = now();
              freeze();
              raw = { finals: [], guess: [] };
              skip = 0;
              restarting = setTimeout(() => {
                restarting = null;
                start();
              }, RETRY_WAIT_MS);
              onProblem("missed");
              return;
            }
            settle(problem);
          },
          onEnd() {},
        };
        start();
      });
    },
    mark() {
      marked = all().length;
      hers = "";
      first = null;
      last = null;
      before = "";
    },
    saying(next) {
      if (next !== null) hers = `${hers} ${next}`.trim();
      else ended = { at: now(), line: hers };
    },
    heard() {
      const kept = since(tokens(finals));
      const whole = since(all());
      return {
        ...NOTHING,
        words: kept,
        interim: whole.startsWith(kept) ? whole.slice(kept.length).trim() : whole,
        talking: last !== null && now() - last < TALKING_MS,
        firstVoiceAt: first,
        lastVoiceAt: last,
      };
    },
    level: () => null,
    mute(next) {
      if (next === muted) return;
      if (next) freeze();
      // The browser went on writing. What was said while muted is left out.
      else skip = raw.finals.length + raw.guess.length;
      muted = next;
    },
    close() {
      closed = true;
      if (restarting) clearTimeout(restarting);
      listener.abort();
    },
  };
}

// ── The microphone, written down by the person's own account ────────────────────

/** Sound kept from before speech was noticed, so the first word is whole. */
const BEFORE_BLOCKS = 7;
/** A stretch this long is sent on its own, so that a long answer is ready soon after it ends. */
const LONG_MS = 20_000;
/** Shorter than this is a knock or a cough. */
const SHORT_MS = 200;
/** What this kind of speech-to-text writes when it hears only a noise. */
const FROM_NOISE = /^(?:thank(?:s| you)(?: for watching| very much)?|you|bye(?:-bye)?|so)[.!]?$/i;

export interface Mic {
  /** Starts handing over blocks of sound. */
  start(onBlock: (block: Float32Array, rate: number) => void): Promise<void>;
  stop(): void;
}

export function browserMic(): Mic {
  let stream: MediaStream | null = null;
  let context: AudioContext | null = null;
  let stopped = false;
  return {
    async start(onBlock) {
      const devices = navigator.mediaDevices as MediaDevices | undefined;
      if (!devices?.getUserMedia) throw new DOMException("no microphone", "NotFoundError");
      stream = await devices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      context = new AudioContext();
      await context.audioWorklet.addModule("/live-mic.js");
      if (stopped) {
        this.stop();
        return;
      }
      await context.resume();
      const node = new AudioWorkletNode(context, "live-mic", { numberOfOutputs: 0 });
      const { sampleRate } = context;
      node.port.onmessage = (event: MessageEvent<Float32Array>) => onBlock(event.data, sampleRate);
      context.createMediaStreamSource(stream).connect(node);
    },
    stop() {
      stopped = true;
      for (const track of stream?.getTracks() ?? []) track.stop();
      stream = null;
      void context?.close().catch(() => {});
      context = null;
    },
  };
}

export function ownEars(
  write: (wav: string) => Promise<VoiceResult<string>>,
  mic: Mic = browserMic(),
  now: () => number = Date.now,
): Ears {
  const gate = createGate();
  let onProblem: (problem: LaterProblem) => void = () => {};
  let speaking = false;
  /** What she said last. The end of it can still be in the room when she has finished. */
  let line = "";
  let overHer = false;
  let muted = false;
  let closed = false;
  let level = 0;
  /** Goes up with every `mark()`, so words of an older stretch are dropped. */
  let turn = 0;
  let parts: (string | null)[] = [];
  let first: number | null = null;
  let last: number | null = null;
  let recent: Float32Array[] = [];
  let stretch: Float32Array[] | null = null;
  let stretchMs = 0;
  let voicedMs = 0;

  const send = (blocks: Float32Array[], voiced: number) => {
    const thisTurn = turn;
    const echoOf = overHer ? line : "";
    const at = parts.length;
    parts.push(null);
    const wav = base64Of(wavOf(blocks, HEAR_RATE));
    const attempt = async () => {
      let result = await write(wav);
      if (!result.ok && result.problem === "failed" && !closed) result = await write(wav);
      if (closed) return;
      if (thisTurn === turn) {
        const text = result.ok ? withoutEcho(result.value, echoOf) : "";
        parts[at] = voiced < 1_000 && FROM_NOISE.test(text) ? "" : text;
      }
      if (!result.ok) onProblem(result.problem === "failed" ? "missed" : result.problem);
    };
    void attempt();
  };

  const finish = () => {
    if (stretch && voicedMs >= SHORT_MS) send(stretch, voicedMs);
    stretch = null;
  };

  const onBlock = (raw: Float32Array, rate: number) => {
    if (closed) return;
    const ms = (raw.length / rate) * 1_000;
    const loudness = levelOf(raw);
    level = muted ? 0 : loudness;
    if (muted) return;
    const block = toHearRate(raw, rate);
    const change = gate.push(loudness, ms, speaking);
    if (change === "start") {
      overHer = speaking;
      stretch = [...recent];
      stretchMs = 0;
      voicedMs = 0;
    }
    if (stretch) {
      stretch.push(block);
      stretchMs += ms;
      if (gate.talking) {
        voicedMs += ms;
        first ??= now();
        last = now();
      }
      if (change === "end") finish();
      else if (stretchMs >= LONG_MS) {
        send(stretch, voicedMs);
        stretch = [];
        stretchMs = 0;
        voicedMs = 0;
      }
    }
    recent = [...recent.slice(1 - BEFORE_BLOCKS), block];
  };

  return {
    kind: "own",
    lagMs: 0,
    hearsFillers: false,
    async open(handler) {
      onProblem = handler;
      try {
        await mic.start(onBlock);
        return null;
      } catch (error) {
        mic.stop();
        const name = (error as { name?: string } | null)?.name;
        if (name === "NotAllowedError" || name === "SecurityError") return "blocked";
        return name === "NotFoundError" || name === "NotReadableError" ? "no-microphone" : "failed";
      }
    },
    mark() {
      turn += 1;
      parts = [];
      first = null;
      last = null;
      stretch = null;
    },
    saying(next) {
      speaking = next !== null;
      if (next !== null) line = next;
    },
    heard: () => ({
      words: parts.filter(Boolean).join(" "),
      interim: "",
      talking: gate.talking && stretch !== null,
      firstVoiceAt: first,
      lastVoiceAt: last,
      pending: parts.filter((part) => part === null).length,
    }),
    level: () => level,
    mute(next) {
      if (next) finish();
      muted = next;
    },
    close() {
      closed = true;
      mic.stop();
    },
  };
}
