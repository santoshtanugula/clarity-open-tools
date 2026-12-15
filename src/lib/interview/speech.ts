/**
 * Voice for the Mock Interview tool, using only what the browser has built in:
 * `speechSynthesis` to say the question aloud and `SpeechRecognition` to turn the answer
 * into text. Nothing is recorded, stored or sent anywhere by this code.
 *
 * Pages are rendered on the server first, where there is no `window`. Nothing in this file
 * touches the browser when the file is loaded; every function looks for `window` only when
 * it is called, and reports "not supported" when there is none.
 */

// ── The small part of the browser that this file needs ──────────────────────────

export interface VoiceLike {
  name: string;
  lang: string;
}

export interface UtteranceLike {
  text: string;
  lang: string;
  voice: VoiceLike | null;
  rate: number;
}

export interface SynthesisLike {
  readonly speaking?: boolean;
  readonly pending?: boolean;
  getVoices(): VoiceLike[];
  speak(utterance: UtteranceLike): void;
  cancel(): void;
}

export interface RecognitionResultLike {
  readonly isFinal: boolean;
  readonly [index: number]: { readonly transcript: string } | undefined;
}

export interface RecognitionEventLike {
  readonly resultIndex: number;
  readonly results: ArrayLike<RecognitionResultLike>;
}

export interface RecognitionErrorEventLike {
  readonly error: string;
}

