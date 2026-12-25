import { useEffect, useMemo, useRef, useState } from "react";
import { ConnectAi } from "./ai/ConnectAi";
import { useAiEnabled } from "./ai/context";
import { CVAiFit, CVAiLine } from "./CVAi";
import { CVFit } from "./CVFit";
import { CVInput, type FileState } from "./CVInput";
import { CVResults, type ResultsStep } from "./CVResults";
import { CleanCv } from "./CleanCv";
import { ProgressPanel } from "./ProgressPanel";
import { ShareCard } from "./ShareCard";
import { RobotView } from "./RobotView";
import { JobKeywords } from "./JobKeywords";
import { PractiseBand } from "./PractiseBand";
import type { FitExplainInput } from "@/lib/ai/types";
import { analyseFit, fitOutcome, type FitAnalysis, type Override } from "@/lib/cv/fit";
import { pageOf } from "@/lib/cv/reading";
import { DEMO_CV, DEMO_JOB, DEMO_OTHER_JOBS, isMadeUp } from "@/lib/cv/demo";
import { buildDraft, draftToText, editLine, scoredLines, type CvDraft } from "@/lib/cv/draft";
import { undoAll, type Tailored } from "@/lib/cv/tailor";
import type { LetterChoices } from "@/lib/cv/letter";
import type { LinkedInChoices } from "@/lib/cv/linkedin";
import { withJob, type Corrections } from "@/lib/cv/compare-jobs";
import { CompareJobs } from "./CompareJobs";
import { CoverLetter } from "./CoverLetter";
import { LinkedInPage } from "./LinkedInPage";
import { TailorCv } from "./TailorCv";
import { matchKeywords } from "@/lib/cv/keywords";
import { CvReadError, readCvFile } from "@/lib/cv/read-file";
import { reviewCv, type CvReview } from "@/lib/cv/review";
import type { FileLayout } from "@/lib/cv/robot";
import { previewQuestions } from "@/lib/interview/tailored";
import { cvEntries, progressStore, useProgress } from "@/lib/progress";
import { cvFacts } from "@/lib/share-card";
import { sessionStore } from "@/lib/session";

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const NO_CORRECTIONS: Record<string, Override> = {};

/** What the AI is given to explain the fit: the texts and the fixed-rule results. */
function fitExplainInput(
  cv: string,
  job: string,
  analysis: FitAnalysis,
  overrides: Record<string, Override>,
): FitExplainInput {
  return {
    cv,
    job,
    verdict: fitOutcome(analysis, overrides).verdict ?? "",
    requirements: analysis.requirements.map((r) => ({
      text: r.text,
      kind: r.kind,
      status: overrides[r.id] ?? r.status,
    })),
  };
}

/**
 * The CV Check tool: the input panels and the results under them.
 *
 * The CV is read and checked here, in the browser. Its text lives only in
 * the page's memory (see lib/session.ts), so that Mock Interview can ask about
 * it: it is not saved anywhere, and it is gone when the page is closed or reloaded. It is sent nowhere, unless AI is switched on for
 * the site and the person asks for an AI suggestion and agrees to send it.
 */
