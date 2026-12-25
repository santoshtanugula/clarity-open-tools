import { useEffect, useId, useState } from "react";
import { Check, ChevronDown, KeyRound, LogIn, ShieldCheck, Undo2 } from "lucide-react";

import { FreeAiMeter } from "./FreeAiMeter";
import { ModelPicker } from "./ModelPicker";
import { consentStore } from "@/lib/ai/consent";
import type { FreeCount } from "@/lib/ai/free-use";
import {
  checkKey,
  OPENROUTER_CREDIT_URL,
  OPENROUTER_KEYS_URL,
  ownAi,
  signInAddress,
  useOwnAi,
  type OwnAi,
} from "@/lib/ai/own-ai";

const STEPS = [
  { icon: LogIn, title: "Sign in", text: "OpenRouter opens. Use Google or your email." },
  { icon: Check, title: "Say yes", text: "Allow Clarity Open Tools." },
  { icon: Undo2, title: "Come back", text: "You are connected. Nothing to copy." },
];

/**
 * "Use my own AI": connects the person's own OpenRouter account, so they do not share
 * the site's small daily allowance and can choose a paid model. Folded to one line until it is wanted.
 */
export function ConnectAi({
  open: openAtFirst = false,
  lead,
  shared = true,
}: {
  /** True to show the steps at once, such as when the shared AI has just run out. */
  open?: boolean;
  lead?: string;
  /** False where the site's shared free AI is not used, so its count would mislead. */
  shared?: boolean;
}) {
  const own = useOwnAi();
  const [open, setOpen] = useState(openAtFirst);
  const id = useId();

  if (own.key) return <Connected own={own} apiKey={own.key} open={openAtFirst} />;
  return (
    <div className="own-ai">
      {shared && <FreeAiMeter />}
      <button
        type="button"
        className="own-ai-toggle"
        aria-expanded={open}
        aria-controls={`${id}-steps`}
        onClick={() => setOpen(!open)}
      >
        <KeyRound size={16} aria-hidden="true" />
        <span>
          <strong>{lead ?? "Use my own AI"}</strong>
          <small>
            Free answers of your own, or a stronger AI from your own credit. About a minute.
          </small>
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
        for AI providers that don’t train on it.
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

function Connected({ own, apiKey, open }: { own: OwnAi; apiKey: string; open: boolean }) {
  const [account, setAccount] = useState<{ free: FreeCount | null; everPaid: boolean } | null>(
    null,
  );
  useEffect(() => {
    let live = true;
    void checkKey(apiKey).then((result) => {
      if (live && result.status === "works") setAccount(result);
    });
    return () => {
      live = false;
    };
  }, [apiKey]);
  const free = account?.free;

  return (
    <div className="own-ai is-on">
      <div className="own-ai-on">
        <span className="own-ai-icon" aria-hidden="true">
          <Check size={18} />
        </span>
        <span role="status">
          <strong>Your own AI is connected</strong>
          <small>
            {own.model
              ? `Using ${own.model.name}, from your credit.`
              : free
                ? `${free.left} of ${free.limit} free answers left today. Costs nothing.`
                : "Uses free models only. Costs nothing."}
          </small>
        </span>
        <button type="button" className="text-button" onClick={() => ownAi.disconnect()}>
          Disconnect
        </button>
      </div>
      <details className="own-ai-paste" open={open}>
        <summary>Choose your AI</summary>
        <ModelPicker chosen={own.model} />
        {own.model && account?.everPaid === false && (
          <p className="own-ai-credit" role="status">
            Paid AI needs credit first.{" "}
            <a href={OPENROUTER_CREDIT_URL} target="_blank" rel="noreferrer">
              Add credit at OpenRouter
            </a>
          </p>
        )}
        <p className="input-hint">
          You pay OpenRouter, never us. Costs are estimates; a 5-question interview uses up to 10
          answers. The maker of a paid AI may keep your text for a short time for safety checks.{" "}
          <a href={OPENROUTER_KEYS_URL} target="_blank" rel="noreferrer">
            Set a spending limit or delete the key
          </a>
          . “Disconnect” only removes it from this browser.
        </p>
      </details>
    </div>
  );
}
