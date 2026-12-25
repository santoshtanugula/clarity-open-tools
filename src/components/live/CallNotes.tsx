import { ArrowRight, ChevronDown, Phone, RotateCcw, Sparkles } from "lucide-react";

import { LevelPill } from "../Scorecard";
import { buildReport } from "@/lib/interview/report";
import type { Scorecard } from "@/lib/interview/scorecard";
import type { AskedQuestion } from "@/lib/interview/useInterview";
import type { CallResult } from "@/lib/live/call";
import { callSummary, formatClock, momentNotes, oneThing } from "@/lib/live/notes";

/** After the call: the one thing to fix, then what happened, moment by moment. */
export function CallNotes({
  result,
  card,
  before,
  onAgain,
  onNew,
}: {
  result: CallResult;
  card: Scorecard;
  before: Scorecard | null;
  onAgain: (question: AskedQuestion) => void;
  onNew: () => void;
}) {
  const notes = momentNotes(result, card);
  const answered = notes.some((note) => note.level !== null);
  const thing = oneThing(result, card);
  const target = thing && result.moments[thing.index];
  const moved = notes.flatMap((note) => {
    const was = before?.answers.find((a) => a.question === note.moment.question.text && !a.skipped);
    return was && note.level && was.level !== note.level
      ? [{ was: was.level, now: note.level, note }]
      : [];
  });

  return (
    <section className="call-notes" aria-labelledby="call-notes-title">
      <h1 id="call-notes-title" tabIndex={-1}>
        {!answered ? "No answers this time" : thing ? "The one thing to fix" : "Nothing big to fix"}
      </h1>
      <p className="live-note">{callSummary(result, buildReport(result.answers))}</p>

      {moved.map(({ was, now, note }) => (
        <p className="call-moved" key={note.index}>
          <LevelPill level={was} /> <ArrowRight size={18} aria-label="is now" />{" "}
          <LevelPill level={now} />
          <span>{note.moment.question.text}</span>
        </p>
      ))}

      <div className="call-one">
        {!answered ? (
          <p>She did not hear an answer. Check your microphone, or type your answers instead.</p>
        ) : thing ? (
          <>
            <p className="call-fix">{thing.title}</p>
            <p>{thing.text}</p>
          </>
        ) : (
          <p>Every answer held up under the rules below. Try a tougher interviewer next.</p>
        )}
        <div className="call-actions">
          {target && (
            <button
              type="button"
              className="button primary"
              onClick={() => onAgain(target.question)}
            >
              <RotateCcw size={17} aria-hidden="true" /> Take that question again
            </button>
          )}
          <button
            type="button"
            className={`button ${target ? "secondary" : "primary"}`}
            onClick={onNew}
          >
            <Phone size={17} aria-hidden="true" /> New interview
          </button>
        </div>
      </div>

      {notes.length > 0 && (
        <>
          <h2>How the call went</h2>
          <p className="live-note">Marked by fixed rules, on how you told it.</p>
          <div className="call-strip" aria-hidden="true">
            {notes.map((note) => (
              <span
                key={note.index}
                data-level={note.level ?? 0}
                style={{ flexGrow: note.length }}
              />
            ))}
          </div>
          <ol className="call-moments">
            {notes.map(({ index, moment, title, level }) => (
              <li key={index}>
                <details>
                  <summary>
                    <time>{formatClock(moment.at)}</time>
                    <span>
                      <strong>{title}</strong>
                      <small>{moment.question.text}</small>
                    </span>
                    {level && <LevelPill level={level} />}
                    <ChevronDown size={18} aria-hidden="true" />
                  </summary>
                  <div className="call-said">
                    {moment.said.map((said, i) => (
                      <p key={i} data-who={said.who} data-kind={said.kind}>
                        <b>{said.who === "her" ? "Kavita" : "You"}</b>
                        <span>
                          {said.text}
                          {said.ai && (
                            <small className="call-ai">
                              <Sparkles size={12} aria-hidden="true" /> AI
                            </small>
                          )}
                        </span>
                      </p>
                    ))}
                  </div>
                </details>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
