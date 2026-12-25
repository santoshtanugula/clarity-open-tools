import { Github, Linkedin } from "lucide-react";

const REPO_URL = "https://github.com/santoshtanugula/clarity-open-tools";
const LINKEDIN_URL = "https://www.linkedin.com/in/santoshtanugula/";

/** Asked only once a person has their own result. Nothing waits behind it. */
export function Support() {
  return (
    <aside className="support" aria-label="Support the project">
      <div>
        <h3>Found this useful?</h3>
        <p>It is free and open source, made by Santosh Tanugula. A star helps others find it.</p>
      </div>
      <div className="support-links">
        <a className="button primary" href={REPO_URL} target="_blank" rel="noreferrer">
          <Github size={17} aria-hidden="true" /> Star on GitHub
        </a>
        <a className="button secondary" href={LINKEDIN_URL} target="_blank" rel="noreferrer">
          <Linkedin size={17} aria-hidden="true" /> Follow Santosh
        </a>
      </div>
    </aside>
  );
}

/** Shown under a CV the person has just downloaded. */
export function FollowCard() {
  return (
    <aside className="follow-card" aria-label="Follow the maker">
      <p>
        <b>Your CV is ready.</b>
        <span>Santosh Tanugula made this tool, and writes about careers on LinkedIn.</span>
      </p>
      <a className="button primary" href={LINKEDIN_URL} target="_blank" rel="noreferrer">
        <Linkedin size={17} aria-hidden="true" /> Follow on LinkedIn
      </a>
    </aside>
  );
}
