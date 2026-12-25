import { useState } from "react";
import { Check, EqualApproximately, X } from "lucide-react";
import {
  keywordNote,
  type JobKeyword,
  type KeywordMatch,
  type KeywordStatus,
} from "@/lib/cv/keywords";

const GROUPS: { status: KeywordStatus; label: string; short: string }[] = [
  { status: "missing", label: "Not in your CV", short: "missing" },
  { status: "close", label: "Said another way", short: "close" },
  { status: "same", label: "In your CV", short: "matched" },
];

const ICONS = { same: Check, close: EqualApproximately, missing: X };

function StatusIcon({ status, size = 13 }: { status: KeywordStatus; size?: number }) {
  const Icon = ICONS[status];
  return <Icon size={size} strokeWidth={2.6} aria-hidden="true" />;
}

function Detail({ keyword }: { keyword: JobKeyword }) {
  return (
    <div className={`kw-detail kw-${keyword.status}`} aria-live="polite">
      <p className="kw-detail-title">
        <StatusIcon status={keyword.status} size={15} />
        <strong>{keyword.text}</strong>
        <span>
          {keyword.inPart
            ? keyword.kind === "must"
              ? "Part of a must-have"
              : "Part of a nice to have"
            : keyword.kind === "must"
              ? "Must-have"
              : "Nice to have"}
        </span>
      </p>
      <p>{keywordNote(keyword)}</p>
      {keyword.cvLine && (
        <blockquote>
          <span className="sr-only">From your CV: </span>
          {keyword.cvLine}
        </blockquote>
      )}
    </div>
  );
}

/**
 * The job post with its keywords coloured by how they show in the CV: green for the same
 * words, amber for said another way, red for missing. Each status also has its own icon and
 * underline, so nothing depends on colour alone.
 */
export function JobKeywords({ match, sample = false }: { match: KeywordMatch; sample?: boolean }) {
  const { keywords, pieces, counts } = match;
  const [chosen, setChosen] = useState<string | null>(null);
  // Start on the keyword worth most: the first missing must-have.
  const selected =
    keywords.find((k) => k.id === chosen) ??
    keywords.find((k) => k.status === "missing") ??
    keywords.find((k) => k.status === "close") ??
    keywords[0];
  const byId = new Map(keywords.map((k) => [k.id, k]));
  if (!selected) return null;

  return (
    <section
      className="panel kw-panel"
      aria-label={sample ? "Sample job keywords" : "Job keywords"}
      data-testid="job-keywords"
    >
      <div className="kw-head">
        <h3>
          {counts.same} of {keywords.length} job keywords are in your CV
        </h3>
        <div className="kw-bar" aria-hidden="true">
          {(["same", "close", "missing"] as const).map(
            (status) =>
              counts[status] > 0 && (
                <span
                  key={status}
                  className={`kw-${status}`}
                  style={{ flexGrow: counts[status] }}
                />
              ),
          )}
        </div>
        <ul className="kw-legend">
          {[...GROUPS].reverse().map(({ status, short }) => (
            <li key={status} className={`kw-${status}`}>
              <StatusIcon status={status} /> <strong>{counts[status]}</strong> {short}
            </li>
          ))}
        </ul>
      </div>

      <div className="kw-body">
        <div className="kw-side">
          <Detail keyword={selected} />
          {GROUPS.map(({ status, label }) => {
            const group = keywords.filter((k) => k.status === status);
            if (!group.length) return null;
            return (
              <div key={status} role="group" aria-label={label} className="kw-group">
                <p>{label}</p>
                <div className="kw-chips">
                  {group.map((k) => (
                    <button
                      type="button"
                      key={k.id}
                      className={`kw-chip kw-${status}`}
                      aria-pressed={k.id === selected.id}
                      onClick={() => setChosen(k.id)}
                    >
                      <StatusIcon status={status} /> {k.text}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        <div className="kw-post" role="region" aria-label="The job post" tabIndex={0}>
          {pieces.map((piece, i) => {
            const keyword = piece.keywordId ? byId.get(piece.keywordId) : undefined;
            if (!keyword) return <span key={i}>{piece.text}</span>;
            return (
              // The same choice is offered by the buttons beside the post, which the keyboard reaches.
              <mark
                key={i}
                className={`kw-${keyword.status}${keyword.id === selected.id ? " kw-on" : ""}`}
                onClick={() => setChosen(keyword.id)}
              >
                {piece.text}
              </mark>
            );
          })}
        </div>
      </div>
    </section>
  );
}
