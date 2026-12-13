import { useEffect, useRef, useState } from "react";
import { CVInput, type FileState } from "./CVInput";
import { CVResults } from "./CVResults";
import { CvReadError, readCvFile } from "@/lib/cv/read-file";
import { reviewCv, type CvReview } from "@/lib/cv/review";

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * The CV Check tool: the input panels and the results under them.
 *
 * The CV is read and checked here, in the browser. Its text lives only in
 * this component's memory: it is not sent anywhere and not saved anywhere,
 * and it is gone when the page is closed or reloaded.
 */
export function CVCheckTool() {
  const [cvText, setCvText] = useState("");
  const [file, setFile] = useState<FileState>({ status: "idle" });
  const [jobText, setJobText] = useState("");
  const [review, setReview] = useState<CvReview | null>(null);
  const [cvError, setCvError] = useState("");
  const [fitError, setFitError] = useState("");
  const [status, setStatus] = useState("");
  /** Goes up each time fresh results are ready, to bring them into view. */
  const [resultsShown, setResultsShown] = useState(0);
  const latestRead = useRef(0);
  const resultsHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (resultsShown === 0) return;
    const heading = resultsHeading.current;
    heading?.focus({ preventScroll: true });
    heading?.closest("section")?.scrollIntoView?.({ block: "start" });
  }, [resultsShown]);

  /** Checks the text and shows the results. Returns false if it could not. */
  const runCheck = (text: string, pages: number | null, lead = ""): boolean => {
    try {
      const next = reviewCv(text, pages);
      const from = next.parsed.roles.length
        ? ` from ${count(next.parsed.roles.length, "role", "roles")}`
        : "";
      setReview(next);
      setCvError("");
      setStatus(
        `${lead}Checked ${count(next.lines.length, "line", "lines")}${from}. Your results are below.`,
      );
      setResultsShown((n) => n + 1);
      return true;
    } catch {
      // The message is fixed on purpose: nothing from the CV is ever put into an error.
      setStatus("");
      setCvError(
        "Something went wrong while checking this text. Nothing was sent anywhere. Try pasting the text again.",
      );
      return false;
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
    setFitError("The job fit check is not switched on yet.");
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
      <CVResults review={review} headingRef={resultsHeading} />
    </>
  );
}
