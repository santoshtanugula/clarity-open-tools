import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { CVCheckTool } from "@/components/CVCheckTool";
import { AiProvider } from "@/components/ai/AiProvider";
import { beatFrom, SITE } from "@/lib/cv-card";
import { siteAiClient } from "@/lib/ai/client";
/** The picture shown when someone posts a link to this page. */
const PREVIEW = `https://${SITE}/og-cv-check.png`;

export const Route = createFileRoute("/cv-check")({
  validateSearch: (search: Record<string, unknown>): { beat?: number } => {
    const beat = beatFrom(search["beat"]);
    return beat === undefined ? {} : { beat };
  },
  head: () => ({
    meta: [
      { title: "CV Check — Clarity Open Tools" },
      {
        name: "description",
        content:
          "A private, line-by-line CV review and job-fit check that runs in your browser. Your CV is never uploaded. Free career tools by Clarity Lane.",
      },
      { property: "og:title", content: "Every line of your CV, out of 10" },
      {
        property: "og:description",
        content:
          "See which lines of your CV are strong, which are weak, and what to fix first. Free, with no sign-up.",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: PREVIEW },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "A CV with every line marked in yellow by its score" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: PREVIEW },
    ],
  }),
  component: CVCheck,
});
function CVCheck() {
  const navigate = useNavigate();
  const { beat } = Route.useSearch();
  return (
    <div className="tool-page">
      <AiProvider client={siteAiClient}>
        <CVCheckTool beat={beat} onPractise={() => void navigate({ to: "/mock-interview" })} />
      </AiProvider>
    </div>
  );
}
