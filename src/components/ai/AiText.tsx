import { useState } from "react";
import { Check, Copy } from "lucide-react";

import { splitPlaceholders } from "@/lib/ai/placeholders";

/**
 * AI text with every [placeholder] marked, so it is plain which parts the person must
 * fill in with their own facts before using it.
 */
export function AiText({ text }: { text: string }) {
  const parts = splitPlaceholders(text);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="ai-placeholder" title="Fill this in with your own detail">
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  );
}

/** Shown when the number guard took out a number the AI made up. */
export function AdjustedNote() {
  return (
    <p className="ai-adjusted" role="note">
      We removed a number the AI made up. Put your real figure where you see [number].
    </p>
  );
}

/** A copy button that says when it worked, and points to selecting by hand when not. */
export function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    try {
      if (!navigator.clipboard) throw new Error("no clipboard");
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
  };
  return (
    <span className="ai-copy">
      <button type="button" className="text-button" onClick={copy} aria-label={label}>
        {state === "copied" ? (
          <Check size={14} aria-hidden="true" />
        ) : (
          <Copy size={14} aria-hidden="true" />
        )}
        {state === "copied" ? "Copied" : "Copy"}
      </button>
      <span role="status" className="sr-only">
        {state === "copied"
          ? "Copied."
          : state === "failed"
            ? "Copying did not work. Select the text and copy it."
            : ""}
      </span>
      {state === "failed" && <small>Select the text and copy it.</small>}
    </span>
  );
}
