import { useMemo } from "react";
import { ArrowRight, Check, RotateCcw, Undo2, WandSparkles } from "lucide-react";

import type { CvDraft } from "@/lib/cv/draft";
import {
  applyChange,
  changeState,
  tailorAll,
  tailorCv,
  undoAll,
  undoChange,
  wordsMatched,
  type TailorChange,
  type Tailored,
} from "@/lib/cv/tailor";

const KIND: Record<TailorChange["kind"], string> = {
  wording: "The job’s words",
  order: "Best line first",
  skills: "Skills",
  headline: "Headline",
  summary: "Summary",
};

/** The new text, with the part that was not there before marked. */
function Marked({ before, after }: { before: string; after: string }) {
  let start = 0;
  while (start < before.length && before[start] === after[start]) start++;
  let end = 0;
  while (
    end < before.length - start &&
    before[before.length - 1 - end] === after[after.length - 1 - end]
  )
    end++;
  // Whole words only: half a word marked green is hard to read.
  while (start > 0 && /\S/.test(after[start - 1] ?? "") && /\w/.test(after[start] ?? "")) start--;
  let stop = after.length - end;
  while (after[start] === " ") start++;
  while (stop > start && after[stop - 1] === " ") stop--;
  return (
    <>
      {after.slice(0, start)}
      <mark>{after.slice(start, stop)}</mark>
      {after.slice(stop)}
    </>
  );
}

function SkillChips({ before, after }: { before: string; after: string }) {
  const had = new Set(before.split(/\s*[,|•;]\s*/).map((s) => s.toLowerCase()));
  return (
    <ul className="tailor-chips">
      {after.split(", ").map((skill) => (
        <li key={skill} className={had.has(skill.toLowerCase()) ? undefined : "is-new"}>
          {skill}
        </li>
      ))}
    </ul>
  );
}

function ChangeCard({
  change,
  draft,
  onDraft,
}: {
  change: TailorChange;
  draft: CvDraft;
  onDraft: (draft: CvDraft) => void;
}) {
  const state = changeState(draft, change);
  const on = state === "on";
  const old = change.kind === "order" ? "" : change.before;
  return (
    <li className={`tailor-card${on ? "" : " is-off"}`}>
      <div className="tailor-card-head">
        <strong>{KIND[change.kind]}</strong>
        {state !== "edited" && (
          <button
            type="button"
            onClick={() => onDraft((on ? undoChange : applyChange)(draft, change))}
          >
            {on ? <Undo2 size={14} aria-hidden="true" /> : <Check size={14} aria-hidden="true" />}
            {on ? "Undo" : "Put back"}
            <span className="sr-only">: {KIND[change.kind]}</span>
          </button>
        )}
      </div>
      {change.kind === "skills" ? (
        <SkillChips before={change.before} after={change.after} />
      ) : change.kind === "order" ? (
        <p className="tailor-new">
          <mark>{change.first}</mark>
          <small>Now first under {change.heading}</small>
        </p>
      ) : (
        <>
          {old && <p className="tailor-old">{old}</p>}
          <p className="tailor-new">
            <Marked before={change.before} after={change.after} />
          </p>
        </>
      )}
      <p className="tailor-why">
        {state === "edited" ? "You have changed this part yourself since." : change.why}
      </p>
    </li>
  );
}

/**
 * Fits the CV to the job that was pasted, with the person's own facts only. Everything that
 * changes is shown, with a reason, and can be undone.
 */
export function TailorCv({
  draft,
  job,
  tailored,
  onDraft,
  onTailored,
}: {
  draft: CvDraft;
  job: string;
  tailored: Tailored | null;
  onDraft: (draft: CvDraft) => void;
  onTailored: (tailored: Tailored | null) => void;
}) {
  const ready = useMemo(() => (tailored ? null : tailorCv(draft, job)), [tailored, draft, job]);
  const now = useMemo(() => (tailored ? wordsMatched(draft, job) : null), [tailored, draft, job]);
  const changes = (tailored ?? ready)?.changes ?? [];
  const notAdded = (tailored ?? ready)?.notAdded ?? [];
  const howMany = `${changes.length} ${changes.length === 1 ? "change" : "changes"}`;

  return (
    <section id="tailor" className="panel tailor-panel" aria-labelledby="tailor-title">
      <div className="tailor-head">
        <div>
          <h3 id="tailor-title">
            {tailored ? "Tailored to this job" : "Tailor your CV to this job"}
          </h3>
          <p className="muted">
            {changes.length === 0
              ? "Your CV already uses this job’s words wherever your facts allow it."
              : tailored
                ? "Only facts already in your CV. Undo anything you do not like."
                : `${howMany} ready, using only facts already in your CV. You see every one.`}
          </p>
        </div>
        {tailored ? (
          <button
            type="button"
            className="text-button"
            onClick={() => {
              onDraft(undoAll(draft, tailored));
              onTailored(null);
            }}
          >
            <RotateCcw size={14} aria-hidden="true" /> Undo all {howMany}
          </button>
        ) : (
          changes.length > 0 && (
            <button
              type="button"
              className="button primary"
              onClick={() => {
                const next = tailorAll(draft, job);
                onDraft(next.draft);
                onTailored(next.tailored);
              }}
            >
              <WandSparkles size={16} aria-hidden="true" /> Tailor my CV
            </button>
          )
        )}
      </div>

      {tailored && now && (
        <>
          <div className="tailor-count" aria-live="polite">
            <p>
              {now.same !== tailored.before.same && (
                <>
                  <s>
                    <span className="sr-only">was </span>
                    {tailored.before.same}
                  </s>
                  <ArrowRight size={18} aria-label="now" />
                </>
              )}
              <strong data-testid="tailor-count">{now.same}</strong>
              <span>of {now.all} job keywords in the job’s own words</span>
            </p>
            <div className="kw-bar" aria-hidden="true">
              {now.same > 0 && <span className="kw-same" style={{ flexGrow: now.same }} />}
              {now.all > now.same && (
                <span className="tailor-rest" style={{ flexGrow: now.all - now.same }} />
              )}
            </div>
          </div>
          <ul className="tailor-cards">
            {changes.map((change) => (
              <ChangeCard key={change.id} change={change} draft={draft} onDraft={onDraft} />
            ))}
          </ul>
        </>
      )}

      {tailored && notAdded.length > 0 && (
        <div className="tailor-not">
          <h4>Not added, because your CV does not show it</h4>
          <ul className="tailor-chips">
            {notAdded.map((k) => (
              <li key={k.id} className="is-missing">
                {k.text}
              </li>
            ))}
          </ul>
          <p className="muted">If you have done any of these, add a line about it yourself.</p>
        </div>
      )}
      {tailored && (
        <a className="button primary tailor-see" href="#clean-cv">
          See and download it <ArrowRight size={16} aria-hidden="true" />
        </a>
      )}
    </section>
  );
}
