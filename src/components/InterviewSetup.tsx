import { useState } from "react";
import { ArrowRight } from "lucide-react";
export function InterviewSetup({ onStart }: { onStart: (count: number) => void }) {
  const [count, setCount] = useState(5);
  const [round, setRound] = useState("General");
  return (
    <section className="panel interview-setup">
      <div className="step-heading">
        <span className="step-number">1</span>
        <div>
          <h2>Make it your interview</h2>
          <p>Choose the role and round you want to practise.</p>
        </div>
      </div>
      <label className="field-label" htmlFor="role-title">
        Role title
      </label>
      <input id="role-title" type="text" placeholder="e.g. Senior Product Manager" />
      <fieldset>
        <legend>Interview round</legend>
        <div className="option-row">
          {["General", "HR screen", "Hiring manager", "Panel", "CXO / final round"].map((value) => (
            <label className={`picker ${round === value ? "selected" : ""}`} key={value}>
              <input
                type="radio"
                name="round"
                value={value}
                checked={round === value}
                onChange={() => setRound(value)}
              />
              {value}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Number of questions</legend>
        <div className="option-row">
          {[3, 5, 8].map((value) => (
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
      <button className="button primary" onClick={() => onStart(count)}>
        Start interview <ArrowRight size={16} />
      </button>
      <p className="input-hint">
        Preview only. No speech, recording or question generation is connected.
      </p>
    </section>
  );
}
