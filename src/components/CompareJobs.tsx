import { useMemo, useState } from "react";
import { ArrowRight, KeyRound, Plus, X } from "lucide-react";

import {
  compareJobs,
  MAX_JOBS,
  sameJob,
  withJob,
  type ComparedJob,
  type Corrections,
} from "@/lib/cv/compare-jobs";
import type { Verdict } from "@/lib/cv/fit";

const TONE: Record<Verdict, string> = {
  "Apply now": "is-now",
  "Apply after one fix": "is-fix",
  Stretch: "is-stretch",
  "Not this one": "is-no",
};
const nameOf = (job: ComparedJob, i: number) => job.title || job.company || `Job ${i + 1}`;

/**
 * Every job the person has compared on this visit, best first, and the one missing thing that
 * would open most of them.
 */
export function CompareJobs({
  cvText,
  jobs,
  current,
  corrections,
  onJobs,
  onOpen,
}: {
  cvText: string;
  jobs: string[];
  /** The job the rest of the page is about. */
  current: string;
  corrections: Corrections;
  onJobs: (jobs: string[]) => void;
  onOpen: (job: string) => void;
}) {
  const { jobs: ranked, openers } = useMemo(
    () => compareJobs(jobs, cvText, corrections),
    [jobs, cvText, corrections],
  );
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const top = openers.find((o) => o.opens.length > 1) ?? (jobs.length > 1 ? openers[0] : undefined);

  const add = () => {
    const next = withJob(jobs, text);
    if (!text.trim()) return setNote("Paste a job first.");
    if (next === jobs) return setNote("That job is on the list already.");
    onJobs(next);
    setText("");
    setNote("");
  };

  return (
    <section id="which-job" className="panel jobs-panel" aria-labelledby="jobs-title">
      <h3 id="jobs-title">Which job first?</h3>
      <p className="muted">
        {jobs.length > 1
          ? "Your jobs, best match first, by the same rules as above."
          : "Add the other jobs you are thinking about. We put them in order for this CV."}
      </p>

      {jobs.length > 1 && top && (
        <div className="jobs-key">
          <KeyRound size={22} aria-hidden="true" />
          <div>
            <p>
              <strong>{top.name}</strong> is the one thing that{" "}
              {top.opens.length === jobs.length
                ? `opens all ${jobs.length} of your jobs`
                : `opens ${top.opens.length} of your ${jobs.length} jobs`}
            </p>
            <ul>
              {top.opens.map(({ job, from, to }, i) => (
                <li key={job.text}>
                  <span>{nameOf(job, i)}</span>
                  <s className={`jobs-chip ${TONE[from]}`}>{from}</s>
                  <ArrowRight size={14} aria-label="becomes" />
                  <span className={`jobs-chip ${TONE[to]}`}>{to}</span>
                </li>
              ))}
            </ul>
            <small>
              {top.near
                ? `You already know ${top.near}, which does the same kind of work. If you have used ${top.name}, add it to your CV. If not, start there.`
                : `If you have done this, add it to your CV. If not, it is the first thing to learn.`}
            </small>
          </div>
        </div>
      )}

      <ol className="jobs-list">
        {ranked.map((job, i) => {
          const { verdict, score } = job.outcome;
          const open = sameJob(job.text, current);
          return (
            <li key={job.text} className={open ? "is-open" : undefined}>
              <span className="jobs-place" aria-hidden="true">
                {i + 1}
              </span>
              <div className="jobs-main">
                <p>
                  <strong>{nameOf(job, i)}</strong>
                  {job.title && job.company && <span>{job.company}</span>}
                </p>
                {(job.gaps.length > 0 || job.years) && (
                  <ul className="tailor-chips" aria-label="Your CV does not show">
                    {job.years && (
                      <li className="is-missing">
                        {job.years.needed} years asked, you have {job.years.have}
                      </li>
                    )}
                    {job.gaps.slice(0, 4).map((gap) => (
                      <li key={gap} className="is-missing">
                        {gap}
                      </li>
                    ))}
                    {job.gaps.length > 4 && <li>+{job.gaps.length - 4} more</li>}
                  </ul>
                )}
              </div>
              <div className="jobs-score">
                {verdict ? (
                  <span className={`jobs-chip ${TONE[verdict]}`}>{verdict}</span>
                ) : (
                  <span className="jobs-chip">Nothing to compare</span>
                )}
                {score !== null && (
                  <span className="jobs-bar" role="img" aria-label={`${score} out of 100`}>
                    <i style={{ width: `${score}%` }} />
                  </span>
                )}
              </div>
              <div className="jobs-actions">
                {open ? (
                  <span className="jobs-open">On this page</span>
                ) : (
                  <>
                    <button type="button" className="text-button" onClick={() => onOpen(job.text)}>
                      Open<span className="sr-only">: {nameOf(job, i)}</span>
                    </button>
                    <button
                      type="button"
                      className="jobs-remove"
                      aria-label={`Remove ${nameOf(job, i)}`}
                      onClick={() => onJobs(jobs.filter((j) => j !== job.text))}
                    >
                      <X size={16} aria-hidden="true" />
                    </button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {jobs.length < MAX_JOBS && (
        <div className="jobs-add">
          <label htmlFor="another-job">Another job</label>
          <textarea
            id="another-job"
            rows={3}
            value={text}
            placeholder="Paste the whole job post"
            onChange={(e) => {
              setText(e.target.value);
              setNote("");
            }}
          />
          <button type="button" className="button secondary" onClick={add}>
            <Plus size={16} aria-hidden="true" /> Add this job
          </button>
          <p aria-live="polite">{note}</p>
        </div>
      )}
    </section>
  );
}
