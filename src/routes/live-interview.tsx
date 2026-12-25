import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AiProvider } from "@/components/ai/AiProvider";
import { LiveInterview } from "@/components/live/LiveInterview";
import { siteAiClient } from "@/lib/ai/client";
import { readPreset } from "@/lib/live/preset";

const TITLE = "Live Interview — Clarity Open Tools";
const DESCRIPTION =
  "A spoken mock interview that runs like a real one. She asks, you talk, she picks up on what you said. Free, no sign-up, and you can connect your own AI.";

export const Route = createFileRoute("/live-interview")({
  validateSearch: readPreset,
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Live,
});

function Live() {
  const navigate = useNavigate();
  const preset = Route.useSearch();
  return (
    <div className="container live-page">
      <AiProvider client={siteAiClient}>
        <LiveInterview preset={preset} onAddCv={() => void navigate({ to: "/cv-check" })} />
      </AiProvider>
    </div>
  );
}
