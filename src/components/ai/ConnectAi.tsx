import { useEffect, useId, useState } from "react";
import { Check, ChevronDown, KeyRound, LogIn, ShieldCheck, Undo2 } from "lucide-react";

import { consentStore } from "@/lib/ai/consent";
import {
  checkKey,
  OPENROUTER_KEYS_URL,
  ownAi,
  signInAddress,
  useOwnAi,
  type FreeLeft,
  type OwnAi,
} from "@/lib/ai/own-ai";

const STEPS = [
  { icon: LogIn, title: "Sign in", text: "OpenRouter opens. Use Google or your email." },
  { icon: Check, title: "Say yes", text: "Allow Clarity Open Tools." },
  { icon: Undo2, title: "Come back", text: "You are connected. Nothing to copy." },
];

/**
 * "Use my own free AI": connects the person's own OpenRouter account, so they do not share
 * the site's small daily allowance. Folded to one line until it is wanted.
 */
export function ConnectAi({
  open: openAtFirst = false,
  lead,
}: {
  /** True to show the steps at once, such as when the shared AI has just run out. */
  open?: boolean;
  lead?: string;
}) {
  const own = useOwnAi();
  const [open, setOpen] = useState(openAtFirst);
  const id = useId();

  if (own.key) return <Connected own={own} apiKey={own.key} />;
  return (
    <div className="own-ai">
      <button
        type="button"
        className="own-ai-toggle"
        aria-expanded={open}
        aria-controls={`${id}-steps`}
        onClick={() => setOpen(!open)}
      >
        <KeyRound size={16} aria-hidden="true" />
        <span>
          <strong>{lead ?? "Use my own free AI"}</strong>
          <small>Your own daily answers, not shared with anyone. Free, about a minute.</small>
        </span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && (
        <div id={`${id}-steps`}>
          <ConnectSteps />
        </div>
      )}
    </div>
  );
}

function ConnectSteps() {
  const [remember, setRemember] = useState(true);
  const [state, setState] = useState<"idle" | "waiting" | "blocked">("idle");

  const signIn = async () => {
    // Opened before anything else, or the browser would block it as a pop-up. It is cut off
    // from this page first, so the other site cannot reach back into it.
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    try {
      const address = await signInAddress(remember);
      consentStore.set("granted");
      setState("waiting");
      if (tab) tab.location.href = address;
      else window.location.assign(address);
    } catch {
      tab?.close();
      setState("blocked");
    }
  };

  return (
    <div className="own-ai-body">
      <ol className="own-ai-steps">
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <li key={title}>
            <span className="own-ai-icon" aria-hidden="true">
              <Icon size={18} />
            </span>
            <strong>
              {i + 1}. {title}
            </strong>
            <small>{text}</small>
          </li>
        ))}
      </ol>
      <button type="button" className="button primary" onClick={() => void signIn()}>
        <LogIn size={16} aria-hidden="true" />
        {state === "waiting" ? "Open OpenRouter again" : "Connect with OpenRouter"}
      </button>
      <p role="status" className="input-hint">
        {state === "waiting" && "Finish in the other tab. This page connects by itself."}
        {state === "blocked" &&
          "Your browser is blocking storage, which signing in needs. Leave private mode, or paste a key below."}
      </p>
      <label className="own-ai-check">
        <input
          type="checkbox"
          checked={remember}
          onChange={(event) => setRemember(event.target.checked)}
        />
        Remember on this device. Untick on a shared computer.
      </label>
      <p className="own-ai-private">
        <ShieldCheck size={15} aria-hidden="true" />
        Your key stays in this browser. Your text goes from here straight to OpenRouter, and we ask
        for models that don’t store or train on it.
      </p>
      <PasteKey remember={remember} />
    </div>
  );
}

const PASTE_PROBLEMS = {
  refused: "OpenRouter did not accept that key. Copy the whole key and try again.",
  offline: "OpenRouter could not be reached. Check your connection and try again.",
};

/** For people who already have a key, or whose browser will not go through signing in. */
function PasteKey({ remember }: { remember: boolean }) {
  const id = useId();
  const [value, setValue] = useState("");
  const [state, setState] = useState<"idle" | "checking" | keyof typeof PASTE_PROBLEMS>("idle");

  const use = async () => {
    const key = value.trim();
    setState("checking");
    const { status } = await checkKey(key);
    if (status !== "works") {
      setState(status);
      return;
    }
    consentStore.set("granted");
    ownAi.connect(key, remember);
  };

  return (
    <details className="own-ai-paste">
      <summary>I already have an OpenRouter key</summary>
      <label className="field-label" htmlFor={id}>
        Your key
      </label>
      <div>
        <input
          id={id}
          type="password"
          autoComplete="off"
          spellCheck={false}
          placeholder="sk-or-…"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            // This can sit inside the interview form, which Enter would send.
            if (event.key !== "Enter") return;
            event.preventDefault();
            if (value.trim()) void use();
          }}
        />
        <button
          type="button"
          className="button secondary"
          disabled={!value.trim() || state === "checking"}
          onClick={() => void use()}
        >
          {state === "checking" ? "Checking…" : "Use this key"}
        </button>
      </div>
      <p role="status" className="input-hint">
        {state === "refused" || state === "offline" ? PASTE_PROBLEMS[state] : ""}
      </p>
    </details>
  );
}

function Connected({ own, apiKey }: { own: OwnAi; apiKey: string }) {
  const id = useId();
  const [free, setFree] = useState<FreeLeft | null>(null);
  useEffect(() => {
    let live = true;
    void checkKey(apiKey).then((result) => {
      if (live && result.status === "works") setFree(result.free);
    });
    return () => {
      live = false;
    };
  }, [apiKey]);

  return (
    <div className="own-ai is-on">
      <div className="own-ai-on">
        <span className="own-ai-icon" aria-hidden="true">
          <Check size={18} />
        </span>
        <span role="status">
          <strong>Your own AI is connected</strong>
          <small>
            {own.paid
              ? "Uses your OpenRouter credits."
              : free
                ? `${free.left} of ${free.limit} free answers left today. Costs nothing.`
                : "Uses free models only. Costs nothing."}
          </small>
        </span>
        <button type="button" className="text-button" onClick={() => ownAi.disconnect()}>
          Disconnect
        </button>
      </div>
      <details className="own-ai-paste">
        <summary>Options</summary>
        <label className="ai-switch" htmlFor={id}>
          <input
            id={id}
            type="checkbox"
            role="switch"
            checked={own.paid}
            onChange={(event) => ownAi.setPaid(event.target.checked)}
          />
          <span className="ai-switch-track" aria-hidden="true" />
          <span>Use my credits for a faster AI</span>
        </label>
        <p className="input-hint">
          Usually under 1 US cent an answer, from credit you add at OpenRouter.{" "}
          <a href={OPENROUTER_KEYS_URL} target="_blank" rel="noreferrer">
            Set a spending limit or delete the key
          </a>
          . “Disconnect” only removes it from this browser.
        </p>
      </details>
    </div>
  );
}
