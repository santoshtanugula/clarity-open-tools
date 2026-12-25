import { useState } from "react";
import { Check, Keyboard, Mic, MicOff } from "lucide-react";

import type { LiveChoice } from "./LiveSetup";
import { useMicCheck, type LiveCall } from "./useLiveCall";
import { MIC_HELP } from "./mic-help";

const BARS = [0.35, 0.6, 0.85, 1, 0.8, 0.95, 0.65, 0.4];

/** Before the call: does the microphone work? Then "Join". */
export function WaitingRoom({ live, choice }: { live: LiveCall; choice: LiveChoice }) {
  const { mic } = live;
  const check = useMicCheck(live.ears);
  const [joining, setJoining] = useState(false);
  const off = mic.status === "off" ? MIC_HELP[mic.why] : null;
  const join = () => {
    setJoining(true);
    void live.join();
  };

  return (
    <section className="live-call is-waiting" aria-labelledby="waiting-title">
      <div className="live-wait">
        <span className="live-face" aria-hidden="true">
          K
        </span>
        <h1 id="waiting-title">
          {off
            ? off.title
            : mic.status === "typing"
              ? "You will type, she will speak"
              : check.yes
                ? "I can hear you"
                : mic.status === "on"
                  ? "Say hello to test your microphone"
                  : "Allow the microphone"}
        </h1>
        {mic.status !== "typing" && !off && (
          <div className="live-level" data-on={check.yes} aria-hidden="true">
            {check.yes && !check.level ? (
              <Check size={34} />
            ) : (
              BARS.map((share, i) => (
                <i key={i} style={{ height: `${10 + check.level * share * 90}%` }} />
              ))
            )}
          </div>
        )}
        <p>
          {off
            ? off.text
            : mic.status === "typing"
              ? "Turn your sound on. Her words are shown on the screen too."
              : check.words
                ? `“${check.words}”`
                : "Find a quiet spot. Headphones are best."}
        </p>
        <div className="live-wait-actions">
          {off ? (
            <button type="button" className="live-go" onClick={live.tryMic}>
              <Mic size={20} aria-hidden="true" /> Try again
            </button>
          ) : (
            <button
              type="button"
              className="live-go"
              onClick={join}
              disabled={joining || mic.status === "asking"}
            >
              Join the interview
            </button>
          )}
          {mic.status !== "typing" && (
            <button type="button" className="live-quiet" onClick={live.typeInstead}>
              {off ? (
                <MicOff size={18} aria-hidden="true" />
              ) : (
                <Keyboard size={18} aria-hidden="true" />
              )}
              Type my answers instead
            </button>
          )}
          <button type="button" className="live-quiet" onClick={live.backToSetup}>
            Go back
          </button>
        </div>
        <small>
          {choice.voice
            ? "Your voice goes from this browser to OpenRouter to be written down. This site keeps nothing."
            : "Your browser turns your voice into text. In Chrome, Google does that. This site keeps nothing."}
        </small>
      </div>
    </section>
  );
}
