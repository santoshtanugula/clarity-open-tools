import { Check, MessageSquare } from "lucide-react";
import { SampleNotice } from "./PageHeading";
const answers = [
  {
    title: "Tell me about yourself",
    seconds: 68,
    pace: 132,
    fillers: 3,
    feedback: [
      "You gave a clear picture of your experience and current role.",
      "Lead with your strongest achievement, then add context.",
      "Finish by connecting your experience to the role you want.",
    ],
  },
  {
    title: "Leading through change",
    seconds: 94,
    pace: 145,
    fillers: 5,
    feedback: [
      "Your example showed ownership and team leadership.",
      "Spend less time on the background and more on what you did.",
      "Include the outcome so the interviewer can see the impact.",
    ],
  },
  {
    title: "Choosing priorities",
    seconds: 52,
    pace: 128,
    fillers: 2,
    feedback: [
      "Your answer was concise and easy to follow.",
      "Add one real example of a trade-off you made.",
      "Explain how you kept stakeholders aligned.",
    ],
  },
];
export function InterviewResults() {
  return (
    <section id="interview-results" className="results-section">
      <div className="section-title">
        <h2>A little reflection goes a long way</h2>
        <span className="sample-badge">EXAMPLE RESULTS</span>
      </div>
      <SampleNotice />
      <div className="summary-card interview-summary">
        <span className="tool-icon">
          <MessageSquare size={25} />
        </span>
        <div>
          <p className="eyebrow">OVERALL SUMMARY</p>
          <h3>Clear experience. Bring your impact to the front.</h3>
          <p>
            You sound thoughtful and prepared. Use specific examples, keep the background brief, and
            end with what changed.
          </p>
        </div>
      </div>
      <div className="answer-results">
        {answers.map((answer, i) => (
          <article className="panel answer-card" key={answer.title}>
            <span className="eyebrow">ANSWER {i + 1}</span>
            <h3>{answer.title}</h3>
            <div className="answer-metrics">
              <div>
                <strong>
                  {answer.seconds}
                  <small> sec</small>
                </strong>
                <span>Answer length</span>
              </div>
              <div>
                <strong>{answer.pace}</strong>
                <span>Words per minute</span>
              </div>
              <div>
                <strong>{answer.fillers}</strong>
                <span>Filler words</span>
              </div>
            </div>
            <ul className="feedback-list">
              {answer.feedback.map((text) => (
                <li key={text}>
                  <Check size={14} />
                  {text}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </section>
  );
}
