import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Captions,
  CaptionsOff,
  Check,
  Keyboard,
  Mic,
  MicOff,
  PhoneOff,
  SendHorizontal,
} from "lucide-react";

import type { LiveChoice } from "./LiveSetup";
import type { LiveCall } from "./useLiveCall";
import { quoteLabel } from "@/lib/interview/questions";
import type { CallState } from "@/lib/live/call";
import { ROUNDS } from "@/lib/interview/questions";

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

function useElapsed(startedAt: number) {
  const [now, setNow] = useState(startedAt);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);
  return Math.max(0, (now - startedAt) / 1_000);
}

/** Moves the ring around "You" with the voice, without drawing the page again each time. */
function useVoiceRing(live: LiveCall) {
  const ring = useRef<HTMLSpanElement>(null);
  const { call } = live;
  useEffect(() => {
    if (!call) return;
    let frame = 0;
    let shown = 0;
    const draw = () => {
      const level = call.level() ?? (call.getState().talking ? 0.09 : 0);
      shown += (Math.min(1, level * 7) - shown) * 0.25;
      ring.current?.style.setProperty("--voice", shown.toFixed(3));
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [call]);
  return ring;
}

/** The call: two people, and nothing that has to be tapped. */
export function CallScreen({
  live,
  state,
  choice,
}: {
  live: LiveCall;
  state: CallState;
  choice: LiveChoice;
}) {
  const [captions, setCaptions] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [draft, setDraft] = useState("");
  const elapsed = useElapsed(state.startedAt);
  const ring = useVoiceRing(live);
  const { call, notice } = live;
  const { phase, typing, muted } = state;
  const showCaptions = captions || typing;
  const speaking = phase === "speaking";
  const hers = speaking ? "Speaking" : phase === "thinking" ? "Thinking" : "Listening";
  const yours = muted ? "Muted" : (state.hint ?? (phase === "listening" ? "Your turn" : ""));

  const send = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.trim()) return;
    call?.submit(draft);
    setDraft("");
  };

  return (
    <section className="live-call" aria-label="Your live interview">
      <h1 className="sr-only">Live interview</h1>
      <header className="live-bar">
        <strong>{ROUNDS.find((r) => r.id === choice.round)?.label} interview</strong>
        <span>
          {state.number > 0 && (
            <span className="live-count">
              Question {state.number} of {state.of}
            </span>
          )}
          <span className="live-clock">
            {clock(elapsed)} / {choice.minutes}:00
          </span>
        </span>
      </header>

      <div className="live-tiles">
        <div className="live-tile is-her" data-on={speaking} data-phase={phase}>
          <span className="live-face" aria-hidden="true">
            K
          </span>
          {state.quote && (
            <blockquote>
              <small>{quoteLabel(state.quote)}</small>
              {state.quote.text}
            </blockquote>
          )}
          <span className="live-name">Kavita (AI)</span>
          <span className="live-state" role="status">
            {hers}
          </span>
        </div>
        <div className="live-tile is-you" data-on={state.talking && !speaking}>
          <span className="live-face" ref={ring} aria-hidden="true">
            {muted ? <MicOff size={30} /> : "You"}
          </span>
          <span className="live-name">You</span>
          <span className="live-state" role="status">
            {yours}
          </span>
        </div>
      </div>

      {showCaptions && (
        <div className="live-captions">
          <p>
            <b>Kavita</b> {state.line}
          </p>
          {state.words && (
            <p>
              <b>You</b> {state.words}
            </p>
          )}
        </div>
      )}
      {notice && (
        <p className="live-notice" role="status">
          {notice}
        </p>
      )}

      {typing && (
        <form className="live-type" onSubmit={send}>
          <label className="sr-only" htmlFor="live-answer">
            Your answer
          </label>
          <textarea
            id="live-answer"
            rows={3}
            placeholder="Type your answer"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing)
                send(event);
            }}
          />
          <button type="submit" disabled={!draft.trim()}>
            <SendHorizontal size={20} aria-hidden="true" />
            <span className="sr-only">Send my answer</span>
          </button>
        </form>
      )}

      {leaving ? (
        <div className="live-leave" role="alertdialog" aria-label="Leave the interview?">
          <strong>Leave now? You keep your notes so far.</strong>
          <div>
            <button type="button" className="live-quiet" onClick={() => setLeaving(false)}>
              Stay
            </button>
            <button type="button" className="live-go is-end" onClick={() => call?.leave()}>
              Leave
            </button>
          </div>
        </div>
      ) : (
        <div className="live-controls">
          {!typing && (
            <button
              type="button"
              aria-pressed={muted}
              aria-label={muted ? "Switch my microphone on" : "Mute my microphone"}
              onClick={() => call?.setMuted(!muted)}
            >
              {muted ? <MicOff size={22} /> : <Mic size={22} />}
              <span>{muted ? "Unmute" : "Mute"}</span>
            </button>
          )}
          {!typing && (
            <button
              type="button"
              aria-pressed={captions}
              aria-label={captions ? "Hide the captions" : "Show the captions"}
              onClick={() => setCaptions(!captions)}
            >
              {captions ? <CaptionsOff size={22} /> : <Captions size={22} />}
              <span>Captions</span>
            </button>
          )}
          {typing ? (
            <button type="button" aria-label="Use my microphone" onClick={live.tryMic}>
              <Mic size={22} />
              <span>Speak</span>
            </button>
          ) : (
            <button type="button" aria-label="Type my answers" onClick={live.typeInstead}>
              <Keyboard size={22} />
              <span>Type</span>
            </button>
          )}
          {!typing && (
            <button
              type="button"
              aria-label="I have finished my answer"
              disabled={phase !== "listening" || (!state.words && !state.talking)}
              onClick={() => call?.done()}
            >
              <Check size={22} />
              <span>I’m done</span>
            </button>
          )}
          <button
            type="button"
            className="is-end"
            aria-label="Leave the interview"
            onClick={() => setLeaving(true)}
          >
            <PhoneOff size={22} />
            <span>Leave</span>
          </button>
        </div>
      )}
    </section>
  );
}
