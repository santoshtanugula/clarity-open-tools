import { useState } from "react";
import { Upload, LockKeyhole, ArrowRight } from "lucide-react";
export function CVInput() {
  const [filename, setFilename] = useState("");
  const [notice, setNotice] = useState("");
  const showSample = () => {
    setNotice("Sample preview only. Your input has not been read or assessed.");
    document.getElementById("cv-results")?.scrollIntoView({ behavior: "instant", block: "start" });
  };
  return (
    <>
      <div className="input-grid">
        <section className="panel">
          <div className="step-heading">
            <span className="step-number">1</span>
            <div>
              <h2>Start with your CV</h2>
              <p>Upload a file or paste your text below.</p>
            </div>
          </div>
          <label
            className="drop-area"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              setFilename(e.dataTransfer.files[0]?.name ?? "");
            }}
          >
            <Upload size={26} />
            <strong>{filename || "Upload your CV: PDF or Word"}</strong>
            <span>
              {filename
                ? "Selected locally. File contents are not read."
                : "Drop a file here, or click to browse"}
            </span>
            <small>PDF, DOC or DOCX</small>
            <input
              aria-label="Upload your CV: PDF or Word"
              type="file"
              accept=".pdf,.doc,.docx"
              onChange={(e) => setFilename(e.target.files?.[0]?.name ?? "")}
            />
          </label>
          <p className="privacy-note">
            <LockKeyhole size={13} /> Read in your browser. Nothing is uploaded or stored.
          </p>
          <label className="field-label" htmlFor="cv-text">
            or paste the text
          </label>
          <textarea id="cv-text" placeholder="Paste the text from your CV here…" rows={5} />
          <button className="button primary" onClick={showSample}>
            Check my CV <ArrowRight size={16} />
          </button>
        </section>
        <section className="panel optional-panel">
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
          />
          <button className="button secondary" onClick={showSample}>
            Check my fit <ArrowRight size={16} />
          </button>
          <p className="input-hint">
            Find out where your experience aligns, and what to make clearer.
          </p>
        </section>
      </div>
      <p className="action-notice" role="status">
        {notice ||
          "Layout preview: these buttons show sample results only. No files or text are processed."}
      </p>
    </>
  );
}
