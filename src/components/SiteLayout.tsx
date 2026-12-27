import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowUpRight, Github, KeyRound } from "lucide-react";
import type { ReactNode } from "react";

export function SiteLayout({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  if (pathname === "/last-the-month") return <main id="main">{children}</main>;
  return (
    <div className="site-shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="topbar">
        <div className="container topbar-inner">
          <Link to="/" className="wordmark">
            Clarity <span>Open Tools</span>
            <span className="brand-dot" />
          </Link>
          <nav aria-label="Main navigation">
            <Link to="/cv-check" activeProps={{ className: "nav-active" }}>
              CV Check
            </Link>
            <Link to="/mock-interview" activeProps={{ className: "nav-active" }}>
              Mock Interview
            </Link>
          </nav>
        </div>
      </header>
      <main id="main">{children}</main>
      {pathname !== "/" && pathname !== "/connect-ai" && (
        <section className="container mentor-band">
          <div>
            <span className="eyebrow">A LITTLE HUMAN PERSPECTIVE</span>
            <h2>Want a mentor’s view?</h2>
            <p>Join the Clarity Lane masterclass.</p>
          </div>
          <a
            className="button primary"
            href="https://claritylane.me/masterclass?utm_source=open-tools"
          >
            Reserve my seat <ArrowUpRight size={17} />
          </a>
        </section>
      )}
      <footer className="footer container">
        <a href="https://github.com/santoshtanugula/clarity-open-tools" className="github-link">
          <Github size={17} /> Star on GitHub <ArrowUpRight size={14} />
        </a>
        <a href="https://claritylane.me" className="made-by">
          Made by <strong>Clarity Lane</strong>
          <ArrowUpRight size={14} />
        </a>
        <Link to="/connect-ai" className="github-link">
          <KeyRound size={17} aria-hidden="true" /> My own AI
        </Link>
        <span className="footer-note">A little more clarity. A confident next step.</span>
      </footer>
    </div>
  );
}
