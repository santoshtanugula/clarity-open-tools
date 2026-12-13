import { useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";

import { ROUNDS, type RoundId } from "@/lib/interview/questions";
import type { InterviewConfig } from "@/lib/interview/useInterview";

const COUNTS = [3, 5, 8];

export function InterviewSetup({
  onStart,
  inProgress,
}: {
  onStart: (config: InterviewConfig) => void;
  /** True while an interview is under way: starting again would discard it. */
  inProgress: boolean;
}) {
  const [role, setRole] = useState("");
  const [round, setRound] = useState<RoundId>("general");
  const [count, setCount] = useState(5);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onStart({ role, round, count });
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
        <button type="submit" className="button primary">
          {inProgress ? "Start again" : "Start interview"} <ArrowRight size={16} />
        </button>
        <p className="input-hint">
          {inProgress
            ? "Starting again picks new questions and clears the answers you have given so far."
            : "You can answer out loud or by typing. Nothing you say or type is saved."}
        </p>
      </form>
    </section>
  );
}
