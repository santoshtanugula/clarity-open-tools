import { useState, type ReactNode, type Ref } from "react";
import { Check, Circle, ArrowUpRight } from "lucide-react";
import { SampleNotice } from "./PageHeading";
import { SAMPLE_REVIEW } from "./CVSample";
import type { CheckItem, Overall, ScoredLine } from "@/lib/cv/checks";
import type { CvReview } from "@/lib/cv/review";

/** How many lines are shown before the "show all" control. */
const FIRST_LINES = 12;

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Summary({ overall }: { overall: Overall }) {
  if (overall.kind === "too-few") {
    return (
      <div className="summary-card">
        <div>
          <p className="eyebrow">NOT ENOUGH TO SCORE</p>
          <h3>{overall.headline}</h3>
          <p>{overall.message}</p>
        </div>
      </div>
    );
  }
  return (
    <div className="summary-card">
      <div className="score-ring">
        <strong data-testid="overall-score">{overall.score}</strong>
        <span>/ 100</span>
      </div>
      <div>
        <p className="eyebrow">AVERAGE LINE STRENGTH</p>
        <h3>{overall.headline}</h3>
        <p className="text-[13px]">{overall.advice}</p>
        <p className="mt-2 max-w-[640px] text-[12px] text-muted-foreground">
          {overall.explanation}
        </p>
        <p>
          {count(overall.linesChecked, "line", "lines")} checked · {overall.strongLines}{" "}
          {overall.strongLines === 1 ? "scores" : "score"} 7 or more
        </p>
      </div>
    </div>
  );
}

function Line({ line, position }: { line: ScoredLine; position: number }) {
  return (
    <article className="cv-line">
      <div className="line-top">
        <span className="line-number">{String(position).padStart(2, "0")}</span>
        <p className="[overflow-wrap:anywhere]">{line.text}</p>
        <span
          className={`line-score ${line.score < 7 ? "needs-work" : ""}`}
          data-testid="line-score"
        >
          {line.score}
          <small>/10</small>
        </span>
      </div>
      <div className="line-evidence">
        <p>
          <Check size={14} />
          <strong>Has</strong>{" "}
          {line.has.length ? line.has.join(" · ") : "Nothing from our list yet"}
        </p>
        <p>
          <Circle size={12} />
          <strong>Missing</strong>{" "}
          {line.missing.length ? line.missing.join(" · ") : "Nothing. This line has it all."}
        </p>
      </div>
    </article>
  );
}

function FixItem({ item }: { item: CheckItem }) {
  const fix = item.level === "fix";
  return (
    <li>
      <label className="checklist">
        <input type="checkbox" />
        <span className="min-w-0">
          <span
            className={`mr-2 inline-block rounded px-1.5 py-0.5 align-middle text-[9px] font-semibold tracking-wide uppercase ${
              fix
                ? "bg-[var(--accent)] text-[var(--warm-text)]"
                : "bg-[var(--soft-teal)] text-primary"
            }`}
          >
            {fix ? "Fix" : "Improve"}
          </span>
          <span className="font-medium">{item.title}</span>
          {item.detail && (
            <span className="mt-1 block text-[11px] text-muted-foreground">{item.detail}</span>
          )}
          {item.examples?.map((example) => (
            <span
              key={example}
              className="mt-1.5 block border-l-2 border-border pl-2 text-[11px] text-muted-foreground [overflow-wrap:anywhere]"
            >
              {example}
            </span>
          ))}
        </span>
      </label>
    </li>
  );
}

/** The fit card from the original example. It is only ever shown with the sample. */
function SampleFit() {
  return (
    <section className="panel fit-panel">
      <p className="eyebrow">SAMPLE JOB FIT · PRODUCT MANAGER</p>
      <h3>
        Apply after one fix <ArrowUpRight size={20} />
      </h3>
      <p>Your experience matches most of the role. Make your product ownership more explicit.</p>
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
  );
}

