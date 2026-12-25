import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { useAiClient } from "./context";
import { freeAgainAt } from "@/lib/ai/client";
import { freeLevel, type FreeUse } from "@/lib/ai/free-use";
import { useFreeUse } from "@/lib/ai/free-use-store";
import { useOwnAi } from "@/lib/ai/own-ai";

/** The space does not break, so the face is never left alone on a line. */
const USE_YOURS = "Use yours\u00a0😜";

/** The line under the count, for how much is left. */
export function nudgeFor(use: Exclude<FreeUse, { status: "off" }>): string {
  if (use.status === "unknown")
    return "There is a small daily amount. We can’t see today’s count right now.";
  switch (freeLevel(use)) {
    case "gone":
      return `All gone! More at ${freeAgainAt()}. ${USE_YOURS}`;
    case "low":
      return `Only ${use.left} left for everyone here. ${USE_YOURS}`;
    default:
      return `Shared by everyone here. ${USE_YOURS}`;
  }
}

/** Today's shared count, or null when there is nothing to show the person. */
function useSharedFreeUse() {
  const client = useAiClient();
  const { key } = useOwnAi();
  const use = useFreeUse(client.freeUse, key === null);
  return key !== null || !use || use.status === "off" ? null : use;
}

/**
 * How much of today's shared free AI is used, live. Shows nothing when AI is off for the
 * site, or when the person already uses their own account and this count is not theirs.
 */
export function FreeAiMeter() {
  const use = useSharedFreeUse();
  if (!use) return null;
  if (use.status === "unknown")
    return (
      <div className="free-ai">
        <strong>Free AI, shared by everyone</strong>
        <small>{nudgeFor(use)}</small>
      </div>
    );
  return (
    <div className={`free-ai is-${freeLevel(use)}`}>
      <strong>
        {use.used.toLocaleString("en-IN")} of {use.limit.toLocaleString("en-IN")} free AI tries used
        today
      </strong>
      <span className="free-ai-bar" aria-hidden="true">
        <span style={{ width: `${(use.used / use.limit) * 100}%` }} />
      </span>
      <small>{nudgeFor(use)}</small>
    </div>
  );
}

/** The same count on the home page, with the way to an own account beside it. */
export function FreeAiStrip() {
  const use = useSharedFreeUse();
  if (!use) return null;
  const plenty = use.status === "unknown" || freeLevel(use) === "plenty";
  return (
    <section className="free-ai-strip" aria-label="Free AI left today">
      <FreeAiMeter />
      <Link to="/connect-ai" className={`button ${plenty ? "secondary" : "primary"}`}>
        Use my own AI <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </section>
  );
}
