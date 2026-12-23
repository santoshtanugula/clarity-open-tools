import { useState } from "react";
import { Upload, LockKeyhole, ArrowRight } from "lucide-react";

/** Where the uploaded file has got to. The file itself is never kept. */
export type FileState =
  | { status: "idle" }
  | { status: "reading"; name: string }
  | { status: "read"; name: string; pages: number | null }
  | { status: "error"; name: string };

interface CVInputProps {
  cvText: string;
  onCvText: (text: string) => void;
  file: FileState;
  onFile: (file: File) => void;
  onCheck: () => void;
  jobText: string;
  onJobText: (text: string) => void;
  onFit: () => void;
  /** Shown as an alert under the CV step. Empty when all is well. */
  cvError: string;
  /** Shown as an alert under the job step. Empty when all is well. */
  fitError: string;
  /** A short progress message, announced politely to screen readers. */
  status: string;
  /** Runs the tool on a made-up CV and job. */
  onDemo: () => void;
}

const alertClass =
  "mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12px] leading-relaxed text-red-800";

function fileHint(file: FileState): string {
  if (file.status === "reading") return "Reading in your browser…";
  if (file.status === "error")
    return "We could not use this file. Choose another, or paste the text.";
  if (file.status === "read") {
    const pages =
      file.pages === null ? "" : ` ${file.pages} ${file.pages === 1 ? "page" : "pages"}.`;
    return `Read in your browser.${pages} Choose another file to replace it.`;
  }
  return "Drop a file here, or click to browse";
}

export function CVInput({
  cvText,
  onCvText,
  file,
  onFile,
  onCheck,
  jobText,
  onJobText,
  onFit,
  cvError,
  fitError,
  status,
  onDemo,
}: CVInputProps) {
  const [dragging, setDragging] = useState(false);
  const reading = file.status === "reading";

  return (
    <>
      <div className="input-grid">
        <section className="panel" id="cv-step">
          <div className="step-heading">
            <span className="step-number">1</span>
            <div>
              <h2>Start with your CV</h2>
              <p>Upload a file or paste your text below.</p>
            </div>
          </div>
          <label
            className={`drop-area ${dragging ? "border-primary bg-[var(--soft-teal)]" : ""}`}
            data-testid="cv-drop-area"
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const dropped = e.dataTransfer.files[0];
              if (dropped) onFile(dropped);
            }}
          >
            <Upload size={26} />
            <strong>{file.status === "idle" ? "Upload your CV: PDF or Word" : file.name}</strong>
            <span>{fileHint(file)}</span>
            <small>PDF or DOCX, up to 5 MB. LinkedIn’s “Save to PDF” file works too.</small>
            <input
              aria-label="Upload your CV: PDF or Word"
              type="file"
              accept=".pdf,.doc,.docx"
              onChange={(e) => {
                const chosen = e.target.files?.[0];
                if (chosen) onFile(chosen);
                // Clear the field so that choosing the same file again still counts as a change.
                e.target.value = "";
              }}
            />
          </label>
          <p className="privacy-note">
            <LockKeyhole size={13} /> Read in your browser. Nothing is uploaded or stored.
          </p>
          <label className="field-label" htmlFor="cv-text">
            or paste the text
          </label>
          <textarea
            id="cv-text"
            placeholder="Paste the text from your CV here…"
            rows={5}
            value={cvText}
            onChange={(e) => onCvText(e.target.value)}
            aria-describedby={file.status === "read" ? "cv-text-hint" : undefined}
          />
          {file.status === "read" && (
            <p id="cv-text-hint" className="input-hint !mt-2">
              This is the text we read from your file. Correct anything that looks wrong, then check
              again.
            </p>
          )}
          <button className="button primary" onClick={onCheck} disabled={reading}>
            Check my CV <ArrowRight size={16} />
          </button>
          <button type="button" className="text-button demo-button" onClick={onDemo}>
            No CV to hand? Try a made-up one
          </button>
          {cvError && (
            <p role="alert" className={alertClass}>
              {cvError}
            </p>
          )}
        </section>
        <section className="panel optional-panel" id="job-step">
          <div className="step-heading">
            <span className="step-number">2</span>
            <div>
              <h2>
                See how the job fits <span className="optional-label">Optional</span>
              </h2>
              <p>A good CV is only half the picture.</p>
            </div>
          </div>
          <label className="field-label" htmlFor="job-description">
            Paste a job description to check your fit
          </label>
          <textarea
            id="job-description"
            placeholder="Paste the role, responsibilities and must-haves…"
            rows={10}
            value={jobText}
            onChange={(e) => onJobText(e.target.value)}
          />
          <button className="button secondary" onClick={onFit} disabled={reading}>
            Check my fit <ArrowRight size={16} />
          </button>
          {fitError && (
            <p role="alert" className={alertClass}>
              {fitError}
            </p>
          )}
          <p className="input-hint">
            Find out where your experience aligns, and what to make clearer.
          </p>
        </section>
      </div>
      <p className="action-notice" role="status">
        {status}
      </p>
    </>
  );
}
