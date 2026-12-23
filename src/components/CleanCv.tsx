import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Download, Plus, RotateCcw, Trash2 } from "lucide-react";
import { PLACEHOLDER } from "@/lib/ai/placeholders";
import { overallSummary, scoreLines, STRONG_LINE, type ScoredLine } from "@/lib/cv/checks";
import {
  addLineAfter,
  addSummary,
  buildDraft,
  draftChanges,
  draftToText,
  editLine,
  editRole,
  fileNameFor,
  leftOut,
  removeLine,
  scoredLines,
  SUMMARY_LINE,
  type CvDraft,
  type DraftLine,
} from "@/lib/cv/draft";
import type { CvReview } from "@/lib/cv/review";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Text that is typed straight on to the page and grows with what is in it. */
function PaperText({
  value,
  label,
  className = "",
  placeholder,
  field,
  onChange,
  onFocus,
  onEnter,
  onEmptyBackspace,
}: {
  value: string;
  label: string;
  className?: string;
  placeholder?: string;
  /** Marks the box of one line, so that it can be found and focused. */
  field?: string;
  onChange: (value: string) => void;
  onFocus?: () => void;
  onEnter?: () => void;
  onEmptyBackspace?: () => void;
}) {
  const box = useRef<HTMLTextAreaElement>(null);
  useIsoLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => {
      el.style.height = "0";
      el.style.height = `${el.scrollHeight}px`;
    };
    fit();
    if (typeof ResizeObserver === "undefined") return;
    let width = el.clientWidth;
    const watch = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      fit();
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, [value]);
  return (
    <textarea
      ref={box}
      rows={1}
      className={`paper-text ${className}`}
      aria-label={label}
      placeholder={placeholder}
      data-line={field}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\n+/g, " "))}
      onFocus={onFocus}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === "Enter") {
          e.preventDefault();
          onEnter?.();
        } else if (e.key === "Backspace" && !value && onEmptyBackspace) {
          e.preventDefault();
          onEmptyBackspace();
        }
      }}
    />
  );
}

type Saving = { state: "idle" | "working" } | { state: "saved" | "failed"; message: string };

