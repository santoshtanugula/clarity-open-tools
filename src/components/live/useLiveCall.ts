import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { MIC_HELP } from "./mic-help";
import { ownAi } from "@/lib/ai/own-ai";
import { createCall, type Call, type CallConfig } from "@/lib/live/call";
import type { Brain } from "@/lib/live/own-brain";
import { browserEars, ownEars, type EarProblem, type Ears } from "@/lib/live/ears";
import { browserMouth, type Mouth } from "@/lib/live/mouth";
import { canListen } from "@/lib/interview/speech";

export type Stage = "setup" | "waiting" | "call" | "ended";

/** Why there is no microphone, for the screen to explain. */
export type MicState =
  | { status: "asking" }
  | { status: "on" }
  | { status: "off"; why: EarProblem }
  | { status: "typing" };

const NO_CALL = { getState: () => null, subscribe: () => () => {} };

/** What was heard while waiting, to show that the microphone works. */
export function useMicCheck(ears: Ears | null) {
  const [heard, setHeard] = useState({ level: 0, yes: false, words: "" });
  useEffect(() => {
    if (!ears) return;
    setHeard({ level: 0, yes: false, words: "" });
    ears.mark();
    const timer = setInterval(() => {
      const { firstVoiceAt, words, interim, talking } = ears.heard();
      const text = [words, interim].filter(Boolean).join(" ");
      setHeard((now) => ({
        level: Math.min(1, (ears.level() ?? (talking ? 0.12 : 0)) * 8),
        yes: now.yes || firstVoiceAt !== null,
        words: text || now.words,
      }));
    }, 120);
    return () => clearInterval(timer);
  }, [ears]);
  return heard;
}

/**
 * Joins the call to the page: opens the microphone, starts the call, and keeps the screen
 * awake. The microphone is opened once and kept open, because Android asks for permission
 * each time.
 */
export function useLiveCall() {
  const [stage, setStage] = useState<Stage>("setup");
  const [mic, setMic] = useState<MicState>({ status: "asking" });
  const [ears, setEars] = useState<Ears | null>(null);
  const [call, setCall] = useState<Call | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const config = useRef<CallConfig | null>(null);
  const useVoice = useRef(false);
  const mouth = useRef<Mouth | null>(null);
  const openEars = useRef<Ears | null>(null);
  const live = useRef<Call | null>(null);
  const visit = useRef(0);
  /** Goes up whenever an attempt to open the microphone is no longer wanted. */
  const attempt = useRef(0);

  const state = useSyncExternalStore(
    (call ?? NO_CALL).subscribe,
    (call ?? NO_CALL).getState,
    () => null,
  );

  const dropAll = useCallback(() => {
    visit.current += 1;
    attempt.current += 1;
    live.current?.close();
    live.current = null;
    openEars.current?.close();
    openEars.current = null;
    mouth.current?.close();
    mouth.current = null;
  }, []);
  useEffect(() => dropAll, [dropAll]);

  const put = (next: Ears | null) => {
    openEars.current = next;
    setEars(next);
    live.current?.setEars(next);
  };

  /** Opens the microphone, trying the other way of listening when the first cannot work. */
  const listen = useCallback(async (own: boolean) => {
    attempt.current += 1;
    const at = attempt.current;
    setMic({ status: "asking" });
    const { key } = ownAi.get();
    const ways: (() => Promise<Ears>)[] = [];
    if (own && key)
      ways.push(async () => {
        const { hear } = await import("@/lib/ai/own-voice");
        return ownEars((wav) => hear(key, wav));
      });
    if (canListen()) ways.push(async () => browserEars());
    let why: EarProblem = "failed";
    for (const [i, way] of ways.entries()) {
      const next = await way();
      if (at !== attempt.current) {
        next.close();
        return;
      }
      const problem = await next.open((later) => {
        if (openEars.current !== next) return;
        // One lost stretch of speech: the call carries on, and the screen says so.
        if (later === "missed") {
          setNotice("Your last words did not come through. Please say them again.");
          return;
        }
        next.close();
        if (i + 1 < ways.length) {
          setNotice("Your AI account could not listen, so your browser is listening now.");
          void listen(false);
          return;
        }
        put(null);
        setMic({ status: "off", why: later });
        setNotice(`${MIC_HELP[later].title}. You can type from here.`);
      });
      if (at !== attempt.current) {
        next.close();
        return;
      }
      if (!problem) {
        put(next);
        setMic({ status: "on" });
        return;
      }
      next.close();
      why = problem;
      // The person said no. Asking in another way would be rude, and would fail as well.
      if (problem === "blocked") break;
    }
    put(null);
    setMic({ status: "off", why });
  }, []);

  /** From the Start button. Must run inside the tap, or phones will not let her speak. */
  const prepare = useCallback(
    (next: CallConfig, voice: boolean) => {
      dropAll();
      config.current = next;
      useVoice.current = voice;
      setCall(null);
      setNotice(null);
      const speaker = browserMouth();
      speaker.unlock();
      mouth.current = speaker;
      setStage("waiting");
      const { clips } = createCall(next, {
        mouth: speaker,
        ears: null,
        brain: null,
        now: Date.now,
      });
      speaker.warm(clips());
      void listen(voice);
    },
    [dropAll, listen],
  );

  const join = useCallback(async () => {
    const setup = config.current;
    const speaker = mouth.current;
    if (!setup || !speaker) return;
    const at = visit.current;
    // Again inside a tap, for phones that forgot the first one.
    speaker.unlock();
    setNotice(null);
    let brain: Brain | null = null;
    const own = ownAi.get();
    if (own.key) {
      try {
        const { ownBrain } = await import("@/lib/live/own-brain");
        brain = ownBrain(
          { ...own, key: own.key },
          {
            voice: useVoice.current,
            onProblem: () =>
              setNotice("Your AI did not answer in time, so she is using her own questions."),
          },
        );
      } catch {
        // The recorded questions and the rules carry the call.
      }
    }
    if (at !== visit.current) return;
    const next = createCall(setup, {
      mouth: speaker,
      ears: openEars.current,
      brain,
      now: Date.now,
    });
    live.current = next;
    setCall(next);
    setStage("call");
    await next.run();
    if (live.current === next && next.getState().phase === "ended") setStage("ended");
  }, []);

  const typeInstead = useCallback(() => {
    attempt.current += 1;
    openEars.current?.close();
    put(null);
    setMic({ status: "typing" });
  }, []);

  const backToSetup = useCallback(() => {
    dropAll();
    setCall(null);
    setEars(null);
    setStage("setup");
  }, [dropAll]);

  // The screen stays on during a call, where the browser allows it.
  useEffect(() => {
    if (stage !== "waiting" && stage !== "call") return;
    let lock: WakeLockSentinel | null = null;
    let left = false;
    const hold = () => {
      if (document.visibilityState !== "visible" || !("wakeLock" in navigator)) return;
      navigator.wakeLock
        .request("screen")
        .then((held) => {
          if (left) void held.release();
          else lock = held;
        })
        .catch(() => {});
    };
    hold();
    document.addEventListener("visibilitychange", hold);
    return () => {
      left = true;
      document.removeEventListener("visibilitychange", hold);
      void lock?.release().catch(() => {});
    };
  }, [stage]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 6_000);
    return () => clearTimeout(timer);
  }, [notice]);

  return {
    stage,
    mic,
    ears,
    call,
    state,
    notice,
    result: state?.result ?? null,
    prepare,
    join,
    typeInstead,
    tryMic: () => void listen(useVoice.current),
    backToSetup,
  };
}

export type LiveCall = ReturnType<typeof useLiveCall>;
