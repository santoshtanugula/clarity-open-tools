/**
 * The Mock Interview as a small state machine:
 *
 *   setup → asking → listening → answered → (next question) → … → results
 *                  ↘ typing ↗
 *
 * With the optional AI interviewer, a finished answer goes to "thinking" while a follow-up
 * question is fetched; the follow-up is then asked and answered the same way, and kept
 * with the answer it follows. If the AI fails, the interview simply goes on.
 *
 * The machine holds the answers in memory only, for as long as the page is open. It does
 * not store or send them anywhere.
 *
 * The browser's voice features are passed in as "adapters", so tests can drive the whole
 * interview with stand-ins and no browser.
 */

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { countWords, secondsForPace } from "./delivery";
import {
  fillRole,
  fullQuestion,
  pickQuestions,
  type AnswerStyle,
  type Question,
  type QuestionQuote,
  type RoundId,
} from "./questions";
import {
  createListener,
  createSpeaker,
  PROBLEM_MESSAGES,
  UNSUPPORTED_MESSAGE,
  type Listener,
  type ListenHandlers,
  type Speaker,
} from "./speech";
import { VOICE_CLIPS } from "./voice-clips";

export interface InterviewAdapters {
  speaker: Speaker;
  listener: Listener;
  /** The time now, in milliseconds. */
  now: () => number;
  /** A random number from 0 up to, but not including, 1. */
  rng: () => number;
}

/** What the AI interviewer is given to write a follow-up. */
export interface FollowupRequest {
  round: RoundId;
  role: string;
  question: string;
  answer: string;
}

/** A follow-up question, or a plain message saying why there is none. */
export type FollowupOutcome = { question: string } | { message: string };

export interface InterviewConfig {
  role: string;
  round: RoundId;
  count: number;
  /** Picks questions about the person's own CV and job, instead of the ordinary ones. */
  pick?: ((rng?: () => number) => Question[]) | undefined;
  /**
   * Asks the AI interviewer for a follow-up. Only given when the person has turned the AI
   * interviewer on and agreed to send their answers; otherwise there are no follow-ups.
   */
  askFollowup?: ((request: FollowupRequest) => Promise<FollowupOutcome>) | undefined;
}

export interface AskedQuestion {
  id: string;
  /** The question with the role title already filled in. */
  text: string;
  lookFor: string;
  style: AnswerStyle;
  /** The line from the CV or the job post that the question is about, if any. */
  quote?: QuestionQuote | undefined;
}

/**
 * The address of the natural-voice recording of a main question, or `undefined` when it
 * has none. Questions that name the role are recorded saying "this role".
 */
export function recordingFor(questionId: string): string | undefined {
  return Object.hasOwn(VOICE_CLIPS, questionId) ? `/voice/${questionId}.mp3` : undefined;
}

export interface RecordedAnswer {
  question: AskedQuestion;
  text: string;
  /** Time the microphone was on. `null` when the answer was typed. */
  seconds: number | null;
  /** The AI interviewer's follow-up question and the answer to it, when there was one. */
  followup?: { question: string; text: string; seconds: number | null } | undefined;
  /** True when "um" and "uh" were left out of the words, so filler words cannot be counted. */
  fillersUnknown?: true | undefined;
}

export type Phase =
  "setup" | "asking" | "listening" | "typing" | "answered" | "thinking" | "results";

export interface InterviewState {
  phase: Phase;
  questions: AskedQuestion[];
  /** Which question is being asked, counting from 0. */
  index: number;
  /** The answer so far: the kept words of the transcript, or what was typed. */
  text: string;
  /** The browser's live guess at words still being spoken. Shown, never kept. */
  interim: string;
  /** True for a moment after "done", while the browser sends its last words. */
  settling: boolean;
  /** A plain message about voice, or `null`. */
  notice: string | null;
  muted: boolean;
  /** Whether this browser can turn speech into text. "checking" until the page has loaded. */
  voice: "checking" | "available" | "unavailable";
  canSpeak: boolean;
  /** The answers of the interview in progress. */
  answers: RecordedAnswer[];
  /**
   * The answers of the last interview that was finished, kept (in memory only) so the
   * results stay on screen until the next practice is finished. `null` before the first.
   */
  finished: RecordedAnswer[] | null;
  /** The round and role of that finished interview. */
  finishedSetup: { round: RoundId; role: string } | null;
  /** True when this interview has the AI interviewer on. */
  aiInterviewer: boolean;
  /** The AI follow-up being asked now, or `null` while on a main question. */
  followup: string | null;
}