function save(bytes: Uint8Array, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Makes the file here in the browser. The writers are loaded the first time they are needed. */
async function download(draft: CvDraft, kind: "docx" | "pdf"): Promise<string> {
  const name = `${fileNameFor(draft)}.${kind}`;
  if (import.meta.env.SSR) return name;
  if (kind === "docx") {
    const { draftToDocx } = await import("@/lib/cv/export-docx");
    save(
      draftToDocx(draft),
      name,
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
  } else {
    const { draftToPdf, loadFonts } = await import("@/lib/cv/export-pdf");
    save(await draftToPdf(draft, await loadFonts()), name, "application/pdf");
  }
  return name;
}

/**
 * The person's CV on a clean one-column page: edit any line, watch its score, and download
 * it as Word or PDF. The words are theirs; only the layout is ours.
 */
export function CleanCv({
  review,
  draft,
  onDraft,
  onReset,
  onCheck,
}: {
  review: CvReview;
  draft: CvDraft;
  onDraft: (draft: CvDraft) => void;
  onReset: () => void;
  onCheck: () => void;
}) {
  const panel = useRef<HTMLElement>(null);
  const [active, setActive] = useState<string | null>(null);
  const [focusNext, setFocusNext] = useState<string | null>(null);
  const [saving, setSaving] = useState<Saving>({ state: "idle" });
  const nextId = useRef(0);

  // The draft as it was before any edit, for what was tidied and what may be missing.
  const original = useMemo(() => buildDraft(review.parsed), [review]);
  const changes = useMemo(
    () => draftChanges(review.parsed, review.text, original),
    [review, original],
  );
  const missing = useMemo(() => leftOut(review.text, original, review.parsed), [review, original]);

  const { scores, now, weakest } = useMemo(() => {
    const lines = scoredLines(draft);
    const scored = scoreLines(lines.map((l) => l.text));
    const byId = new Map(lines.map((l, i) => [l.id, scored[i] as ScoredLine]));
    return {
      scores: byId,
      now: overallSummary(scored, review.parsed),
      weakest: lines
        .map((line) => ({ line, score: byId.get(line.id) as ScoredLine }))
        .filter(({ score }) => score.score < STRONG_LINE)
        .sort((a, b) => a.score.score - b.score.score)
        .slice(0, 3),
    };
  }, [draft, review]);

  const text = draftToText(draft);
  const toFill = text.match(PLACEHOLDER)?.length ?? 0;
  const edited = text !== draftToText(original);
  const beforeScore = review.overall.kind === "scored" ? review.overall.score : null;
  const nowScore = now.kind === "scored" ? now.score : null;

  const focusLine = (id: string) =>
    panel.current?.querySelector<HTMLTextAreaElement>(`[data-line="${CSS.escape(id)}"]`);
  useEffect(() => {
    if (!focusNext) return;
    const el = panel.current?.querySelector<HTMLTextAreaElement>(`[data-line="${focusNext}"]`);
    el?.focus();
    setFocusNext(null);
  }, [focusNext, draft]);

  const change = (next: CvDraft) => {
    onDraft(next);
    if (saving.state !== "idle") setSaving({ state: "idle" });
  };
  const addAfter = (id: string) => {
    const newId = `n${Date.now()}-${(nextId.current += 1)}`;
    change(addLineAfter(draft, id, newId));
    setFocusNext(newId);
  };

  const onDownload = async (kind: "docx" | "pdf") => {
    setSaving({ state: "working" });
    try {
      const name = await download(draft, kind);
      setSaving({ state: "saved", message: `${name} is in your downloads.` });
    } catch (error) {
      // Only our own fixed message is shown: nothing from the CV is ever put into an error.
      const known = error instanceof Error && error.name === "PdfLettersError";
      setSaving({
        state: "failed",
        message: known ? error.message : "That did not work. Try again, or pick the other format.",
      });
    }
  };

  const lineRow = (line: DraftLine) => {
    const score = scores.get(line.id);
    const open = active === line.id;
    const strong = score && score.score >= STRONG_LINE;
    return (
      <li key={line.id} className={`paper-line${line.bullet ? " is-bullet" : ""}`}>
        <PaperText
          value={line.text}
          label={line.bullet ? "Bullet" : "Line"}
          field={line.id}
          placeholder={
            line.id === SUMMARY_LINE
              ? "Two lines: your role, your years of experience, and what you do best."
              : "What did you do, and what changed?"
          }
          onChange={(value) => change(editLine(draft, line.id, value))}
          onFocus={() => setActive(line.id)}
          onEnter={() => addAfter(line.id)}
          onEmptyBackspace={() => change(removeLine(draft, line.id))}
        />
        {score && (
          <span className={`paper-score ${strong ? "kw-same" : "kw-close"}`}>
            {score.score}
            <small>/10</small>
          </span>
        )}
        {open && (
          <div className="paper-tools">
            {score && (
              <p aria-live="polite">
                {score.missing.length ? (
                  <>
                    <strong>To do:</strong> {score.missing.slice(0, 2).join(" · ")}
                  </>
                ) : (
                  <strong>This line has it all.</strong>
                )}
              </p>
            )}
            <span>
              <button type="button" onClick={() => addAfter(line.id)}>
                <Plus size={14} aria-hidden="true" /> Add a line
              </button>
              <button type="button" onClick={() => change(removeLine(draft, line.id))}>
                <Trash2 size={14} aria-hidden="true" /> Remove
              </button>
            </span>
          </div>
        )}
      </li>
    );
  };

  return (
    <section id="clean-cv" className="panel clean-panel" aria-labelledby="clean-title" ref={panel}>
      <div className="clean-head">
        <div>
          <h3 id="clean-title">Your clean CV</h3>
          <p className="muted">
            Your own words on a page that people and software can both read. Tap any line to improve
            it.
          </p>
        </div>
        {edited && (
          <button type="button" className="text-button" onClick={onReset}>
            <RotateCcw size={14} aria-hidden="true" /> Undo all edits
          </button>
        )}
      </div>

      <div className="clean-bar">
        <p className="clean-score" aria-live="polite">
          {beforeScore !== null && nowScore !== null ? (
            <>
              <span className="sr-only">Score:</span>
              {nowScore !== beforeScore && (
                <>
                  <s>
                    <span className="sr-only">was </span>
                    {beforeScore}
                  </s>
                  <ArrowRight size={15} aria-label="now" />
                </>
              )}
              <strong data-testid="clean-score">{nowScore}</strong>
              <small>/ 100</small>
            </>
          ) : (
            <small>Too few bullets to score</small>
          )}
        </p>
        <div className="clean-downloads">
          <button
            type="button"
            className="button secondary"
            disabled={saving.state === "working"}
            onClick={() => void onDownload("docx")}
          >
            <Download size={15} aria-hidden="true" /> Word
            <span className="sr-only"> file: download</span>
          </button>
          <button
            type="button"
            className="button primary"
            disabled={saving.state === "working"}
            onClick={() => void onDownload("pdf")}
          >
            <Download size={15} aria-hidden="true" /> PDF
            <span className="sr-only"> file: download</span>
          </button>
        </div>
      </div>
      <p
        aria-live="polite"
        className={`clean-status${saving.state === "failed" ? " is-error" : ""}`}
      >
        {"message" in saving && saving.message}
      </p>

      {toFill > 0 && (
        <p className="clean-warning">
          {toFill} {toFill === 1 ? "part" : "parts"} in [brackets] still{" "}
          {toFill === 1 ? "needs" : "need"} your own facts.
        </p>
      )}

      <div className="clean-body">
        <div className="paper">
          <PaperText
            className="paper-name"
            label="Name"
            placeholder="Your name"
            value={draft.name}
            onChange={(name) => change({ ...draft, name })}
          />
          <PaperText
            className="paper-title"
            label="Headline"
            placeholder="Your headline, such as the job you want (optional)"
            value={draft.title}
            onChange={(title) => change({ ...draft, title })}
          />
          <PaperText
            className="paper-contact"
            label="Contact details"
            placeholder="City | Phone | Email | LinkedIn"
            value={draft.contact.join(" | ")}
            onChange={(value) => change({ ...draft, contact: value.split(/ ?\| ?/) })}
          />
          {!draft.sections.some((s) => s.kind === "summary") && (
            <button
              type="button"
              className="paper-add"
              onClick={() => {
                change(addSummary(draft));
                setFocusNext(SUMMARY_LINE);
              }}
            >
              <Plus size={15} aria-hidden="true" /> Add a summary
            </button>
          )}
          {draft.sections.map((section) => (
            <div key={section.id} className="paper-section">
              <h4>{section.heading}</h4>
              {section.lines.length > 0 && <ul>{section.lines.map(lineRow)}</ul>}
              {section.roles.map((role) => (
                <div key={role.id} className="paper-role">
                  <div className="paper-role-head">
                    <PaperText
                      label="Job title and company"
                      value={role.heading}
                      onChange={(heading) => change(editRole(draft, role.id, { heading }))}
                    />
                    <PaperText
                      className="paper-dates"
                      label="Dates"
                      placeholder="Apr 2019 – Mar 2022"
                      value={role.dates}
                      onChange={(dates) => change(editRole(draft, role.id, { dates }))}
                    />
                  </div>
                  <ul>{role.lines.map(lineRow)}</ul>
                </div>
              ))}
            </div>
          ))}
        </div>

        <aside className="clean-side">
          {weakest.length > 0 && (
            <div>
              <h4>Improve these next</h4>
              <ul className="clean-next">
                {weakest.map(({ line, score }) => (
                  <li key={line.id}>
                    <button
                      type="button"
                      onClick={() => {
                        const el = focusLine(line.id);
                        el?.focus({ preventScroll: true });
                        el?.scrollIntoView?.({ block: "center" });
                      }}
                    >
                      <span>{line.text}</span>
                      <small>{score.missing[0]}</small>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div>
            <h4>Tidied for you</h4>
            <ul className="clean-list">
              {[...changes, "One column, plain bullets, no boxes or tables"].map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </div>
          {missing.length > 0 && (
            <div>
              <h4>Check these lines</h4>
              <p className="muted">We could not place them. Add them back if you need them.</p>
              <ul className="clean-list">
                {missing.slice(0, 6).map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>
          )}
          {edited && (
            <button type="button" className="button secondary clean-check" onClick={onCheck}>
              Check this version <ArrowRight size={15} aria-hidden="true" />
            </button>
          )}
        </aside>
      </div>
    </section>
  );
}
