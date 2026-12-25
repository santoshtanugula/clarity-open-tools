import { Link } from "@tanstack/react-router";
import { ArrowRight, Phone } from "lucide-react";

/**
 * Off until calls have worked on real phones. The page itself is open to anyone with the
 * link. Set to true to show the banner on the home page and on Mock Interview.
 */
const SHOWN: boolean = false;

/** The way in to the live interview, from the pages around it. */
export function LiveBanner() {
  if (!SHOWN) return null;
  return (
    <Link to="/live-interview" className="live-banner">
      <span className="live-face" aria-hidden="true">
        K
      </span>
      <span>
        <strong>Live Interview</strong>
        <span>A real conversation, out loud. She asks, you talk, she follows up.</span>
      </span>
      <span className="live-banner-go">
        <Phone size={18} aria-hidden="true" /> Start a call{" "}
        <ArrowRight size={17} aria-hidden="true" />
      </span>
    </Link>
  );
}
