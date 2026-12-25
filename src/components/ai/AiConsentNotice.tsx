import { useEffect, useId, useRef } from "react";
import { Sparkles } from "lucide-react";

import { useOwnAi } from "@/lib/ai/own-ai";

/** The wording is deliberate: do not soften it or leave any part out. */
export const AI_CONSENT_TEXT =
  "This sends your text to a free AI model through OpenRouter. We ask for models that don't store or train on it. Nothing is saved by us.";

/** The same, for a person whose text goes through their own account. */
export const OWN_AI_CONSENT_TEXT =
  "This sends your text from this browser to an AI model through your own OpenRouter account. We ask for AI providers that don't train on it. Nothing is saved by us.";

/** Before a live call that hears and speaks through the person's own account. */
export const VOICE_CONSENT_TEXT =
  "This sends your voice and your words from this browser to AI models through your own OpenRouter account. We ask for AI providers that don't train on it. Nothing is saved by us.";

/**
 * Asked before the first AI call of a visit. The person must choose: "Use AI" sends the
 * text, "No thanks" keeps the tool on fixed rules only.
 */
export function AiConsentNotice({
  onAccept,
  onDecline,
  voice = false,
}: {
  onAccept: () => void;
  onDecline: () => void;
  /** True when the person's voice is sent as well as their words. */
  voice?: boolean;
}) {
  const id = useId();
  const own = useOwnAi();
  const box = useRef<HTMLDivElement>(null);
  // Bring the question to the person, so keyboard and screen reader users meet it at once.
  useEffect(() => {
    box.current?.focus({ preventScroll: false });
  }, []);
  return (
    <div
      ref={box}
      className="ai-consent"
      role="group"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-text`}
      tabIndex={-1}
    >
      <p id={`${id}-title`} className="ai-consent-title">
        <Sparkles size={14} aria-hidden="true" /> Before we use AI
      </p>
      <p id={`${id}-text`}>
        {own.key ? (voice ? VOICE_CONSENT_TEXT : OWN_AI_CONSENT_TEXT) : AI_CONSENT_TEXT}
      </p>
      <div className="ai-consent-actions">
        <button type="button" className="button primary" onClick={onAccept}>
          Use AI
        </button>
        <button type="button" className="button secondary" onClick={onDecline}>
          No thanks
        </button>
      </div>
    </div>
  );
}