export interface InterviewControls {
  start(config: InterviewConfig): void;
  /** First tap on the microphone. Also carries on an answer that was paused. */
  startListening(): void;
  /** "Tap when done". */
  stopListening(): void;
  typeInstead(): void;
  useMicrophone(): void;
  /** Types or edits the answer. */
  setText(text: string): void;
  /** Saves the answer and moves to the follow-up, the next question, or the results. */
  next(): void;
  /** Leaves out the follow-up (while it loads or is being answered) and moves on. */
  skipFollowup(): void;
  hearAgain(): void;
  toggleMute(): void;
  /** "Practise again": back to setup, with the answers forgotten. */
  restart(): void;
}

export type Interview = InterviewState & InterviewControls & { question: AskedQuestion | null };

const INITIAL_STATE: InterviewState = {
  phase: "setup",
  questions: [],
  index: 0,
  text: "",
  interim: "",
  settling: false,
  notice: null,
  muted: false,
  voice: "checking",
  canSpeak: false,
  answers: [],
  finished: null,
  finishedSetup: null,
  aiInterviewer: false,
  followup: null,
};

/** How long to wait for the browser's last words after "done" before carrying on anyway. */
const SETTLE_TIMEOUT_MS = 3_000;

/**
 * Some browsers offer speech recognition but then neither hear anything nor report an
 * error. After this long with no words, say that nothing has been heard yet.
 */
const SILENCE_NOTE_MS = 12_000;

const joinText = (before: string, after: string) =>
  [before.trim(), after.trim()].filter(Boolean).join(" ");