function FitPrompt() {
  return (
    <section className="panel fit-panel" aria-labelledby="fit-title">
      <p className="eyebrow">JOB FIT</p>
      <h3 id="fit-title">See how a job fits</h3>
      <p>Paste a job description in step 2 above, then press “Check my fit”.</p>
    </section>
  );
}

/** Plain notes on anything we could not read, so nothing is passed off as certain. */
function readingNotes(review: CvReview): string[] {
  const { parsed, lines, pages } = review;
  const notes: string[] = [];
  const read = [
    pages === null ? "" : count(pages, "page", "pages"),
    count(parsed.roles.length, "role", "roles"),
    count(lines.length, "achievement line", "achievement lines"),
  ].filter(Boolean);
  notes.push(`What we read from your CV: ${read.join(" · ")}.`);
  if (!parsed.experienceHeadingFound) {
    notes.push(
      "We could not find a work experience heading, so we looked for roles by their dates and for bulleted lines.",
    );
  }
  if (parsed.roles.length === 0 && lines.length > 0) {
    notes.push("We could not find any roles with dates, so the date checks were skipped.");
  }
  if (parsed.truncated)
    notes.push("Your text was very long, so we read only the first part of it.");
  return notes;
}

interface CVResultsProps {
  /** The person's own results, or null to show the example. */
  review: CvReview | null;
  /** The job-fit card for the person's own results. */
  fit?: ReactNode;
  headingRef?: Ref<HTMLHeadingElement>;
}

export function CVResults({ review, fit, headingRef }: CVResultsProps) {
  const [showAll, setShowAll] = useState(false);
  const sample = review === null;
  const shown = review ?? SAMPLE_REVIEW;

  // Weakest first, so the lines that need most work are at the top.
  const ordered = shown.lines
    .map((line, i) => ({ line, i }))
    .sort((a, b) => a.line.score - b.line.score || a.i - b.i);
  const visible = showAll ? ordered : ordered.slice(0, FIRST_LINES);

  return (
    <section id="cv-results" className="results-section" aria-labelledby="cv-results-title">
      <div className="section-title">
        <h2 id="cv-results-title" ref={headingRef} tabIndex={-1}>
          Your CV, a little clearer
        </h2>
        {sample && <span className="sample-badge">EXAMPLE RESULTS</span>}
      </div>
      {sample ? (
        <SampleNotice>
          These are example results from a made-up CV. Check your own CV above and your results will
          replace them.
        </SampleNotice>
      ) : (
        <div className="mb-5 text-[12px] leading-relaxed text-muted-foreground">
          {readingNotes(shown).map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      )}
      <Summary overall={shown.overall} />
      <div className="panel">
        <h3>Line-by-line review</h3>
        <p className="muted">
          {sample
            ? "A few example lines from a made-up CV."
            : "Weakest lines first. Each line is scored out of 10 by the same fixed rules."}
        </p>
        {ordered.length === 0 ? (
          <p className="muted">We did not find any achievement lines to review.</p>
        ) : (
          <div className="cv-lines">
            {visible.map(({ line, i }, position) => (
              <Line key={i} line={line} position={position + 1} />
            ))}
          </div>
        )}
        {ordered.length > FIRST_LINES && (
          <button
            type="button"
            className="text-button mt-3"
            aria-expanded={showAll}
            onClick={() => setShowAll((open) => !open)}
          >
            {showAll ? "Show fewer lines" : `Show all ${ordered.length} lines`}
          </button>
        )}
      </div>
      <div className="results-grid">
        <section className="panel fix-panel" aria-labelledby="fix-first-title">
          <p className="eyebrow">SMALL CHANGES, BIGGER CLARITY</p>
          <h3 id="fix-first-title">Fix first</h3>
          {shown.checks.length === 0 ? (
            <p className="muted">
              Our checks found nothing to fix. Work through the weakest lines above.
            </p>
          ) : (
            <ul className="m-0 list-none p-0">
              {shown.checks.map((item) => (
                <FixItem key={item.id} item={item} />
              ))}
            </ul>
          )}
        </section>
        {sample ? <SampleFit /> : (fit ?? <FitPrompt />)}
      </div>
    </section>
  );
}
