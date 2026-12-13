import { Check, Circle, ArrowUpRight } from "lucide-react";
import { SampleNotice } from "./PageHeading";
const lines = [
  {
    text: "Led a team of 8 to reduce customer onboarding time by 32%.",
    score: 9,
    has: "Action · Team size · Measurable impact",
    missing: "Time frame",
  },
  {
    text: "Managed cross-functional projects for enterprise clients.",
    score: 6,
    has: "Action · Relevant experience",
    missing: "Project scale · Measurable outcome",
  },
  {
    text: "Responsible for weekly reporting and stakeholder updates.",
    score: 4,
    has: "Responsibility · Stakeholder communication",
    missing: "Ownership · Business impact",
  },
];
export function CVResults() {
  return (
    <section id="cv-results" className="results-section">
      <div className="section-title">
        <h2>Your CV, a little clearer</h2>
        <span className="sample-badge">EXAMPLE RESULTS</span>
      </div>
      <SampleNotice />
      <div className="summary-card">
        <div className="score-ring">
          <strong>72</strong>
          <span>/ 100</span>
        </div>
        <div>
          <p className="eyebrow">OVERALL SUMMARY</p>
          <h3>A good foundation. Make the impact clearer.</h3>
          <p>
            Your experience comes through. Add measurable outcomes to show what changed because of
            your work.
          </p>
        </div>
      </div>
      <div className="panel">
        <h3>Line-by-line review</h3>
        <p className="muted">A few example lines from a sample CV.</p>
        <div className="cv-lines">
          {lines.map((line, i) => (
            <article className="cv-line" key={line.text}>
              <div className="line-top">
                <span className="line-number">0{i + 1}</span>
                <p>{line.text}</p>
                <span className={`line-score ${line.score < 7 ? "needs-work" : ""}`}>
                  {line.score}
                  <small>/10</small>
                </span>
              </div>
              <div className="line-evidence">
                <p>
                  <Check size={14} />
                  <strong>Has</strong> {line.has}
                </p>
                <p>
                  <Circle size={12} />
                  <strong>Missing</strong> {line.missing}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
      <div className="results-grid">
        <section className="panel fix-panel">
          <p className="eyebrow">SMALL CHANGES, BIGGER CLARITY</p>
          <h3>Fix first</h3>
          <label className="checklist">
            <input type="checkbox" />
            Add a measurable outcome to your project experience.
          </label>
          <label className="checklist">
            <input type="checkbox" />
            Replace “Responsible for” with what you actually did.
          </label>
          <label className="checklist">
            <input type="checkbox" />
            Include the time frame for your onboarding result.
          </label>
        </section>
        <section className="panel fit-panel">
          <p className="eyebrow">SAMPLE JOB FIT · PRODUCT MANAGER</p>
          <h3>
            Apply after one fix <ArrowUpRight size={20} />
          </h3>
          <p>
            Your experience matches most of the role. Make your product ownership more explicit.
          </p>
          <div className="fit-list">
            <p>
              <Check size={15} />
              <strong>Must-haves met</strong>
            </p>
            <span>Cross-functional leadership · 5+ years’ experience · Stakeholder management</span>
            <p>
              <Circle size={13} />
              <strong>Missing</strong>
            </p>
            <span>Clear evidence of roadmap ownership</span>
          </div>
        </section>
      </div>
    </section>
  );
}
