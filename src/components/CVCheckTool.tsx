import { useEffect, useRef, useState } from "react";
import { useAiEnabled } from "./ai/context";
import { CVAiFit, CVAiLine } from "./CVAi";
import { CVFit } from "./CVFit";
import { CVInput, type FileState } from "./CVInput";
import { CVResults } from "./CVResults";
import type { FitExplainInput } from "@/lib/ai/types";
import { analyseFit, fitOutcome, type FitAnalysis, type Override } from "@/lib/cv/fit";
import { CvReadError, readCvFile } from "@/lib/cv/read-file";
import { reviewCv, type CvReview } from "@/lib/cv/review";

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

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
 * this component's memory: it is not saved anywhere, and it is gone when the
 * page is closed or reloaded. It is sent nowhere, unless AI is switched on for
 * the site and the person asks for an AI suggestion and agrees to send it.
 */
export function CVCheckTool() {
  const [cvText, setCvText] = useState("");
  const [file, setFile] = useState<FileState>({ status: "idle" });
  const [jobText, setJobText] = useState("");
  const [review, setReview] = useState<CvReview | null>(null);
  const [cvError, setCvError] = useState("");
  const [fitError, setFitError] = useState("");
  const [status, setStatus] = useState("");
  /** The job description that was checked, and how it compared with the CV. */
  const [fit, setFit] = useState<{ job: string; analysis: FitAnalysis } | null>(null);
  const [overrides, setOverrides] = useState<Record<string, Override>>({});
  const [fitShown, setFitShown] = useState(0);
  const fitHeading = useRef<HTMLHeadingElement>(null);
  /** Goes up each time fresh results are ready, to bring them into view. */
  const [resultsShown, setResultsShown] = useState(0);
  const latestRead = useRef(0);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const aiEnabled = useAiEnabled();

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
    heading?.closest("section")?.scrollIntoView?.({ block: "start" });
  }, [fitShown]);

  /** Checks the text and shows the results. Returns the review, or null if it could not. */
  const runCheck = (text: string, pages: number | null, lead = ""): CvReview | null => {
    try {
      const next = reviewCv(text, pages);
      // A job that was already compared is compared again with the newly checked CV.
      if (fit) setFit({ job: fit.job, analysis: analyseFit(fit.job, next.parsed, next.text) });
      const from = next.parsed.roles.length
        ? ` from ${count(next.parsed.roles.length, "role", "roles")}`
        : "";
      setReview(next);
      setCvError("");
      setFitError("");
      setStatus(
        `${lead}Checked ${count(next.lines.length, "line", "lines")}${from}. Your results are below.`,
      );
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
    // The page count belongs to the uploaded file, so it is only used while that file is loaded.
    runCheck(cvText, file.status === "read" ? file.pages : null);
  };

  const handleCvText = (text: string) => {
    setCvText(text);
    if (!text.trim() && file.status !== "reading") setFile({ status: "idle" });
  };

  const handleFit = () => {
    if (!review && !cvText.trim()) {
      setFitError("Check your CV first: upload it or paste the text in step 1.");
      return;
    }
    if (!jobText.trim()) {
      setFitError("Paste a job description first.");
      return;
    }
    // Fit needs a checked CV. If the text is there but has not been checked yet, check it now.
    const checked = review ?? runCheck(cvText, file.status === "read" ? file.pages : null);
    if (!checked) return;
    try {
      const analysis = analyseFit(jobText, checked.parsed, checked.text);
      const lines = analysis.requirements.length;
      setFit({ job: jobText, analysis });
      setOverrides({});
      setFitError("");
      setStatus(
        lines
          ? `Checked your CV against ${count(lines, "line", "lines")} from the job description. Your fit is below.`
          : "We could not find any requirement lines in this job description.",
      );
      setFitShown((n) => n + 1);
    } catch {
      setFitError(
        "Something went wrong while checking this job description. Nothing was sent anywhere.",
      );
    }
  };

  const handleOverride = (id: string, value: Override | null) => {
    setOverrides((current) => {
      const next = { ...current };
      if (value === null) delete next[id];
      else next[id] = value;
      return next;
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
        onFit={handleFit}
        cvError={cvError}
        fitError={fitError}
        status={status}
      />
      <CVResults
        review={review}
        headingRef={resultsHeading}
        lineAction={
          aiEnabled && review
            ? (line) => (
                <CVAiLine
                  key={line.text}
                  text={line.text}
                  role={review.parsed.roles.find((r) => r.bullets.includes(line.text))?.heading}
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