function createInterviewMachine() {
  let state = INITIAL_STATE;
  let adapters: InterviewAdapters | null = null;
  const subscribers = new Set<() => void>();

  // Working values for the answer in progress. None of these is shown on screen.
  /** Goes up whenever the answer in progress changes hands, so late callbacks are ignored. */
  let turn = 0;
  let preferTyping = false;
  let spokenMs = 0;
  let listeningSince: number | null = null;
  /** The answer text when the microphone was last switched on. */
  let textBefore = "";
  /** Words heard in earlier stretches of listening, and in the current one. */
  let heardBefore = 0;
  let heardNow = 0;
  /** True once the person has edited the text after speaking. */
  let edited = false;
  let settleTimer: ReturnType<typeof setTimeout> | null = null;
  let silenceTimer: ReturnType<typeof setTimeout> | null = null;
  /** The interview's setup, and the AI interviewer when it is on. */
  let setup: { round: RoundId; role: string } = { round: "general", role: "" };
  let askFollowup: InterviewConfig["askFollowup"];

  const set = (changes: Partial<InterviewState>) => {
    state = { ...state, ...changes };
    for (const notify of subscribers) notify();
  };

  const clearSettleTimer = () => {
    if (settleTimer !== null) clearTimeout(settleTimer);
    settleTimer = null;
  };

  const clearSilenceTimer = () => {
    if (silenceTimer !== null) clearTimeout(silenceTimer);
    silenceTimer = null;
  };

  const stopClock = () => {
    clearSilenceTimer();
    if (listeningSince !== null && adapters) spokenMs += adapters.now() - listeningSince;
    listeningSince = null;
  };

  const resetAnswer = () => {
    turn += 1;
    clearSettleTimer();
    clearSilenceTimer();
    spokenMs = 0;
    listeningSince = null;
    textBefore = "";
    heardBefore = 0;
    heardNow = 0;
    edited = false;
  };

  const speak = (text: string | undefined, recording?: string) => {
    if (text && !state.muted) adapters?.speaker.speak(text, recording);
  };

  /** Says a main question, with its natural-voice recording when there is one. */
  const speakQuestion = (question: AskedQuestion | undefined) => {
    if (question) speak(question.text, recordingFor(question.id));
  };

  const openingPhase = (): Phase =>
    state.voice === "unavailable" || preferTyping ? "typing" : "asking";

  const standingNotice = () => (state.voice === "unavailable" ? UNSUPPORTED_MESSAGE : null);

  const settled = (forTurn: number) => {
    if (forTurn !== turn) return;
    clearSettleTimer();
    if (state.settling || state.interim) set({ settling: false, interim: "" });
  };

  /**
   * Goes to the next main question, or to the results after the last one. `notice` is a
   * plain message to show with the next question, such as why there was no follow-up.
   */
  const moveOn = (answers: RecordedAnswer[], notice?: string) => {
    const nextIndex = state.index + 1;
    const nextQuestion = state.questions[nextIndex];
    if (!nextQuestion) {
      set({
        phase: "results",
        answers,
        finished: answers,
        finishedSetup: setup,
        text: "",
        interim: "",
        notice: null,
        followup: null,
      });
      return;
    }
    set({
      phase: openingPhase(),
      index: nextIndex,
      answers,
      text: "",
      interim: "",
      notice: notice ?? standingNotice(),
      followup: null,
    });
    speakQuestion(nextQuestion);
  };

  const controls: InterviewControls = {
    start(config) {
      if (state.phase === "listening" || state.settling) adapters?.listener.abort();
      adapters?.speaker.cancel();
      resetAnswer();
      preferTyping = false;
      setup = { round: config.round, role: config.role.trim() };
      askFollowup = config.askFollowup;
      const picked =
        config.pick?.(adapters?.rng) ?? pickQuestions(config.round, config.count, adapters?.rng);
      const questions = picked.map((question): AskedQuestion => ({
        id: question.id,
        text: fillRole(question.text, config.role),
        lookFor: question.lookFor,
        style: question.style,
        ...(question.quote ? { quote: question.quote } : {}),
      }));
      set({
        phase: openingPhase(),
        questions,
        index: 0,
        text: "",
        interim: "",
        settling: false,
        notice: standingNotice(),
        answers: [],
        aiInterviewer: Boolean(askFollowup),
        followup: null,
      });
      speakQuestion(questions[0]);
    },

    startListening() {
      if (!adapters || state.voice !== "available" || state.settling) return;
      if (state.phase !== "asking" && state.phase !== "answered") return;

      // Stop reading the question aloud, or the microphone would hear it.
      adapters.speaker.cancel();
      turn += 1;
      const thisTurn = turn;
      textBefore = state.text;
      heardBefore += heardNow;
      heardNow = 0;
      edited = false;
      listeningSince = adapters.now();

      const handlers: ListenHandlers = {
        onText(finalText, interimText) {
          if (thisTurn !== turn) return;
          heardNow = countWords(finalText);
          const heardAnything = Boolean(finalText || interimText);
          if (heardAnything) clearSilenceTimer();
          const noSpeechNote = state.notice === PROBLEM_MESSAGES["no-speech"];
          set({
            // Once the person has edited the words, later words from the browser are ignored.
            text: edited ? state.text : joinText(textBefore, finalText),
            interim: state.phase === "listening" ? interimText : "",
            notice: heardAnything && noSpeechNote ? null : state.notice,
          });
        },
        onProblem(problem) {
          if (thisTurn !== turn) return;
          if (problem === "no-speech") {
            if (state.phase === "listening") set({ notice: PROBLEM_MESSAGES[problem] });
            return;
          }
          // Voice has stopped. Keep what was heard and carry on by typing.
          stopClock();
          preferTyping = true;
          set({ phase: "typing", interim: "", notice: PROBLEM_MESSAGES[problem] });
        },
        onEnd() {
          settled(thisTurn);
        },
      };

      set({ phase: "listening", interim: "", notice: null });
      clearSilenceTimer();
      silenceTimer = setTimeout(() => {
        if (thisTurn === turn && state.phase === "listening") {
          set({ notice: PROBLEM_MESSAGES["no-speech"] });
        }
      }, SILENCE_NOTE_MS);
      adapters.listener.start(handlers);
    },

    stopListening() {
      if (state.phase !== "listening" || !adapters) return;
      stopClock();
      const thisTurn = turn;
      clearSettleTimer();
      settleTimer = setTimeout(() => settled(thisTurn), SETTLE_TIMEOUT_MS);
      set({ phase: "answered", settling: true, notice: null });
      adapters.listener.stop();
    },

    typeInstead() {
      if (state.phase === "listening") controls.stopListening();
      if (state.phase !== "asking" && state.phase !== "answered") return;
      preferTyping = true;
      set({ phase: "typing", notice: standingNotice() });
    },

    useMicrophone() {
      if (state.phase !== "typing" || state.voice !== "available") return;
      preferTyping = false;
      set({ phase: state.text.trim() ? "answered" : "asking", notice: null });
    },

    setText(text) {
      if (state.settling) return;
      if (state.phase !== "typing" && state.phase !== "answered") return;
      edited = true;
      set({ text });
    },

    next() {
      const question = state.questions[state.index];
      if (!question || state.settling) return;
      if (state.phase !== "asking" && state.phase !== "typing" && state.phase !== "answered")
        return;

      const text = state.text.trim();
      const seconds = secondsForPace({
        heardWords: heardBefore + heardNow,
        finalWords: countWords(text),
        seconds: spokenMs / 1000,
      });
      adapters?.speaker.cancel();
      resetAnswer();

      if (state.followup !== null) {
        // The follow-up is kept with the answer it follows.
        const answers = state.answers.map((answer, i) =>
          i === state.answers.length - 1
            ? { ...answer, followup: { question: state.followup ?? "", text, seconds } }
            : answer,
        );
        moveOn(answers);
        return;
      }

      const answers = [...state.answers, { question, text, seconds }];
      if (!askFollowup || !text) {
        moveOn(answers);
        return;
      }

      const thisTurn = turn;
      set({ phase: "thinking", answers, text: "", interim: "", notice: null });
      const done = (outcome: FollowupOutcome) => {
        if (thisTurn !== turn || state.phase !== "thinking") return;
        if ("question" in outcome) {
          set({ phase: openingPhase(), followup: outcome.question, notice: standingNotice() });
          speak(outcome.question);
        } else {
          moveOn(state.answers, outcome.message);
        }
      };
      askFollowup({ ...setup, question: fullQuestion(question), answer: text }).then(done, () =>
        done({ message: "The AI interviewer could not answer, so here is the next question." }),
      );
    },

    skipFollowup() {
      if (state.phase !== "thinking" && state.followup === null) return;
      if (state.phase === "listening" || state.settling) adapters?.listener.abort();
      adapters?.speaker.cancel();
      resetAnswer();
      moveOn(state.answers);
    },

    hearAgain() {
      if (state.phase === "asking" || state.phase === "typing" || state.phase === "answered") {
        if (state.followup) speak(state.followup);
        else speakQuestion(state.questions[state.index]);
      }
    },

    toggleMute() {
      const muted = !state.muted;
      if (muted) adapters?.speaker.cancel();
      set({ muted });
    },

    restart() {
      if (state.phase === "listening" || state.settling) adapters?.listener.abort();
      adapters?.speaker.cancel();
      resetAnswer();
      preferTyping = false;
      askFollowup = undefined;
      set({
        phase: "setup",
        questions: [],
        index: 0,
        text: "",
        interim: "",
        settling: false,
        notice: null,
        answers: [],
        aiInterviewer: false,
        followup: null,
      });
    },
  };

  return {
    controls,
    getState: () => state,
    subscribe(notify: () => void) {
      subscribers.add(notify);
      return () => {
        subscribers.delete(notify);
      };
    },
    /** Called once the page is in the browser: only then can voice be looked for. */
    connect(newAdapters: InterviewAdapters) {
      adapters = newAdapters;
      set({
        voice: newAdapters.listener.supported ? "available" : "unavailable",
        canSpeak: newAdapters.speaker.supported,
      });
    },
    /** Called when the page is left: stop speaking and listening at once. */
    disconnect() {
      turn += 1;
      clearSettleTimer();
      clearSilenceTimer();
      adapters?.speaker.cancel();
      adapters?.listener.abort();
      adapters = null;
    },
  };
}

/**
 * Runs a mock interview. With no arguments it uses the browser's own voice features;
 * tests pass stand-ins instead.
 */
export function useInterview(adapters?: Partial<InterviewAdapters>): Interview {
  const [machine] = useState(createInterviewMachine);
  const given = useRef(adapters);

  // Voice belongs to the browser, so it is only looked for after the page has loaded there,
  // never while the page is being built on the server.
  useEffect(() => {
    machine.connect({
      speaker: given.current?.speaker ?? createSpeaker(),
      listener: given.current?.listener ?? createListener(),
      now: given.current?.now ?? Date.now,
      rng: given.current?.rng ?? Math.random,
    });
    return () => machine.disconnect();
  }, [machine]);

  const state = useSyncExternalStore(machine.subscribe, machine.getState, machine.getState);

  return useMemo(() => {
    const asking = state.phase !== "setup" && state.phase !== "results";
    const question = asking ? (state.questions[state.index] ?? null) : null;
    return { ...state, ...machine.controls, question };
  }, [state, machine]);
}
