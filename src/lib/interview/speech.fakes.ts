/**
 * Stand-ins for the browser's speech features, for tests only.
 * They let a test play back exactly what a browser would send, including its quirks.
 */

import type {
  ListenHandlers,
  RecognitionErrorEventLike,
  RecognitionEventLike,
  RecognitionLike,
  SpeechWindow,
  UtteranceLike,
  VoiceLike,
} from "./speech";

export class FakeRecognition implements RecognitionLike {
  /** Every recogniser created since the last `reset`, oldest first. */
  static instances: FakeRecognition[] = [];
  /** Set to make the next `start()` throw, as a browser does when it cannot start. */
  static failNextStart = false;

  static reset() {
    FakeRecognition.instances = [];
    FakeRecognition.failNextStart = false;
  }

  static get latest(): FakeRecognition {
    const latest = FakeRecognition.instances.at(-1);
    if (!latest) throw new Error("no recogniser has been created");
    return latest;
  }

  lang = "";
  continuous = false;
  interimResults = false;
  onresult: ((event: RecognitionEventLike) => void) | null = null;
  onerror: ((event: RecognitionErrorEventLike) => void) | null = null;
  onend: (() => void) | null = null;

  started = 0;
  stopped = 0;
  aborted = 0;

  constructor() {
    FakeRecognition.instances.push(this);
  }

  start() {
    if (FakeRecognition.failNextStart) {
      FakeRecognition.failNextStart = false;
      throw new Error("InvalidStateError");
    }
    this.started += 1;
  }

  stop() {
    this.stopped += 1;
  }

  abort() {
    this.aborted += 1;
  }

  /**
   * Sends a result event. `results` is the browser's whole list for this recogniser so far;
   * a string is a final result, and `{ interim }` is one still being worked out.
   */
  emitResults(results: (string | { interim: string })[], resultIndex = 0) {
    const list = results.map((result) =>
      typeof result === "string"
        ? Object.assign([{ transcript: result }], { isFinal: true })
        : Object.assign([{ transcript: result.interim }], { isFinal: false }),
    );
    this.onresult?.({ resultIndex, results: list });
  }

  emitError(error: string) {
    this.onerror?.({ error });
  }

  emitEnd() {
    this.onend?.();
  }
}

export class FakeUtterance implements UtteranceLike {
  lang = "";
  voice: VoiceLike | null = null;
  rate = 1;
  constructor(public text: string) {}
}

export class FakeSynthesis {
  spoken: FakeUtterance[] = [];
  cancelled = 0;
  voiceLookups = 0;
  /** True from `speak` until `cancel`, like a browser that is still talking. */
  speaking = false;
  pending = false;
  constructor(public voices: VoiceLike[] = []) {}
  getVoices() {
    this.voiceLookups += 1;
    return this.voices;
  }
  speak(utterance: UtteranceLike) {
    this.spoken.push(utterance as FakeUtterance);
    this.speaking = true;
  }
  cancel() {
    this.cancelled += 1;
    this.speaking = false;
  }
}

/** A pretend audio element. `fail` decides how playing goes wrong, if it does. */
export class FakeAudio {
  static made: FakeAudio[] = [];
  static fail: "none" | "reject" | "abort" | "throw" = "none";
  onerror: (() => void) | null = null;
  paused = false;
  constructor(public src: string) {
    FakeAudio.made.push(this);
  }
  play(): Promise<void> {
    if (FakeAudio.fail === "throw") throw new Error("cannot play");
    if (FakeAudio.fail === "reject") return Promise.reject(new Error("NotAllowedError"));
    if (FakeAudio.fail === "abort")
      return Promise.reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
  static reset() {
    FakeAudio.made = [];
    FakeAudio.fail = "none";
  }
}

/** A pretend browser window with speech features switched on or off. */
export function fakeWindow(
  options: {
    synthesis?: FakeSynthesis;
    recognition?: "standard" | "webkit" | "none";
    audio?: boolean;
  } = {},
): SpeechWindow {
  const win: SpeechWindow = {};
  if (options.audio) win.Audio = FakeAudio;
  if (options.synthesis) {
    win.speechSynthesis = options.synthesis;
    win.SpeechSynthesisUtterance = FakeUtterance;
  }
  if (options.recognition === "standard") win.SpeechRecognition = FakeRecognition;
  if (options.recognition === "webkit") win.webkitSpeechRecognition = FakeRecognition;
  return win;
}

/**
 * Stand-ins for everything the interview needs from the browser: a speaker and a listener
 * that only write down what they were asked to do, a clock the test moves by hand, and a
 * fixed random source.
 */
export function fakeInterviewAdapters(options: { canListen?: boolean; canSpeak?: boolean } = {}) {
  const speaker = {
    supported: options.canSpeak ?? true,
    said: [] as string[],
    /** The recording given with each thing said, or `undefined` when there was none. */
    recordings: [] as (string | undefined)[],
    cancelled: 0,
    speak(text: string, recording?: string) {
      this.said.push(text);
      this.recordings.push(recording);
    },
    cancel() {
      this.cancelled += 1;
    },
  };
  const listener = {
    supported: options.canListen ?? true,
    handlers: null as ListenHandlers | null,
    starts: 0,
    stops: 0,
    aborts: 0,
    start(handlers: ListenHandlers) {
      this.handlers = handlers;
      this.starts += 1;
    },
    stop() {
      this.stops += 1;
    },
    abort() {
      this.aborts += 1;
      this.handlers = null;
    },
  };
  const clock = { ms: 50_000 };
  return {
    speaker,
    listener,
    clock,
    adapters: { speaker, listener, now: () => clock.ms, rng: () => 0.42 },
  };
}
