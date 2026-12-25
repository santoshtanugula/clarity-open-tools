import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";

import { wayOut, type WayOut } from "@/lib/live/in-app";

/** Shown only inside another app's browser: one tap to the browser where the call works best. */
export function OpenOutside() {
  const [way, setWay] = useState<WayOut | null>(null);
  useEffect(() => {
    setWay(wayOut(navigator.userAgent, "TelegramWebviewProxy" in window, window.location.href));
  }, []);
  if (!way) return null;
  return (
    <aside className="live-outside">
      <p>
        <strong>She hears you best in {way.browser}.</strong> Your choices come along.
      </p>
      <a className="button primary" href={way.href}>
        Open in {way.browser} <ExternalLink size={17} aria-hidden="true" />
      </a>
    </aside>
  );
}