export interface RecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEventLike) => void) | null;
  onerror: ((event: RecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

/** The small part of an HTML audio element that this file needs. */
export interface AudioLike {
  onerror: (() => void) | null;
  play(): Promise<void> | void;
  pause(): void;
}

export interface SpeechWindow {
  Audio?: new (src: string) => AudioLike;
  speechSynthesis?: SynthesisLike;
  SpeechSynthesisUtterance?: new (text: string) => UtteranceLike;
  SpeechRecognition?: new () => RecognitionLike;
  webkitSpeechRecognition?: new () => RecognitionLike;
}

/** The browser window, or `undefined` on the server. */
function browserWindow(): SpeechWindow | undefined {
  return typeof window === "undefined" ? undefined : (window as unknown as SpeechWindow);
}

function recognitionConstructor(win: SpeechWindow | undefined) {
  return win?.SpeechRecognition ?? win?.webkitSpeechRecognition;
}

// ── Feature detection ───────────────────────────────────────────────────────────

/** Can this browser say text aloud, with its own voice or a recording? Always false on the server. */
export function canSpeak(win: SpeechWindow | undefined = browserWindow()): boolean {
  return Boolean((win?.speechSynthesis && win.SpeechSynthesisUtterance) || win?.Audio);
}

/** Can this browser turn speech into text? Always false on the server. */
export function canListen(win: SpeechWindow | undefined = browserWindow()): boolean {
  return Boolean(recognitionConstructor(win));
}

// ── Speaking the question ───────────────────────────────────────────────────────

const INDIAN_ENGLISH = "en-IN";

/** Voices that sound clearly better: Edge's online voices, and Apple's downloaded ones. */
const NATURAL = /\b(natural|neural|premium|enhanced|online)\b/i;
/** Chrome's own voices, which sound better than most voices built into the system. */
const GOOGLE = /^google\b/i;
/**
 * Apple's joke and robot voices, and its older Eloquence voices. They are English, so a
 * plain "first English voice" rule can land on one of them.
 */
const NOVELTY =
  /^(albert|bad news|bahh|bells|boing|bubbles|cellos|fred|good news|jester|junior|kathy|organ|ralph|superstar|trinoids|whisper|wobble|zarvox|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i;

function voiceScore(voice: VoiceLike, lang: string): number {
  const quality = NOVELTY.test(voice.name)
    ? 0
    : NATURAL.test(voice.name)
      ? 3
      : GOOGLE.test(voice.name)
        ? 2
        : 1;
  const accent = lang === "en-in" ? 2 : lang === "en-gb" || lang === "en-us" ? 1 : 0;
  return quality * 10 + accent;
}

/**
 * Chooses the most natural-sounding English voice the device has: a natural or downloaded
 * voice first, then Chrome's Google voices, then the rest, never a novelty voice while there
 * is another. Within each kind, English (India) comes first. Ties keep the browser's order.
 */
export function pickVoice(voices: readonly VoiceLike[]): VoiceLike | null {
  let best: VoiceLike | null = null;
  let bestScore = -1;
  for (const voice of voices) {
    const lang = voice.lang.replace("_", "-").toLowerCase();
    if (lang !== "en" && !lang.startsWith("en-")) continue;
    const score = voiceScore(voice, lang);
    if (score > bestScore) {
      best = voice;
      bestScore = score;
    }
  }
  return best;
}

export interface Speaker {
  readonly supported: boolean;
  /**
   * Says the text aloud, stopping anything it was already saying. When `recording` is given
   * (the address of a natural-voice recording of the same words), that is played instead,
   * and the browser's own voice is used only if the recording cannot play.
   */
  speak(text: string, recording?: string): void;
  /** Stops speaking. */
  cancel(): void;
}

export function createSpeaker(win: SpeechWindow | undefined = browserWindow()): Speaker {
  const synthesis = win?.speechSynthesis;
  const Utterance = win?.SpeechSynthesisUtterance;
  const Player = win?.Audio;
  const canSynthesise = Boolean(synthesis && Utterance);
  if (!canSynthesise && !Player) {
    return { supported: false, speak: () => {}, cancel: () => {} };
  }
  if (synthesis) {
    try {
      // Browsers load their voices in the background. Asking now means they are usually
      // ready by the time the first question is spoken.
      synthesis.getVoices();
    } catch {
      // The voices will be looked up again when speaking.
    }
  }

  /** The recording playing now, if any. */
  let playing: AudioLike | null = null;

  const stopRecording = () => {
    const audio = playing;
    playing = null;
    if (!audio) return;
    audio.onerror = null;
    try {
      audio.pause();
    } catch {
      // It had already stopped.
    }
  };

  const synthesise = (text: string) => {
    if (!synthesis || !Utterance) return;
    try {
      // Only interrupt when something is being said: in some browsers a cancel straight
      // before speaking can swallow the new sentence.
      if (synthesis.speaking !== false || synthesis.pending === true) synthesis.cancel();
      const utterance = new Utterance(text);
      // Voices can load a moment after the page does, so look each time.
      const voice = pickVoice(synthesis.getVoices());
      if (voice) utterance.voice = voice;
      // The chosen voice's own language: some Android browsers pick the voice by language
      // and would ignore the choice otherwise.
      utterance.lang = voice?.lang.replace("_", "-") ?? INDIAN_ENGLISH;
      synthesis.speak(utterance);
    } catch {
      // Hearing the question is a help, not a need: the question is always on screen.
    }
  };

  const playRecording = (text: string, recording: string) => {
    if (synthesis && (synthesis.speaking !== false || synthesis.pending === true)) {
      try {
        synthesis.cancel();
      } catch {
        // Nothing to stop.
      }
    }
    let audio: AudioLike;
    try {
      audio = new Player!(recording);
    } catch {
      synthesise(text);
      return;
    }
    playing = audio;
    // If the recording cannot load or play (offline, blocked), say it with the browser's
    // own voice instead, unless something else has been asked for since.
    const fallBack = () => {
      if (playing !== audio) return;
      playing = null;
      synthesise(text);
    };
    audio.onerror = fallBack;
    try {
      const started = audio.play();
      if (started && typeof started.catch === "function") {
        started.catch((error: unknown) => {
          // A pause before the recording started is not a failure.
          if ((error as { name?: string } | null)?.name === "AbortError") return;
          fallBack();
        });
      }
    } catch {
      fallBack();
    }
  };

  return {
    supported: true,
    speak(text, recording) {
      stopRecording();
      if (recording && Player) playRecording(text, recording);
      else synthesise(text);
    },
    cancel() {
      stopRecording();
      try {
        synthesis?.cancel();
      } catch {
        // Nothing to stop.
      }
    },
  };
}

// ── Listening to the answer ─────────────────────────────────────────────────────

/**
 * What can go wrong while listening.
 * "no-speech" is a gentle warning: listening carries on. Every other problem means voice
 * has stopped and the person should type instead.
 */
export type ListenProblem = "blocked" | "no-microphone" | "network" | "failed" | "no-speech";

export interface ListenHandlers {
  /**
   * Called whenever the transcript changes. `finalText` is everything the browser has
   * settled on since `start`; `interimText` is its current guess at the words still being
   * spoken, to show live but not to keep.
   */
  onText(finalText: string, interimText: string): void;
  onProblem(problem: ListenProblem): void;
  /** Called once listening has completely stopped, after `stop` or after a problem. */
  onEnd(): void;
}

export interface Listener {
  readonly supported: boolean;
  /** Starts listening, with a fresh transcript. */
  start(handlers: ListenHandlers): void;
  /** The person is done: let the browser finish its last words, then end. */
  stop(): void;
  /** Stop at once and send nothing more. For leaving the page or moving on. */
  abort(): void;
}

/** A recogniser that ends this soon after starting, having heard nothing, has failed. */
const QUICK_END_MS = 1_000;
const QUICK_ENDS_BEFORE_GIVING_UP = 3;

const tidy = (text: string) => text.replace(/\s+/g, " ").trim();

/**
 * Joins final results into one transcript.
 * Some Android phones send final results that each restate the one before ("I led",
 * "I led the team"). When a result begins with the whole of the previous one, the previous
 * one is dropped so that the words are not doubled.
 */
function joinFinals(finals: readonly (string | undefined)[]): string {
  const kept: string[] = [];
  for (const entry of finals) {
    const text = tidy(entry ?? "");
    if (!text) continue;
    const previous = kept[kept.length - 1];
    if (previous !== undefined) {
      const restated = `${text.toLowerCase()} `.startsWith(`${previous.toLowerCase()} `);
      if (restated) kept.pop();
    }
    kept.push(text);
  }
  return kept.join(" ");
}

export function createListener(
  win: SpeechWindow | undefined = browserWindow(),
  now: () => number = Date.now,
): Listener {
  const Recognition = recognitionConstructor(win);
  if (!Recognition) {
    return { supported: false, start: () => {}, stop: () => {}, abort: () => {} };
  }

  let handlers: ListenHandlers | null = null;
  /** The recogniser in use. Events from any other recogniser are ignored. */
  let active: RecognitionLike | null = null;
  /** True from `start` until `stop`, `abort` or a problem that ends listening. */
  let wanted = false;
  /** Text from recognisers that have already ended since `start`. */
  let earlier: string[] = [];
  /** Final results of the recogniser in use, by the browser's own result number. */
  let finals: (string | undefined)[] = [];
  let interim = "";
  let startedAt = 0;
  let heardSomething = false;
  let quickEnds = 0;

  const publish = () => {
    handlers?.onText(joinFinals([...earlier, joinFinals(finals)]), tidy(interim));
  };

  const giveUp = (problem: ListenProblem) => {
    wanted = false;
    handlers?.onProblem(problem);
  };

  const begin = () => {
    const recogniser = new Recognition();
    recogniser.lang = INDIAN_ENGLISH;
    recogniser.continuous = true;
    recogniser.interimResults = true;

    recogniser.onresult = (event) => {
      if (recogniser !== active) return;
      heardSomething = true;
      // Build from the browser's numbered list, not by adding on each event: Android Chrome
      // can send the same final result more than once, and adding would repeat the words.
      const pending: string[] = [];
      for (let index = 0; index < event.results.length; index += 1) {
        const result = event.results[index];
        if (!result) continue;
        const transcript = result[0]?.transcript ?? "";
        if (result.isFinal) finals[index] = transcript;
        else pending.push(transcript);
      }
      interim = pending.join(" ");
      publish();
    };

    recogniser.onerror = (event) => {
      if (recogniser !== active) return;
      switch (event.error) {
        case "aborted":
          return;
        case "no-speech":
          // Nothing was heard for a while. Say so, and keep listening.
          handlers?.onProblem("no-speech");
          return;
        case "not-allowed":
        case "service-not-allowed":
          return giveUp("blocked");
        case "audio-capture":
          return giveUp("no-microphone");
        case "network":
          return giveUp("network");
        default:
          return giveUp("failed");
      }
    };

    recogniser.onend = () => {
      if (recogniser !== active) return;
      active = null;
      // Only final words are kept; a guess that never became final is dropped.
      earlier.push(joinFinals(finals));
      finals = [];
      interim = "";
      publish();

      if (wanted) {
        // The browser stops by itself after a silence. The person has not said they are
        // done, so start again, unless it is failing the moment it starts.
        const endedAtOnce = !heardSomething && now() - startedAt < QUICK_END_MS;
        quickEnds = endedAtOnce ? quickEnds + 1 : 0;
        if (quickEnds < QUICK_ENDS_BEFORE_GIVING_UP) {
          begin();
          return;
        }
        giveUp("failed");
      }
      handlers?.onEnd();
    };

    finals = [];
    interim = "";
    heardSomething = false;
    startedAt = now();
    active = recogniser;
    try {
      recogniser.start();
    } catch {
      active = null;
      giveUp("failed");
      handlers?.onEnd();
    }
  };

  const drop = () => {
    const recogniser = active;
    active = null;
    try {
      recogniser?.abort();
    } catch {
      // It had already stopped.
    }
  };

  return {
    supported: true,
    start(newHandlers) {
      drop();
      handlers = newHandlers;
      wanted = true;
      earlier = [];
      quickEnds = 0;
      begin();
    },
    stop() {
      wanted = false;
      try {
        active?.stop();
      } catch {
        // It had already stopped.
      }
    },
    abort() {
      wanted = false;
      handlers = null;
      drop();
    },
  };
}

// ── Plain words for each problem ────────────────────────────────────────────────

export const UNSUPPORTED_MESSAGE =
  "This browser cannot turn speech into text, so please type your answers. Voice works in Chrome and Edge.";

export const PROBLEM_MESSAGES: Record<ListenProblem, string> = {
  blocked:
    "The microphone is blocked for this page, so please type your answer. To use your voice, allow the microphone in your browser's site settings, then tap “Use the microphone”.",
  "no-microphone": "No microphone was found, so please type your answer.",
  network:
    "Your browser could not reach its speech-to-text service. Please check your internet connection, or type your answer.",
  failed: "Voice is not working in this browser just now, so please type your answer.",
  "no-speech":
    "Nothing has been heard yet. Check that your microphone is on and speak when you are ready, or choose “Type instead”.",
};
