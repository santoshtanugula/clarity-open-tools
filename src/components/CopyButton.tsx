import { useState } from "react";
import { Check, Copy } from "lucide-react";

/** Copies a text, and says so until the text changes. */
export function CopyButton({ text, what }: { text: string; what?: string }) {
  const [copied, setCopied] = useState<{ text: string; ok: boolean } | null>(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied({ text, ok: true });
    } catch {
      setCopied({ text, ok: false });
    }
  };
  const done = copied?.text === text ? copied : null;
  return (
    <button type="button" className="button secondary letter-copy" onClick={() => void copy()}>
      {done?.ok ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
      <span aria-live="polite">
        {done ? (done.ok ? "Copied" : "Could not copy") : "Copy"}
        {what && <span className="sr-only"> {what}</span>}
      </span>
    </button>
  );
}
