import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

/** The way in to the first-salary game, from the home page. */
export function GameBanner() {
  return (
    <Link to="/last-the-month" className="game-banner">
      <strong>₹5,000</strong>
      <span>
        <b>Last the month</b>
        <span>Your first salary, 30 days, one minute to play.</span>
      </span>
      <ArrowRight size={22} aria-hidden="true" />
    </Link>
  );
}
