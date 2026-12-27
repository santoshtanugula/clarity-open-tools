import { createFileRoute } from "@tanstack/react-router";
import { SITE } from "@/lib/cv-card";
import { gameAddress, readResult, titleFor } from "@/lib/last-the-month/result";

/** The picture shown when someone posts a link to this page. */
const PREVIEW = `https://${SITE}/og-last-the-month.png`;
const DESCRIPTION =
  "₹19,000 comes in. The PG and the EMI take ₹14,000. Make the rest last till day 30. A one-minute game, free, with no sign-up.";

export const Route = createFileRoute("/last-the-month")({
  validateSearch: readResult,
  head: ({ match }) => {
    const title = titleFor(match.search);
    return {
      meta: [
        { title: "Last the month — Clarity Open Tools" },
        { name: "description", content: DESCRIPTION },
        { property: "og:title", content: title },
        { property: "og:description", content: DESCRIPTION },
        { property: "og:type", content: "website" },
        { property: "og:image", content: PREVIEW },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        {
          property: "og:image:alt",
          content: "Last the month: ₹5,000 left on day 1 of 30, and the gym wants ₹1,330",
        },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:image", content: PREVIEW },
        { name: "theme-color", content: "#20123a" },
      ],
    };
  },
  component: Game,
});

/** The game is its own small page, compiled from Blood. It fills the screen here. */
function Game() {
  return (
    <iframe
      className="game-frame"
      src={gameAddress(Route.useSearch())}
      title="Last the month, a game"
      allow="web-share; clipboard-write; vibrate"
    />
  );
}
