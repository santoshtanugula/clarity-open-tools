import { ArrowUpRight, Check, Circle, CircleDashed, CircleHelp, Minus } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { fitOutcome, type FitAnalysis, type Override, type RequirementResult } from "@/lib/cv/fit";

interface CVFitProps {
  analysis: FitAnalysis;
  /** The person's own corrections, by requirement id. */
  overrides: Record<string, Override>;
  /** Left out for the example card, which cannot be changed. */
  onOverride?: (id: string, value: Override | null) => void;
  sample?: boolean;
  headingRef?: Ref<HTMLHeadingElement>;
  /** Extra controls at the foot of the card, such as the optional AI explanation. */
  ai?: ReactNode;
}

const span = (months: number) => {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const y = `${years} ${years === 1 ? "year" : "years"}`;
  return rest ? `${y} ${rest} ${rest === 1 ? "month" : "months"}` : y;
};

/** One plain sentence on how the "N years" part of a requirement was checked. */
function yearsNote(requirement: RequirementResult, complete: boolean): string | null {
  const years = requirement.years;
  if (!years) return null;
  const asks = `Asks for ${years.needed} ${years.needed === 1 ? "year" : "years"}.`;
  if (years.months === null) {
    return `${asks} We could not read your role dates, so we could not check this. Mark it yourself.`;
  }
  if (years.ok === null || (!complete && years.ok === false)) {
    return `${asks} Your dated roles add up to about ${span(years.months)}, but some roles had no dates we could read. Mark it yourself.`;
  }
  return `${asks} Your role dates add up to about ${span(years.months)}, counting every role, whatever the field.`;
}

function statusOf(requirement: RequirementResult, override: Override | undefined) {
  if (override === "have") return { label: "You marked: I have this", icon: <Check size={15} /> };
  if (override === "na") return { label: "You marked: doesn't apply", icon: <Minus size={15} /> };
  if (requirement.status === "met" && requirement.partly)
    return { label: "Found in part", icon: <CircleDashed size={14} /> };
  if (requirement.status === "met") return { label: "Found in your CV", icon: <Check size={15} /> };
  if (requirement.status === "unknown")
    return { label: "Could not check", icon: <CircleHelp size={14} /> };
  return { label: "Not found in your CV", icon: <Circle size={13} /> };
}

const toggleClass = (pressed: boolean) =>
  `inline-flex min-h-[32px] items-center rounded-full border px-3 text-[11px] font-medium ${
    pressed
      ? "border-primary bg-primary text-primary-foreground"
      : "border-border bg-background text-primary"
  }`;

function Requirement({
  requirement,
  override,
  onOverride,
  complete,
  canSetAside,
}: {
  requirement: RequirementResult;
  override: Override | undefined;
  onOverride: CVFitProps["onOverride"];
  complete: boolean;
  /** Must-haves can be marked "Doesn't apply". Nice-to-haves only get "I have this". */
  canSetAside: boolean;
}) {
  const status = statusOf(requirement, override);
  const note = yearsNote(requirement, complete);
  const words = [
    requirement.found.length ? `Found: ${requirement.found.join(", ")}` : "",
    requirement.notFound.length ? `Not found: ${requirement.notFound.join(", ")}` : "",
  ].filter(Boolean);
  const toggle = (value: Override) =>
    onOverride?.(requirement.id, override === value ? null : value);

  return (
    <li className={`mt-4 ${override === "na" ? "opacity-60" : ""}`}>
      <p className="!mt-0 !items-start">
        <span className="mt-[3px] shrink-0">{status.icon}</span>
        <strong className="min-w-0 [overflow-wrap:anywhere]">{requirement.text}</strong>
      </p>
      <span className="!text-foreground">{status.label}</span>
      {words.length > 0 && <span className="[overflow-wrap:anywhere]">{words.join(" · ")}</span>}
      {note && <span>{note}</span>}
      {onOverride && (canSetAside || requirement.status !== "met") && (
        <div className="mt-2 flex flex-wrap gap-2">
          {requirement.status !== "met" && (
            <button
              type="button"
              className={toggleClass(override === "have")}
              aria-pressed={override === "have"}
              onClick={() => toggle("have")}
            >
              I have this
            </button>
          )}
          {canSetAside && (
            <button
              type="button"
              className={toggleClass(override === "na")}
              aria-pressed={override === "na"}
              onClick={() => toggle("na")}
            >
              Doesn&apos;t apply
            </button>
          )}
        </div>
      )}
    </li>
  );
}

