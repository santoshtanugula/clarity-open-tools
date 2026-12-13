import { useState, type FormEvent } from "react";
import { ArrowRight, Sparkles } from "lucide-react";

import { AiConsentNotice } from "./ai/AiConsentNotice";
import { consentStore } from "@/lib/ai/consent";
import { ROUNDS, type RoundId } from "@/lib/interview/questions";

const COUNTS = [3, 5, 8];

export interface SetupChoice {
  role: string;
  round: RoundId;
  count: number;
  /** True when the AI interviewer is on and the person agreed to send their answers. */
  aiFollowup: boolean;
}

export function InterviewSetup({
  onStart,
  inProgress,
  aiEnabled = false,
}: {
  onStart: (choice: SetupChoice) => void;
  /** True while an interview is under way: starting again would discard it. */
  inProgress: boolean;
  /** True when AI is switched on for the site. Otherwise the AI switch is not shown. */
  aiEnabled?: boolean;
}) {
  const [role, setRole] = useState("");
  const [round, setRound] = useState<RoundId>("general");
  const [count, setCount] = useState(5);
  const [aiOn, setAiOn] = useState(true);
  const [asking, setAsking] = useState(false);
  const useAi = aiEnabled && aiOn;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (useAi && consentStore.get() !== "granted") {
      // Ask first. The interview starts once the person has chosen.
      setAsking(true);
      return;
    }
    onStart({ role, round, count, aiFollowup: useAi });
  };

  const accept = () => {
    consentStore.set("granted");
    setAsking(false);
    onStart({ role, round, count, aiFollowup: true });
  };

  const decline = () => {
    consentStore.set("declined");
    setAsking(false);
    setAiOn(false);
    onStart({ role, round, count, aiFollowup: false });
  };

  return (
    <section className="panel interview-setup" aria-labelledby="interview-setup-title">
      <form onSubmit={submit}>
        <div className="step-heading">
          <span className="step-number">1</span>
          <div>
            <h2 id="interview-setup-title">Make it your interview</h2>
            <p>Choose the role and round you want to practise.</p>
          </div>
        </div>
        <label className="field-label" htmlFor="role-title">
          Role title
        </label>
        <input
          id="role-title"
          type="text"
          placeholder="e.g. Senior Product Manager"
          value={role}
          maxLength={80}
          autoComplete="off"
          onChange={(event) => setRole(event.target.value)}
        />
        <fieldset>
          <legend>Interview round</legend>
          <div className="option-row">
            {ROUNDS.map(({ id, label }) => (
              <label className={`picker ${round === id ? "selected" : ""}`} key={id}>
                <input
                  type="radio"
                  name="round"
                  value={id}
                  checked={round === id}
                  onChange={() => setRound(id)}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Number of questions</legend>
          <div className="option-row">
            {COUNTS.map((value) => (
              <label
                className={`picker count-picker ${count === value ? "selected" : ""}`}
                key={value}
              >
                <input
                  type="radio"
                  name="questions"
                  value={value}
                  checked={count === value}
                  onChange={() => setCount(value)}
                />
                {value}
              </label>
            ))}
          </div>
        </fieldset>
        {aiEnabled && (
          <div className="ai-switch-row">
            <label className="ai-switch" htmlFor="ai-interviewer">
              <input
                id="ai-interviewer"
                type="checkbox"
                role="switch"
                checked={aiOn}
                aria-describedby="ai-interviewer-hint"
                onChange={(event) => {
                  setAiOn(event.target.checked);
                  setAsking(false);
                }}
              />
              <span className="ai-switch-track" aria-hidden="true" />
              <span>
                <Sparkles size={13} aria-hidden="true" /> AI interviewer: asks a follow-up on what
                you said
              </span>
            </label>
            <p id="ai-interviewer-hint" className="input-hint mt-1!">
              Optional. Uses a free AI model. Turn it off to practise with fixed questions only.
            </p>
          </div>
        )}
        {asking ? (
          <AiConsentNotice onAccept={accept} onDecline={decline} />
        ) : (
          <button type="submit" className="button primary">
            {inProgress ? "Start again" : "Start interview"} <ArrowRight size={16} />
          </button>
        )}
        <p className="input-hint">
          {inProgress
            ? "Starting again picks new questions and clears the answers you have given so far."
            : useAi
              ? "You can answer out loud or by typing. Nothing you say or type is saved by us."
              : "You can answer out loud or by typing. Nothing you say or type is saved."}
        </p>
      </form>
    </section>
  );
}
