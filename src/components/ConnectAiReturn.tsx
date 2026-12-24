import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, X } from "lucide-react";

import { consentStore } from "@/lib/ai/consent";
import { CALLBACK_PATH, finishSignIn, type ConnectProblem } from "@/lib/ai/own-ai";
import { ConnectAi } from "./ai/ConnectAi";

const PROBLEMS: Record<ConnectProblem, string> = {
  denied: "OpenRouter was not given permission, so nothing changed.",
  expired: "That sign-in took too long or was already used.",
  offline: "OpenRouter could not be reached. Check your connection.",
  refused: "OpenRouter could not finish the connection.",
};

type State =
  | { status: "manage" }
  | { status: "working" }
  | { status: "done" }
  | { status: "problem"; why: ConnectProblem };

/**
 * Where OpenRouter sends a person back to: it finishes the connection in their browser.
 * Opened from the footer, it is where to connect, change or disconnect.
 */
export function ConnectAiReturn() {
  const [state, setState] = useState<State>({ status: "working" });
  const [stillHere, setStillHere] = useState(false);
  const begun = useRef(false);

  useEffect(() => {
    // The one-time code works once, so this must never run twice.
    if (begun.current) return;
    begun.current = true;
    const { search } = window.location;
    if (!search) {
      setState({ status: "manage" });
      return;
    }
    // Take the code out of the address at once, so it is not kept in the browser's history.
    window.history.replaceState(window.history.state, "", CALLBACK_PATH);
    void finishSignIn(search).then((result) => {
      if (result.ok) consentStore.set("granted");
      setState(result.ok ? { status: "done" } : { status: "problem", why: result.problem });
    });
  }, []);

  const goBack = () => {
    window.close();
    // Some browsers do not let a page close its own tab.
    setTimeout(() => setStillHere(true), 300);
  };

  return (
    <div className="container connect-return">
      <section className="panel" aria-live="polite">
        {state.status === "manage" && (
          <>
            <h1>Your own AI</h1>
            <p className="muted">
              Everyone on this site shares a small number of free AI answers a day. With your own
              account, you get your own, and can choose a stronger paid AI if you wish.
            </p>
            <ConnectAi open />
            <p className="connect-links">
              Then go to: <Link to="/mock-interview">Mock Interview</Link>
              <Link to="/cv-check">CV Check</Link>
            </p>
          </>
        )}
        {state.status === "working" && (
          <>
            <span className="ai-dots" aria-hidden="true" />
            <h1>Connecting your AI…</h1>
          </>
        )}
        {state.status === "done" && (
          <>
            <span className="connect-mark is-done" aria-hidden="true">
              <Check size={34} />
            </span>
            <h1>Your own AI is connected</h1>
            <p className="muted">
              Your interview or CV is waiting in the tab you came from. It is connected too.
            </p>
            <button type="button" className="button primary" onClick={goBack}>
              Go back to it <ArrowRight size={16} aria-hidden="true" />
            </button>
            <p role="status" className="input-hint">
              {stillHere && "Your browser wants you to do it: close this tab to go back."}
            </p>
            <p className="connect-links">
              Or start here: <Link to="/mock-interview">Mock Interview</Link>
              <Link to="/cv-check">CV Check</Link>
            </p>
          </>
        )}
        {state.status === "problem" && (
          <>
            <span className="connect-mark" aria-hidden="true">
              <X size={34} />
            </span>
            <h1>Not connected yet</h1>
            <p className="muted">{PROBLEMS[state.why]}</p>
            <ConnectAi open lead="Try again" />
            <p className="connect-links">
              Or carry on without it: <Link to="/mock-interview">Mock Interview</Link>
              <Link to="/cv-check">CV Check</Link>
            </p>
          </>
        )}
      </section>
    </div>
  );
}