/**
 * The job-fit card: a verdict worked out by fixed rules from which of the
 * job's words appear in the CV, with every line open to correction.
 */
export function CVFit({
  analysis,
  overrides,
  onOverride,
  sample = false,
  headingRef,
  ai,
}: CVFitProps) {
  const outcome = fitOutcome(analysis, overrides);
  const must = analysis.requirements.filter((r) => r.kind === "must");
  const nice = analysis.requirements.filter((r) => r.kind === "nice");
  const complete = analysis.experience?.complete ?? true;
  // What needs a look comes first. A line stays where it is when the person marks it.
  const toSort = must.filter((r) => r.status !== "met");
  const shown = must.filter((r) => r.status === "met");
  const inPart = shown.filter((r) => r.partly && !overrides[r.id]).length;
  const listOf = (name: string, lines: RequirementResult[], canSetAside: boolean) => (
    <ul aria-label={name} className="m-0 list-none p-0">
      {lines.map((r) => (
        <Requirement
          key={r.id}
          requirement={r}
          override={overrides[r.id]}
          onOverride={onOverride}
          complete={complete}
          canSetAside={canSetAside}
        />
      ))}
    </ul>
  );
  const label = sample ? "Sample job fit" : "Job fit";

  if (analysis.requirements.length === 0) {
    return (
      <section className="panel fit-panel" aria-label={label}>
        <p className="eyebrow">JOB FIT</p>
        <h3 ref={headingRef} tabIndex={-1}>
          No requirements found
        </h3>
        <p>
          We could not find any requirement lines in this job description. Paste the part that lists
          what the job needs, such as “Requirements” or “What you’ll need”.
        </p>
      </section>
    );
  }

  return (
    <section className="panel fit-panel" aria-label={label}>
      <p className="eyebrow">{sample ? "SAMPLE JOB FIT · OPERATIONS MANAGER" : "JOB FIT"}</p>
      <h3 ref={headingRef} tabIndex={-1}>
        {outcome.verdict ? (
          <>
            <span data-testid="fit-verdict">{outcome.verdict}</span> <ArrowUpRight size={20} />
          </>
        ) : (
          "Nothing left to check"
        )}
      </h3>
      <p className="[overflow-wrap:anywhere]">{outcome.message}</p>
      <p className="mt-2">
        {outcome.score !== null && (
          <>
            Word match: <strong data-testid="fit-score">{outcome.score}</strong> out of 100 ·{" "}
          </>
        )}
        Must-haves met: {outcome.mustMet} of {outcome.mustTotal}
        {inPart > 0 && ` (${inPart} in part)`}
        {outcome.niceTotal > 0 &&
          ` · Nice-to-haves met: ${outcome.niceMet} of ${outcome.niceTotal}`}
      </p>
      <details className="fit-how">
        <summary>How this is worked out</summary>
        <p>
          This is a word-level check: it looks for the job&apos;s words in your CV. Mark anything it
          missed.
        </p>
        <p>
          Must-haves count for 70 of the 100 and nice-to-haves for 30. Day-to-day responsibilities
          are counted as nice-to-haves.
        </p>
      </details>
      {!analysis.hadSections && (
        <p className="mt-2">
          The job description had no clear requirements section, so we used the lines that say must,
          required, minimum or a number of years.
        </p>
      )}

      {toSort.length > 0 && (
        <div className="fit-list">
          <p>
            <strong>Must-haves your CV does not show yet</strong>
          </p>
          {listOf("Must-haves to look at", toSort, true)}
        </div>
      )}
      {shown.length > 0 && (
        <details className="fit-list">
          <summary className="mt-3 cursor-pointer text-[11px] font-semibold text-primary">
            Must-haves in your CV ({shown.length})
          </summary>
          {listOf("Must-haves in your CV", shown, true)}
        </details>
      )}
      {nice.length > 0 && (
        <details className="fit-list" open={must.length === 0}>
          <summary className="mt-3 cursor-pointer text-[11px] font-semibold text-primary">
            Nice-to-haves ({outcome.niceMet} of {outcome.niceTotal} met)
          </summary>
          {listOf("Nice-to-haves", nice, false)}
        </details>
      )}
      {ai}
    </section>
  );
}
