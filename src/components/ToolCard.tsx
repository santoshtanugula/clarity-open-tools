import { Link } from "@tanstack/react-router";
import { ArrowRight, FileText, Mic, Check, LockKeyhole, AudioLines } from "lucide-react";

export function ToolCard({ interview = false }: { interview?: boolean }) {
  return (
    <Link
      to={interview ? "/mock-interview" : "/cv-check"}
      className={`tool-card ${interview ? "interview-card" : ""}`}
    >
      <div className="tool-card-top">
        <span className="tool-icon">{interview ? <Mic size={23} /> : <FileText size={23} />}</span>
        <span className="free-label">FREE TOOL</span>
      </div>
      <h2>{interview ? "Mock Interview" : "CV Check"}</h2>
      <p className="tool-description">
        {interview
          ? "Practise out loud. Add your CV and a job post, and the interviewer asks about both."
          : "Score every line of your CV and see which of a job’s keywords it is missing. Your CV stays in your browser unless you choose an AI suggestion."}
      </p>
      <div className="card-illustration" aria-hidden="true">
        {interview ? (
          <div className="interview-mini">
            <div className="mini-question">
              <span className="mini-label">QUESTION 1 OF 5</span>
              <span>
                Tell me about a time you
                <br />
                led a team through a change.
              </span>
            </div>
            <div className="voice-row">
              <span className="mini-mic">
                <Mic size={18} />
              </span>
              <AudioLines size={76} strokeWidth={1.4} />
              <span className="voice-text">
                Your next chapter,
                <br />
                <strong>in your own words.</strong>
              </span>
            </div>
          </div>
        ) : (
          <div className="cv-mini">
            <div className="mini-document">
              <div className="document-header">
                <span className="document-avatar" />
                <span>
                  <i />
                  <i />
                </span>
              </div>
              <div className="document-line">
                <i />
                <span>
                  <Check size={10} /> 8/10
                </span>
              </div>
              <div className="document-line">
                <i />
                <span>
                  <Check size={10} /> 9/10
                </span>
              </div>
              <div className="document-line">
                <i />
                <span className="warm-score">6/10</span>
              </div>
            </div>
            <div className="mini-verdict">
              <span className="verdict-icon">
                <Check size={14} />
              </span>
              <div>
                <strong>Make your impact clear.</strong>
                <span>A stronger CV, line by line.</span>
              </div>
            </div>
          </div>
        )}
      </div>
      <div className="tool-card-bottom">
        <span>
          {interview ? "Practise an interview" : "Check your CV"} <ArrowRight size={18} />
        </span>
        <small>
          {interview ? (
            "At your own pace"
          ) : (
            <>
              <LockKeyhole size={12} /> Private by design
            </>
          )}
        </small>
      </div>
    </Link>
  );
}
