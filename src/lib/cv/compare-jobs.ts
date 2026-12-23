/**
 * Puts several job posts in order for one CV, and finds the one missing thing that would open
 * most of them.
 *
 * Nothing here is a new judgement. Each job is compared by the same rules as a single one
 * (fit.ts). To see what a missing skill would change, the CV is compared again as if it named
 * that skill, and only a verdict that really gets better counts.
 */
import {
  analyseFit,
  DEGREES,
  fitOutcome,
  type FitAnalysis,
  type FitOutcome,
  type Override,
  type Verdict,
} from "./fit";
import { jobAbout } from "./job-about";
import { matchKeywords, type JobKeyword } from "./keywords";
import { parseCv, type ParsedCv } from "./parse";
import { keyOf, skillsIn } from "./skills";

export const MAX_JOBS = 8;
/** For each job, only this many gaps are tried: past that it is not one fix away. */
const MAX_GAPS = 8;

export interface ComparedJob {
  /** The job post as pasted. */
  text: string;
  title: string;
  company: string;
  outcome: FitOutcome;
  /** Must-haves the CV does not show, in the job's words. */
  gaps: string[];
  /** "8 years asked, your dates show 6", when that is the case. */
  years: { needed: number; have: number } | null;
}

/** One missing thing, and the jobs whose verdict gets better with it. */
export interface Opener {
  name: string;
  /** Something of the same kind that the CV does show. */
  near: string | null;
  opens: { job: ComparedJob; from: Verdict; to: Verdict }[];
}

export interface Comparison {
  /** Best first. */
  jobs: ComparedJob[];
  openers: Opener[];
}

const VERDICTS: Verdict[] = ["Not this one", "Stretch", "Apply after one fix", "Apply now"];
const rank = (verdict: Verdict | null) => (verdict ? VERDICTS.indexOf(verdict) : -1);

/** The same job pasted twice, with other spacing, is one job. */
export const sameJob = (a: string, b: string) =>
  a.replace(/\s+/g, " ").trim() === b.replace(/\s+/g, " ").trim();

/** A job added to the list, unless it is there already. The oldest goes when it is full. */
export const withJob = (jobs: string[], text: string): string[] =>
  !text.trim() || jobs.some((j) => sameJob(j, text)) ? jobs : [...jobs, text].slice(-MAX_JOBS);

/** The person's own "I have this" and "Doesn't apply", for each job post they said it about. */
export type Corrections = Record<string, Record<string, Override>>;

interface Read {
  overrides: Record<string, Override>;
  job: ComparedJob;
  gaps: JobKeyword[];
}

function readJob(
  text: string,
  cv: ParsedCv,
  cvText: string,
  overrides: Record<string, Override>,
  now: Date,
): Read {
  const fit: FitAnalysis = analyseFit(text, cv, cvText, now);
  const { keywords } = matchKeywords(text, fit, cvText);
  // What the person has settled themselves is no gap any more.
  const open = fit.requirements.filter((r) => r.kind === "must" && !overrides[r.id]);
  const asked = open.map((r) => r.text.toLowerCase().replace(/\s+/g, " "));
  const gaps = keywords.filter(
    (k) =>
      k.kind === "must" &&
      k.status === "missing" &&
      (!Object.keys(overrides).length || asked.some((a) => a.includes(k.text.toLowerCase()))),
  );
  const short = open.find((r) => r.years?.ok === false)?.years;
  return {
    overrides,
    job: {
      text,
      ...jobAbout(text),
      outcome: fitOutcome(fit, overrides),
      gaps: gaps.map((k) => k.text),
      years: short ? { needed: short.needed, have: Math.floor((short.months ?? 0) / 12) } : null,
    },
    gaps,
  };
}

/** Best first: verdict, then score, then how few must-haves are missing. */
const byFit = (a: ComparedJob, b: ComparedJob) =>
  rank(b.outcome.verdict) - rank(a.outcome.verdict) ||
  (b.outcome.score ?? -1) - (a.outcome.score ?? -1) ||
  a.outcome.mustMissing.length - b.outcome.mustMissing.length;

const isDegree = (name: string) => DEGREES.some((d) => name.search(d.pattern) >= 0);
/** "K8s" in one post and "Kubernetes" in another are one gap. */
const gapKey = (name: string) => skillsIn(name)[0]?.skill.id ?? keyOf(name).replace(/s$/, "");

export function compareJobs(
  texts: string[],
  cvText: string,
  corrections: Corrections = {},
  now: Date = new Date(),
): Comparison {
  const cv = parseCv(cvText);
  const read = texts.map((text) => readJob(text, cv, cvText, corrections[text] ?? {}, now));

  const gaps = new Map<string, { name: string; near: string | null }>();
  for (const { gaps: own } of read)
    for (const gap of own.slice(0, MAX_GAPS)) {
      // A degree is not something to add before Friday.
      if (isDegree(gap.text)) continue;
      const key = gapKey(gap.text);
      if (!gaps.has(key)) gaps.set(key, { name: gap.text, near: gap.near ?? null });
    }

  const openers: Opener[] = [];
  for (const { name, near } of gaps.values()) {
    const withIt = `${cvText}\n${name}`;
    // Every job is tried: AWS also answers a post that only says "cloud platforms".
    const opens = read.flatMap(({ job, overrides }) => {
      const from = job.outcome.verdict;
      if (!from) return [];
      const to = fitOutcome(analyseFit(job.text, cv, withIt, now), overrides).verdict;
      return to && rank(to) > rank(from) ? [{ job, from, to }] : [];
    });
    if (opens.length) openers.push({ name, near, opens });
  }
  const gained = (o: Opener) => o.opens.reduce((n, x) => n + rank(x.to) - rank(x.from), 0);
  openers.sort(
    (a, b) =>
      b.opens.length - a.opens.length ||
      gained(b) - gained(a) ||
      Number(Boolean(b.near)) - Number(Boolean(a.near)),
  );
  return { jobs: read.map((r) => r.job).sort(byFit), openers };
}
