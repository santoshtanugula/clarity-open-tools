import { useState } from "react";
import { Mic, Square, ArrowRight, Keyboard } from "lucide-react";
import { SampleNotice } from "./PageHeading";
const questions = [
  "Tell me about yourself and what you’re looking for in your next role.",
  "Tell me about a time you led a team through a difficult change.",
  "How do you decide what to prioritise when everything feels urgent.",
  "Describe a project you’re proud of. What was your contribution?",
  "How do you handle a disagreement with a stakeholder?",
  "Tell me about a setback and what you learned from it.",
  "What would you focus on in your first 90 days?",
  "What questions would you like to ask us?",
];
export function InterviewSession({ count, started }: { count: number; started: boolean }) {
  const [question, setQuestion] = useState(0);
  const [mic, setMic] = useState<0 | 1 | 2>(0);
  const [typing, setTyping] = useState(false);
  const [done, setDone] = useState(false);
  const labels = ["Tap to answer", "Listening...", "Tap when done"];
  return (
    <section id="interview-session" className="panel interview-session">
      <div className="section-title">
        <span className="eyebrow">
          {done ? "SAMPLE INTERVIEW COMPLETE" : `QUESTION ${question + 1} OF ${count}`}
        </span>
        <span className="sample-badge">PREVIEW</span>
      </div>
      <SampleNotice>
        {started
          ? "Sample interview started. Microphone states are visual only; no audio is recorded."
          : "This is a sample interview screen. Start above to preview the experience. No audio is played or recorded."}
      </SampleNotice>
      <h2 className="current-question">{questions[question]}</h2>
      <p className="muted question-hint">Take a breath. You don’t need a perfect answer.</p>
      <div className="mic-control">
        <button
          className={`microphone ${mic ? "mic-active" : ""}`}
          aria-label={labels[mic]}
          onClick={() => setMic(mic === 0 ? 1 : mic === 1 ? 2 : 0)}
        >
          {mic === 2 ? <Square size={24} /> : <Mic size={30} />}
        </button>
        <strong aria-live="polite">{labels[mic]}</strong>
        <small>Visual demo · microphone not connected</small>
      </div>
      <div className="transcript-box">
        <span className="mini-label">LIVE TRANSCRIPT · SAMPLE</span>
        <p>
          “I’m a product manager with seven years of experience working with cross-functional teams.
          In my current role, I helped simplify onboarding for our enterprise customers…”
        </p>
      </div>
      <button
        className="text-button type-link"
        onClick={() => setTyping(!typing)}
        aria-expanded={typing}
      >
        <Keyboard size={15} />
        {typing ? "Hide typed answer" : "Type instead"}
      </button>
      {typing && (
        <div className="typed-answer">
          <label className="field-label" htmlFor="typed-answer">
            Your answer
          </label>
          <textarea
            id="typed-answer"
            rows={4}
            placeholder="Write your answer here. This stays in this preview and is not assessed."
          />
        </div>
      )}
      <div className="session-bottom">
        <span>
          {done ? "See the sample feedback below." : "One question at a time. At your own pace."}
        </span>
        <button
          className="button secondary"
          disabled={done}
          onClick={() => {
            if (question + 1 < count) setQuestion(question + 1);
            else {
              setDone(true);
              document.getElementById("interview-results")?.scrollIntoView({ behavior: "instant" });
            }
            setMic(0);
          }}
        >
          {done
            ? "Preview complete"
            : question + 1 === count
              ? "See sample feedback"
              : "Next question"}
          <ArrowRight size={16} />
        </button>
      </div>
    </section>
  );
}
