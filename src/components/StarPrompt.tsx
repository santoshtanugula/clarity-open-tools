import { Github, Star } from "lucide-react";

const REPO_URL = "https://github.com/santoshtanugula/clarity-open-tools";

/** A quiet thank-you under a person's own results. Never shown on the example. */
export function StarPrompt() {
  return (
    <aside className="star-prompt" aria-label="Support the project">
      <Star size={20} className="star-prompt-icon" aria-hidden="true" />
      <div className="min-w-0">
        <p className="star-prompt-title">Found this useful?</p>
        <p className="star-prompt-text">
          These tools are free and open source. A star on GitHub helps other job seekers find them.
        </p>
      </div>
      <a
        className="button secondary star-prompt-button"
        href={REPO_URL}
        target="_blank"
        rel="noreferrer"
      >
        <Github size={16} /> Star on GitHub
      </a>
    </aside>
  );
}
