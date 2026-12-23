import { useMemo, useState } from "react";
import { Check, Copy, Plus, RefreshCw, RotateCcw, Trash2 } from "lucide-react";

import type { CvDraft } from "@/lib/cv/draft";
import {
  addPoint,
  letterFacts,
  letterPage,
  letterText,
  removePoint,
  swapPoint,
  wordCount,
  writeLetter,
  type LetterChoices,
  type LetterLine,
} from "@/lib/cv/letter";
import { DownloadBar } from "./DownloadButtons";
import { PaperText } from "./PaperText";

/** The lines that a box beside the letter fills in. Typing there replaces an edit made by hand. */
const FILLS = { title: "opening", company: "opening", to: "to", why: "why" } as const;

/**
 * A cover letter for the pasted job, made of the person's own CV lines. Every line that claims
 * something shows where in the CV it comes from, and can be swapped for another, or rewritten.
 */
export function CoverLetter({
  draft,
  job,
  choices,
  onChoices,
}: {
  draft: CvDraft;
  job: string;
  choices: LetterChoices;
  onChoices: (choices: LetterChoices) => void;
}) {
  const facts = useMemo(() => letterFacts(draft, job), [draft, job]);
  const letter = useMemo(() => writeLetter(facts, choices), [facts, choices]);
  const page = useMemo(() => letterPage(letter, facts), [letter, facts]);
  const [active, setActive] = useState<string | null>(null);
  const [copied, setCopied] = useState<{ text: string; ok: boolean } | null>(null);
  if (!facts.points.length) return null;

  const text = letterText(letter, facts.name);
  const more = addPoint(facts, choices);
  // Under the last point or, when there is none left, where the first would go.
  const lastPoint = letter.map((l) => l.bullet).lastIndexOf(true);
  const addUnder =
    lastPoint >= 0 ? lastPoint : letter.findIndex((l) => l.id === "more" || l.id === "close") - 1;

  const fill = (key: keyof typeof FILLS, value: string) => {
    const { [FILLS[key]]: _replaced, ...edits } = choices.edits ?? {};
    onChoices({ ...choices, [key]: value, edits });
  };
  const edit = (id: string, value: string) =>
    onChoices({ ...choices, edits: { ...choices.edits, [id]: value } });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied({ text, ok: true });
    } catch {
      setCopied({ text, ok: false });
    }
  };

  const row = (line: LetterLine, i: number) => {
    const { pointId } = line;
    const swapped = pointId ? swapPoint(facts, choices, pointId) : null;
    return (
      <li key={line.id} className={`letter-line${line.bullet ? " is-bullet" : ""}`}>
        <PaperText
          value={line.text}
          label={line.bullet ? "Point" : "Paragraph"}
          onChange={(value) => edit(line.id, value)}
          onFocus={() => setActive(line.id)}
          onEmptyBackspace={() => pointId && onChoices(removePoint(facts, choices, pointId))}
        />
        {line.answers && line.answers.length > 0 && (
          <ul className="letter-answers" aria-label="The job asks for">
            {line.answers.slice(0, 3).map((a) => (
              <li key={a}>
                <Check size={12} aria-hidden="true" /> {a}
              </li>
            ))}
          </ul>
        )}
        {active === line.id && line.from && (
          <div className="paper-tools">
            <p>
              <strong>From your CV:</strong> {line.from}
            </p>
            {pointId && (
              <span>
                {swapped && (
                  <button
                    type="button"
                    onClick={() => {
                      onChoices(swapped);
                      const next = swapped.picks?.find(
                        (id) => !letter.some((l) => l.pointId === id),
                      );
                      setActive(next ? `point:${next}` : null);
                    }}
                  >
                    <RefreshCw size={14} aria-hidden="true" /> Use another line
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onChoices(removePoint(facts, choices, pointId))}
                >
                  <Trash2 size={14} aria-hidden="true" /> Remove
                </button>
              </span>
            )}
          </div>
        )}
        {i === addUnder && more && (
          <button type="button" className="letter-add" onClick={() => onChoices(more)}>
            <Plus size={14} aria-hidden="true" /> Add another line from your CV
          </button>
        )}
      </li>
    );
  };

  const box = (key: "title" | "company" | "to", label: string, placeholder: string) => (
    <label className="letter-field">
      {label}
      <input
        value={choices[key] ?? (key === "to" ? "" : facts[key])}
        placeholder={placeholder}
        maxLength={100}
        onChange={(e) => fill(key, e.target.value)}
      />
    </label>
  );

  return (
    <section id="cover-letter" className="panel clean-panel" aria-labelledby="letter-title">
      <div className="clean-head">
        <div>
          <h3 id="letter-title">Your cover letter for this job</h3>
          <p className="muted">
            Built from your own CV lines. Tap any line to see where it comes from.
          </p>
        </div>
        {Object.keys(choices).length > 0 && (
          <button type="button" className="text-button" onClick={() => onChoices({})}>
            <RotateCcw size={14} aria-hidden="true" /> Start again
          </button>
        )}
      </div>

      <DownloadBar page={page} what="Cover-Letter">
        <button type="button" className="button secondary letter-copy" onClick={() => void copy()}>
          {copied?.ok && copied.text === text ? (
            <Check size={15} aria-hidden="true" />
          ) : (
            <Copy size={15} aria-hidden="true" />
          )}
          <span aria-live="polite">
            {copied?.text === text ? (copied.ok ? "Copied" : "Could not copy") : "Copy"}
          </span>
        </button>
      </DownloadBar>

      <div className="clean-body letter-body">
        <aside className="clean-side letter-side">
          {box("title", "The job", "Job title")}
          {box("company", "Company", "Company name")}
          {box("to", "Who reads it", "Name, if you know it")}
          <label className="letter-field">
            Why this company?
            <textarea
              rows={3}
              maxLength={600}
              value={choices.why ?? ""}
              placeholder="One line only you can write."
              onChange={(e) => fill("why", e.target.value)}
            />
          </label>
          {facts.notClaimed.length > 0 && (
            <div className="letter-not">
              <h4>Not claimed: your CV does not show it</h4>
              <ul className="tailor-chips">
                {facts.notClaimed.slice(0, 8).map((k) => (
                  <li key={k} className="is-missing">
                    {k}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
        <div className="paper">
          <p className="letter-name">{facts.name}</p>
          <p className="letter-contact">{facts.contact.join(" | ")}</p>
          <ul className="letter-lines">{letter.map(row)}</ul>
          <p className="letter-sign">{facts.name}</p>
          <p className="letter-count">{wordCount(letter)} words</p>
        </div>
      </div>
    </section>
  );
}
