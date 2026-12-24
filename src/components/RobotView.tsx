import { useMemo, useState } from "react";
import { Check, X } from "lucide-react";
import { parseCv, type ParsedCv } from "@/lib/cv/parse";
import { robotFields, robotLines, robotNotes, type FileLayout } from "@/lib/cv/robot";

/**
 * What simple hiring software gets from the CV: the page beside the text it reads, the form
 * it fills in, and what gets in its way.
 */
export function RobotView({
  text,
  parsed,
  layout,
}: {
  text: string;
  parsed: ParsedCv;
  layout: FileLayout | null;
}) {
  const [side, setSide] = useState<"page" | "text">("text");
  const robotText = layout?.robotText ?? text;
  const { lines, fields, notes } = useMemo(() => {
    const mine = robotFields(parsed);
    return {
      lines: robotLines(robotText, text),
      // The form is filled in from what the software reads, not from what we worked out.
      fields: robotFields(robotText === text ? parsed : parseCv(robotText)).map((field, i) => ({
        ...field,
        lost: field.values.length === 0 && (mine[i]?.values.length ?? 0) > 0,
      })),
      notes: robotNotes(parsed, text, layout),
    };
  }, [parsed, text, robotText, layout]);

  const problems = notes.filter((n) => !n.ok).length;
  const mixed = lines.some((l) => l.mixed);
  const picture = layout?.picture ?? null;

  const reads = (
    <figure className="robot-side robot-reads" data-side="text">
      <figcaption>
        What simple software reads
        {mixed && <span className="kw-missing robot-key">mixed-up lines</span>}
      </figcaption>
      <div className="robot-text" role="region" aria-label="The text it reads" tabIndex={0}>
        {lines.map((line, i) =>
          line.mixed ? (
            <mark key={i} className="kw-missing">
              {line.text}
            </mark>
          ) : (
            <p key={i}>{line.text || "\u00a0"}</p>
          ),
        )}
      </div>
    </figure>
  );
  const form = (
    <figure className="robot-side">
      <figcaption>The form it fills in for you</figcaption>
      <dl className={`robot-form${picture ? " is-wide" : ""}`}>
        {fields.map((field) => (
          <div key={field.label} className={field.values.length ? "" : "robot-empty"}>
            <dt>{field.label}</dt>
            <dd>
              {field.values.length ? (
                field.values.map((value, i) => <span key={i}>{value}</span>)
              ) : (
                <span>
                  <X size={13} strokeWidth={2.6} aria-hidden="true" />
                  {field.lost ? "In your CV, but the software misses it" : "Not found"}
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </figure>
  );

  return (
    <section id="robot-view" className="panel robot-panel" aria-labelledby="robot-title">
      <h3 id="robot-title">
        {problems === 0
          ? "Hiring software can read this CV"
          : problems === 1
            ? "1 thing can trip up hiring software"
            : `${problems} things can trip up hiring software`}
      </h3>
      <p className="muted">
        Hiring systems differ. This shows the simplest kind.
        {!layout && " Upload the file instead of pasting to check its layout too."}
      </p>

      <ul className="robot-notes">
        {notes.map((note) => (
          <li key={note.id} className={note.ok ? "kw-same" : "kw-missing"}>
            {note.ok ? (
              <Check size={15} strokeWidth={2.6} aria-label="Good:" />
            ) : (
              <X size={15} strokeWidth={2.6} aria-label="Problem:" />
            )}
            <span>
              <strong>{note.title}</strong>
              {note.detail && <small>{note.detail}</small>}
            </span>
          </li>
        ))}
      </ul>

      <details className="robot-more" open={problems > 0}>
        <summary>See what it reads</summary>
        {picture ? (
          <>
            <div className="robot-switch" role="group" aria-label="Show">
              {(["page", "text"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={side === value}
                  onClick={() => setSide(value)}
                >
                  {value === "page" ? "What you see" : "What it reads"}
                </button>
              ))}
            </div>
            <div className="robot-pair" data-show={side}>
              <figure className="robot-side" data-side="page">
                <figcaption>What you see</figcaption>
                <div className="robot-page">
                  <img src={picture} alt="The first page of your CV" />
                </div>
              </figure>
              {reads}
            </div>
            {form}
          </>
        ) : (
          <div className="robot-pair">
            {reads}
            {form}
          </div>
        )}
      </details>
    </section>
  );
}