export function CVCheckTool({
  onPractise,
  beat,
}: { onPractise?: () => void; beat?: number | undefined } = {}) {
  // What was here before the person went to Mock Interview and came back.
  const [before] = useState(sessionStore.get);
  const [cvText, setCvText] = useState(before.cvText);
  const [file, setFile] = useState<FileState>(
    before.file ? { status: "read", ...before.file } : { status: "idle" },
  );
  const [jobText, setJobText] = useState(before.jobText);
  const [review, setReview] = useState<CvReview | null>(before.review);
  const [layout, setLayout] = useState<FileLayout | null>(before.layout);
  const [draft, setDraft] = useState<CvDraft | null>(before.draft);
  const [cvError, setCvError] = useState("");
  const [fitError, setFitError] = useState("");
  const [status, setStatus] = useState("");
  /** The job description that was checked, and how it compared with the CV. */
  const [fit, setFit] = useState<{ job: string; analysis: FitAnalysis } | null>(before.fit);
  /** For each job, the lines the person has corrected. */
  const [corrections, setCorrections] = useState<Corrections>(before.corrections);
  const overrides = (fit && corrections[fit.job]) ?? NO_CORRECTIONS;
  const [tailored, setTailored] = useState<Tailored | null>(before.tailored);
  const [base, setBase] = useState(before.base);
  const [letter, setLetter] = useState<LetterChoices>(before.letter);
  const [linkedin, setLinkedin] = useState<LinkedInChoices>(before.linkedin);
  const [jobs, setJobs] = useState(before.jobs);
  const [step, setStep] = useState<ResultsStep>(before.step);
  const [fitShown, setFitShown] = useState(0);
  const fitHeading = useRef<HTMLHeadingElement>(null);
  /** Goes up each time fresh results are ready, to bring them into view. */
  const [resultsShown, setResultsShown] = useState(0);
  const latestRead = useRef(0);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const aiEnabled = useAiEnabled();
  const shareFacts = cvFacts(cvEntries(useProgress()));

  useEffect(() => {
    sessionStore.set({
      cvText,
      file: file.status === "read" ? { name: file.name, pages: file.pages } : null,
      jobText,
      review,
      fit,
      overrides,
      corrections,
      layout,
      draft,
      tailored,
      base,
      letter,
      linkedin,
      jobs,
      step,
    });
  }, [
    cvText,
    file,
    jobText,
    review,
    fit,
    overrides,
    corrections,
    layout,
    draft,
    tailored,
    base,
    letter,
    linkedin,
    jobs,
    step,
  ]);

  const ownPage = useMemo(
    () => (review?.lines.length && !isMadeUp(review.text) ? pageOf(review) : null),
    [review],
  );
  const keywords = useMemo(
    () => (fit && review ? matchKeywords(fit.job, fit.analysis, review.text) : null),
    [fit, review],
  );
  const questions = useMemo(
    () =>
      review && onPractise
        ? previewQuestions({ review, fit: fit?.analysis ?? null, overrides })
        : [],
    [review, fit, overrides, onPractise],
  );

  useEffect(() => {
    if (resultsShown === 0) return;
    const heading = resultsHeading.current;
    heading?.focus({ preventScroll: true });
    heading?.closest("section")?.scrollIntoView?.({ block: "start" });
  }, [resultsShown]);

  useEffect(() => {
    if (fitShown === 0) return;
    const heading = fitHeading.current;
    heading?.focus({ preventScroll: true });
    heading?.closest(".job-match")?.scrollIntoView?.({ block: "start" });
  }, [fitShown]);

  /** A new CV: a new draft, with nothing to undo. */
  const startDraft = (from: CvReview) => {
    const fresh = buildDraft(from.parsed);
    setDraft(fresh);
    setTailored(null);
    setBase({ draft: fresh, tailored: null });
    setLetter({});
    setLinkedin({});
  };

  /** Checks the text and shows the results. Returns the review, or null if it could not. */
  const runCheck = (
    text: string,
    pages: number | null,
    lead = "",
    /** The clean CV this text came from, when it is the clean CV that is being checked. */
    from: { draft: CvDraft; tailored: Tailored | null } | null = null,
  ): CvReview | null => {
    try {
      const next = reviewCv(text, pages);
      // A job that was already compared is compared again with the newly checked CV.
      // One that is only waiting in the box is compared too: nobody should have to press twice.
      const job = fit?.job ?? jobText;
      if (job.trim()) {
        setFit({ job, analysis: analyseFit(job, next.parsed, next.text) });
        setJobs((current) => withJob(current, job));
      }
      const roles = next.parsed.roles.length
        ? ` from ${count(next.parsed.roles.length, "role", "roles")}`
        : "";
      setReview(next);
      if (next.overall.kind === "scored" && !isMadeUp(text))
        progressStore.add({
          kind: "cv",
          at: Date.now(),
          score: next.overall.score,
          lines: next.lines.length,
        });
      // Checking the same text again keeps the edits already made to the clean CV.
      if (from) {
        // Same lines, same changes, so each can still be undone.
        setBase(from);
      } else if (text !== review?.text || !draft) {
        startDraft(next);
      }
      setCvError("");
      setFitError("");
      setStatus(
        `${lead}Checked ${count(next.lines.length, "line", "lines")}${roles}. Your results are below.`,
      );
      setStep("check");
      setResultsShown((n) => n + 1);
      return next;
    } catch {
      // The message is fixed on purpose: nothing from the CV is ever put into an error.
      setStatus("");
      setCvError(
        "Something went wrong while checking this text. Nothing was sent anywhere. Try pasting the text again.",
      );
      return null;
    }
  };

  const handleFile = async (chosen: File) => {
    const read = ++latestRead.current;
    setFile({ status: "reading", name: chosen.name });
    setCvError("");
    setStatus(`Reading ${chosen.name}…`);
    try {
      const result = await readCvFile(chosen);
      if (read !== latestRead.current) return; // a newer file was chosen meanwhile
      setCvText(result.text);
      setFile({ status: "read", name: chosen.name, pages: result.pages });
      setLayout(result.layout ?? null);
      const pages = result.pages === null ? "" : `${count(result.pages, "page", "pages")} from `;
      runCheck(result.text, result.pages, `Read ${pages}${chosen.name}. `);
    } catch (error) {
      if (read !== latestRead.current) return;
      setFile({ status: "error", name: chosen.name });
      setStatus("");
      setCvError(
        error instanceof CvReadError
          ? error.message
          : "We could not read this file. Paste the text instead.",
      );
    }
  };

  const handleCheck = () => {
    if (!cvText.trim()) {
      setStatus("");
      setCvError("Upload your CV or paste the text first.");
      return;
    }
    if (file.status !== "read" || cvText !== review?.text) setLayout(null);
    // The page count belongs to the uploaded file, so it is only used while that file is loaded.
    runCheck(cvText, file.status === "read" ? file.pages : null);
  };

  const handleCvText = (text: string) => {
    setCvText(text);
    if (!text.trim() && file.status !== "reading") setFile({ status: "idle" });
  };

  /** Fills in the made-up CV and job and runs both checks, for a quick look at the tool. */
  const handleDemo = () => {
    latestRead.current += 1; // a file still being read must not replace the example
    const checked = reviewCv(DEMO_CV, null);
    const analysis = analyseFit(DEMO_JOB, checked.parsed, checked.text);
    setCvText(DEMO_CV);
    setJobText(DEMO_JOB);
    setFile({ status: "idle" });
    setReview(checked);
    setLayout(null);
    startDraft(checked);
    setFit({ job: DEMO_JOB, analysis });
    setJobs([DEMO_JOB, ...DEMO_OTHER_JOBS]);
    setLetter({});
    setCorrections({});
    setCvError("");
    setFitError("");
    setStatus("These results are for a made-up CV and a made-up job. Replace them with your own.");
    setStep("check");
    setResultsShown((n) => n + 1);
  };

  /** Runs the whole check on the clean CV as it stands now. */
  const handleCheckDraft = () => {
    if (!draft) return;
    const text = draftToText(draft);
    setCvText(text);
    setFile({ status: "idle" });
    setLayout(null);
    runCheck(text, null, "", { draft, tailored });
  };

  /** Puts an AI version of a line into the clean CV, in place of the line it was made from. */
  const putInDraft = (original: string) => {
    const line = review && scoredLines(buildDraft(review.parsed)).find((l) => l.text === original);
    if (!line) return undefined;
    return (version: string) =>
      setDraft((current) => current && editLine(current, line.id, version));
  };

  const handleFit = (job = jobText) => {
    if (!review && !cvText.trim()) {
      setFitError("Check your CV first: upload it or paste the text.");
      return;
    }
    if (!job.trim()) {
      setFitError("Paste a job description first.");
      return;
    }
    // Fit needs a checked CV. If the text is there but has not been checked yet, check it now.
    let checked = review ?? runCheck(cvText, file.status === "read" ? file.pages : null);
    if (!checked) return;
    try {
      // A CV tailored to one job goes back to how it was before the next one.
      if (draft && tailored && tailored.job !== job) {
        const plain = undoAll(draft, tailored);
        setDraft(plain);
        setTailored(null);
        // The version that was checked had those changes too, so it is read again without them.
        if (base?.tailored) {
          const text = draftToText(plain);
          checked = reviewCv(text, null);
          setReview(checked);
          setCvText(text);
          setBase({ draft: plain, tailored: null });
        }
      }
      const analysis = analyseFit(job, checked.parsed, checked.text);
      const lines = analysis.requirements.length;
      if (fit?.job !== job) setLetter({});
      setFit({ job, analysis });
      setJobs((current) => withJob(current, job));
      // Checking the same job afresh starts afresh. Coming back to another keeps what was said.
      if (fit?.job === job) setCorrections((current) => ({ ...current, [job]: {} }));
      setFitError("");
      setStatus(
        lines
          ? `Checked your CV against ${count(lines, "line", "lines")} from the job description. Your fit is below.`
          : "We could not find any requirement lines in this job description.",
      );
      setStep("check");
      setFitShown((n) => n + 1);
    } catch {
      setFitError(
        "Something went wrong while checking this job description. Nothing was sent anywhere.",
      );
    }
  };

  const handleOverride = (id: string, value: Override | null) => {
    if (!fit) return;
    setCorrections((current) => {
      const next = { ...current[fit.job] };
      if (value === null) delete next[id];
      else next[id] = value;
      return { ...current, [fit.job]: next };
    });
  };

  return (
    <>
      <CVInput
        cvText={cvText}
        onCvText={handleCvText}
        file={file}
        onFile={handleFile}
        onCheck={handleCheck}
        jobText={jobText}
        onJobText={setJobText}
        onFit={() => handleFit()}
        cvError={cvError}
        fitError={fitError}
        status={status}
        onDemo={handleDemo}
        beat={beat}
        page={ownPage}
      />
      <CVResults
        shown={resultsShown}
        review={review}
        headingRef={resultsHeading}
        step={step}
        onStep={setStep}
        madeUp={review !== null && isMadeUp(review.text)}
        keywords={
          keywords && keywords.keywords.length > 0 ? (
            <JobKeywords key={`${fitShown}-${resultsShown}`} match={keywords} />
          ) : undefined
        }
        jobs={
          review && fit && jobs.length > 0 ? (
            <CompareJobs
              cvText={review.text}
              jobs={jobs}
              current={fit.job}
              corrections={corrections}
              onJobs={setJobs}
              onOpen={(job) => {
                setJobText(job);
                handleFit(job);
              }}
            />
          ) : undefined
        }
        practise={
          onPractise && (
            <PractiseBand
              questions={questions}
              withJob={Boolean(fit?.analysis.requirements.length)}
              onPractise={onPractise}
            />
          )
        }
        robot={
          review && (
            <RobotView
              key={resultsShown}
              text={review.text}
              parsed={review.parsed}
              layout={layout}
            />
          )
        }
        tailor={
          review && draft && fit && fit.analysis.requirements.length > 0 ? (
            <TailorCv
              draft={draft}
              job={fit.job}
              tailored={tailored}
              onDraft={setDraft}
              onTailored={setTailored}
            />
          ) : undefined
        }
        clean={
          review &&
          draft && (
            <CleanCv
              review={review}
              draft={draft}
              onDraft={setDraft}
              onReset={() => {
                setDraft(base?.draft ?? buildDraft(review.parsed));
                setTailored(base?.tailored ?? null);
              }}
              onCheck={handleCheckDraft}
            />
          )
        }
        letter={
          draft && fit && fit.analysis.requirements.length > 0 ? (
            <CoverLetter draft={draft} job={fit.job} choices={letter} onChoices={setLetter} />
          ) : undefined
        }
        linkedin={
          review && draft ? (
            <LinkedInPage
              draft={draft}
              job={fit?.job ?? ""}
              choices={linkedin}
              onChoices={setLinkedin}
            />
          ) : undefined
        }
        progress={
          review?.overall.kind === "scored" && !isMadeUp(review.text) && shareFacts ? (
            <div className="results-pair" id="cv-progress">
              <ProgressPanel kind="cv" />
              {/* The result itself is shared from the Check step. This one is for a score that rose. */}
              {shareFacts.from && <ShareCard facts={shareFacts} />}
            </div>
          ) : undefined
        }
        ownAi={aiEnabled && review ? <ConnectAi /> : undefined}
        lineAction={
          aiEnabled && review
            ? (line) => (
                <CVAiLine
                  key={line.text}
                  text={line.text}
                  role={review.parsed.roles.find((r) => r.bullets.includes(line.text))?.heading}
                  onUse={putInDraft(line.text)}
                />
              )
            : undefined
        }
        fit={
          fit && (
            <CVFit
              analysis={fit.analysis}
              overrides={overrides}
              onOverride={handleOverride}
              headingRef={fitHeading}
              ai={
                aiEnabled && review && fit.analysis.requirements.length > 0 ? (
                  <CVAiFit
                    key={`${fitShown}-${resultsShown}`}
                    input={() => fitExplainInput(review.text, fit.job, fit.analysis, overrides)}
                  />
                ) : undefined
              }
            />
          )
        }
      />
    </>
  );
}
