import { StarPrompt } from "./StarPrompt";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import { ArrowRight, Check, Circle } from "lucide-react";
import { SampleNotice } from "./PageHeading";
import { CVFit } from "./CVFit";
import { SAMPLE_FIT, SAMPLE_REVIEW } from "./CVSample";
import type { CheckItem, Overall, ScoredLine } from "@/lib/cv/checks";
import type { CvReview } from "@/lib/cv/review";

/** How many lines are shown before the "show all" control. */
const FIRST_LINES = 5;
/** One or two more are simply shown: a button for them saves nobody anything. */
const WORTH_FOLDING = FIRST_LINES + 3;

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Summary({ overall }: { overall: Overall }) {
  if (overall.kind === "too-few") {
    return (
      <div className="summary-card" id="cv-score">
        <div>
          <p className="eyebrow">NOT ENOUGH TO SCORE</p>
          <h3>{overall.headline}</h3>
          <p>{overall.message}</p>
        </div>
      </div>
    );
  }
  return (
    <div className="summary-card" id="cv-score">
      <div className="score-ring" style={{ "--score": overall.score } as CSSProperties}>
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

/** The most useful things to add come first. The rest wait behind a tap. */
const FIRST_MISSING = 2;

function Line({
  line,
  position,
  action,
}: {
  line: ScoredLine;
  position: number;
  /** Extra controls under the line, such as the optional AI rewrite. */
  action?: ReactNode;
}) {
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
          <span>{line.has.length ? line.has.join(" · ") : "Nothing from our list yet"}</span>
        </p>
        <p>
          <Circle size={12} />
          <strong>Missing</strong>{" "}
          <span>
            {line.missing.length
              ? line.missing.slice(0, FIRST_MISSING).join(" · ")
              : "Nothing. This line has it all."}
          </span>
        </p>
        {line.missing.length > FIRST_MISSING && (
          <details className="line-more">
            <summary>
              {line.missing.length - FIRST_MISSING} more{" "}
              {line.missing.length - FIRST_MISSING === 1 ? "idea" : "ideas"}
            </summary>
            {line.missing.slice(FIRST_MISSING).join(" · ")}
          </details>
        )}
      </div>
      {action}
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

/** The four steps of a person's results, in the order they are useful. */
export type ResultsStep = "check" | "fix" | "apply" | "practise";
const STEPS: { id: ResultsStep; label: string }[] = [
  { id: "check", label: "Check" },
  { id: "fix", label: "Fix" },
  { id: "apply", label: "Apply" },
  { id: "practise", label: "Practise" },
];

function StepBar({ step, onStep }: { step: ResultsStep; onStep: (step: ResultsStep) => void }) {
  return (
    <nav className="results-nav" aria-label="Your results">
      {STEPS.map(({ id, label }) => (
        <button
          type="button"
          key={id}
          aria-current={step === id ? "step" : undefined}
          onClick={() => onStep(id)}
        >
          {label}
        </button>
      ))}
    </nav>
  );
}

/** One step of the results. The others stay in place, out of sight, so no edit is lost. */
function Step({
  id,
  now,
  next,
  children,
}: {
  id: ResultsStep;
  now: ResultsStep;
  next?: { title: string; why: string; go: () => void };
  children: ReactNode;
}) {
  return (
    <section
      id={`step-${id}`}
      className="results-step"
      aria-label={STEPS.find((s) => s.id === id)?.label}
      tabIndex={-1}
      hidden={now !== id}
    >
      {children}
      {next && (
        <div className="next-step">
          <p>{next.why}</p>
          <button type="button" className="button primary" onClick={next.go}>
            {next.title} <ArrowRight size={16} />
          </button>
        </div>
      )}
    </section>
  );
}

function FitPrompt() {
  return (
    <section className="panel fit-panel" aria-label="Job fit">
      <p className="eyebrow">JOB FIT</p>
      <h3>See how a job fits</h3>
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

/** Why the next step is worth a tap, from the person's own result. */
function whyFix({ overall }: CvReview): string {
  if (overall.kind === "too-few") return "See what we read from your CV, and add what is missing.";
  const weak = overall.linesChecked - overall.strongLines;
  return weak
    ? `${weak} of ${count(overall.linesChecked, "line", "lines")} can say more.`
    : "Your lines are strong. Get a clean copy to send.";
}

interface CVResultsProps {
  /** The person's own results, or null to show the example. */
  review: CvReview | null;
  /** The job-fit card for the person's own results. */
  fit?: ReactNode;
  /** The changes that fit the CV to the job. */
  tailor?: ReactNode;
  /** The job post with its keywords coloured, once a job has been compared. */
  keywords?: ReactNode;
  /** The step on to Mock Interview. */
  practise?: ReactNode;
  /** What hiring software reads from the CV. */
  robot?: ReactNode;
  /** The clean CV to edit and download. */
  clean?: ReactNode;
  /** Every job compared so far, in order. */
  jobs?: ReactNode;
  /** Whose AI makes lines stronger, and how much of the shared one is left. */
  ownAi?: ReactNode;
  /** The cover letter for the job. */
  letter?: ReactNode;
  /** The LinkedIn profile made from the CV. */
  linkedin?: ReactNode;
  /** Scores over time, and the picture to share. */
  progress?: ReactNode;
  /** True when these are the results of the built-in made-up CV. */
  madeUp?: boolean;
  headingRef?: Ref<HTMLHeadingElement>;
  step?: ResultsStep;
  onStep?: (step: ResultsStep) => void;
  /** Extra controls under each of the person's own lines. Never shown on the example. */
  lineAction?: ((line: ScoredLine) => ReactNode) | undefined;
}

export function CVResults({
  review,
  fit,
  keywords,
  practise,
  robot,
  clean,
  tailor,
  ownAi,
  letter,
  linkedin,
  jobs,
  progress,
  madeUp = false,
  headingRef,
  lineAction,
  step = "check",
  onStep,
}: CVResultsProps) {
  const [showAll, setShowAll] = useState(false);
  const sample = review === null;
  const shown = review ?? SAMPLE_REVIEW;

  const steps = useRef<HTMLDivElement>(null);
  const [moved, setMoved] = useState(0);
  useEffect(() => {
    if (moved === 0) return;
    steps.current?.scrollIntoView?.({ block: "start" });
    steps.current
      ?.querySelector<HTMLElement>(".results-step:not([hidden])")
      ?.focus({ preventScroll: true });
  }, [moved]);
  const goTo = (to: ResultsStep) => {
    onStep?.(to);
    setMoved((n) => n + 1);
  };

  // Weakest first, so the lines that need most work are at the top.
  const ordered = shown.lines
    .map((line, i) => ({ line, i }))
    .sort((a, b) => a.line.score - b.line.score || a.i - b.i);
  const folds = ordered.length >= WORTH_FOLDING;
  const visible = showAll || !folds ? ordered : ordered.slice(0, FIRST_LINES);

  const lines = (
    <div className="panel" id="cv-lines">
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
            <Line
              key={i}
              line={line}
              position={position + 1}
              action={sample ? undefined : lineAction?.(line)}
            />
          ))}
        </div>
      )}
      {folds && (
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
  );
  const fixFirst = (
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
  );

  return (
    <section id="cv-results" className="results-section" aria-labelledby="cv-results-title">
      <div className="section-title">
        <h2 id="cv-results-title" ref={headingRef} tabIndex={-1}>
          Your CV, a little clearer
        </h2>
        {sample && <span className="sample-badge">EXAMPLE RESULTS</span>}
        {madeUp && <span className="sample-badge">MADE-UP CV</span>}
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
      {sample ? (
        <>
          <Summary overall={shown.overall} />
          {lines}
          <div className="results-grid">
            {fixFirst}
            <CVFit analysis={SAMPLE_FIT} overrides={{}} sample />
          </div>
        </>
      ) : (
        <div ref={steps} className="results-steps">
          <StepBar step={step} onStep={goTo} />
          <Step
            id="check"
            now={step}
            next={{ title: "Next: fix your CV", why: whyFix(shown), go: () => goTo("fix") }}
          >
            <Summary overall={shown.overall} />
            {keywords || fit ? (
              <div className="job-match" id="job-match">
                {fit}
                {keywords}
              </div>
            ) : (
              <FitPrompt />
            )}
            {jobs}
          </Step>
          <Step
            id="fix"
            now={step}
            next={{
              title: letter ? "Next: your letter and LinkedIn" : "Next: your LinkedIn profile",
              why: "Happy with your CV? Use the same facts to apply.",
              go: () => goTo("apply"),
            }}
          >
            {fixFirst}
            {tailor}
            {clean}
            {ownAi}
            {lines}
            {robot}
          </Step>
          <Step
            id="apply"
            now={step}
            next={{
              title: "Next: practise the interview",
              why: "They will ask about these same lines.",
              go: () => goTo("practise"),
            }}
          >
            {letter ?? (
              <section className="panel" aria-label="Cover letter">
                <h3>Want a cover letter too?</h3>
                <p className="muted">
                  Paste a job description in step 2 above, then press “Check my fit”.
                </p>
              </section>
            )}
            {linkedin}
          </Step>
          <Step id="practise" now={step}>
            {practise}
            {progress}
            <StarPrompt />
          </Step>
        </div>
      )}
    </section>
  );
}
