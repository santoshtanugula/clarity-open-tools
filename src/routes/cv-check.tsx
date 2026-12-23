import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PageHeading } from "@/components/PageHeading";
import { FlowSteps } from "@/components/FlowSteps";
import { CVCheckTool } from "@/components/CVCheckTool";
import { AiProvider } from "@/components/ai/AiProvider";
import { serverAiClient } from "@/lib/ai/client";
export const Route = createFileRoute("/cv-check")({
  head: () => ({
    meta: [
      { title: "CV Check — Clarity Open Tools" },
      {
        name: "description",
        content:
          "A private, line-by-line CV review and job-fit check that runs in your browser. Your CV is never uploaded. Free career tools by Clarity Lane.",
      },
      { property: "og:title", content: "CV Check — Clarity Open Tools" },
      {
        property: "og:description",
        content:
          "Make your experience and impact clearer. Your CV is read in your browser and never uploaded.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CVCheck,
});
function CVCheck() {
  const navigate = useNavigate();
  return (
    <div className="container tool-page">
      <PageHeading
        eyebrow="A CLEARER STORY, LINE BY LINE"
        title="CV Check"
        description="See what’s working in your CV, what’s missing, and whether a job is worth applying to."
      />
      <FlowSteps current="cv" />
      <AiProvider client={serverAiClient}>
        <CVCheckTool onPractise={() => void navigate({ to: "/mock-interview" })} />
      </AiProvider>
    </div>
  );
}
