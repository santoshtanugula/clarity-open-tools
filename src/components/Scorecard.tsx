import type { ReactNode } from "react";
import { ArrowRight, RotateCcw, Sparkles } from "lucide-react";

import { LEVEL_LABELS, type AreaMark, type Level, type Scorecard } from "@/lib/interview/scorecard";

export function LevelPill({ level }: { level: Level }) {
  return (
    <span className="level-pill" data-level={level}>
      {LEVEL_LABELS[level]}
    </span>
  );
}

/** Four blocks, as many filled as the level. The word beside it says the same. */
function LevelBar({ level }: { level: Level }) {
  return (
    <span className="level-bar" data-level={level} aria-hidden="true">
      {[1, 2, 3, 4].map((n) => (
        <span key={n} className={n <= level ? "on" : ""} />
      ))}
    </span>
  );
}

/** Shown while the AI is marking, so that no score appears and then changes. */
export function ScorecardMarking({ done, of }: { done: number; of: number }) {
  return (
    <div className="scorecard is-marking" role="status">
      <div className="scorecard-top">
        <span
          className="score-ring"
          style={{ "--score": (done / of) * 100 } as React.CSSProperties}
        >
          <strong>
            {done}/{of}
          </strong>
          <span>marked</span>
        </span>
        <div>
          <h3>{done < of ? "Marking your answers…" : "Writing your verdict…"}</h3>
          <p>An AI interviewer is reading every answer. Your notes are ready below.</p>
        </div>
      </div>
    </div>
  );
}

function AreaCard({
  area,
  before,
  linked,
}: {
  area: AreaMark;
  before: Scorecard | null;
  linked: boolean;
}) {
  return (
    <li className="area-card">
      <div className="area-head">
        <h4>{area.label}</h4>
        <LevelPill level={area.level} />
      </div>
      <LevelBar level={area.level} />
      <p className="area-checks">{area.checks}</p>
      {area.why && <p className="area-why">{area.why}</p>}
      {area.answers.map((answer) => {
        const was = before?.answers.find((a) => a.question === answer.question && !a.skipped);
        return (
          <div className="area-answer" key={answer.index}>
            {linked ? (
              <a href={`#answer-${answer.index + 1}`}>
                <b>{answer.index + 1}</b> {answer.question}
              </a>
            ) : (
              <span>
                <b>{answer.index + 1}</b> {answer.question}
              </span>
            )}
            {was && was.level !== answer.level && (
              <p className="area-moved" data-up={answer.level > was.level}>
                {LEVEL_LABELS[was.level]} <ArrowRight size={13} aria-label="to" />{" "}
                {LEVEL_LABELS[answer.level]}
              </p>
            )}
            {answer.fix && (
              <p className="area-fix">
                <strong>Do better:</strong> {answer.fix}
              </p>
            )}
          </div>
        );
      })}
    </li>
  );
}

/** The verdict, what this kind of interview checks, and what to fix first. */
export function ScorecardView({
  card,
  before = null,
  note,
  offer,
  onPractiseWeak,
}: {
  card: Scorecard;
  /** An earlier scorecard with the same questions. Compared only when marked the same way. */
  before?: Scorecard | null;
  note?: string;
  offer?: ReactNode;
  /** Left out for the example, which has no answers to go to or try again. */
  onPractiseWeak?: (() => void) | undefined;
}) {
  const { verdict, score, source } = card;
  const same = before?.source === source ? before : null;
  return (
    <section className="scorecard" aria-label="Your scorecard" data-verdict={verdict.id}>
      <div className="scorecard-top">
        {score !== null && (
          <span className="score-ring" style={{ "--score": score } as React.CSSProperties}>
            <strong data-testid="interview-score">{score}</strong>
            <span>out of 100</span>
          </span>
        )}
        <div>
          <p className="scorecard-by">
            {source === "ai" ? (
              <>
                <Sparkles size={13} aria-hidden="true" /> AI interviewer’s verdict
              </>
            ) : (
              "How you told it, by fixed rules"
            )}
          </p>
          <h3>{verdict.title}</h3>
          {verdict.why && <p>{verdict.why}</p>}
        </div>
      </div>
      {offer}
      {card.priorities.length > 0 && (
        <div className="scorecard-first">
          <h4>Fix these first</h4>
          <ol>
            {card.priorities.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ol>
        </div>
      )}
      {score !== null && (
        <>
          <h4 className="scorecard-title">What this interview checks</h4>
          <ul className="area-grid">
            {card.areas.map((area) => (
              <AreaCard key={area.id} area={area} before={same} linked={note !== undefined} />
            ))}
          </ul>
        </>
      )}
      {score !== null && card.untested.length > 0 && (
        <p className="scorecard-note">Not asked this time: {card.untested.join(", ")}.</p>
      )}
      {note && <p className="scorecard-note">{note}</p>}
      <p className="scorecard-note">
        {source === "ai"
          ? "The AI marks each answer and can be wrong. The score is added up the same way every time. It is practice, not a prediction."
          : "Fixed rules hear how an answer is told. They cannot tell if it was right for the question."}
      </p>
      {onPractiseWeak && score !== null && (
        <button type="button" className="button primary" onClick={onPractiseWeak}>
          <RotateCcw size={16} aria-hidden="true" /> Try my weak answers again
        </button>
      )}
    </section>
  );
}
