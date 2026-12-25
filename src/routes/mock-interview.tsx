import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { FlowSteps } from "@/components/FlowSteps";
import { LiveBanner } from "@/components/live/LiveBanner";
import { PageHeading } from "@/components/PageHeading";
import { InterviewTool } from "@/components/InterviewTool";
import { AiProvider } from "@/components/ai/AiProvider";
import { siteAiClient } from "@/lib/ai/client";
export const Route = createFileRoute("/mock-interview")({
  head: () => ({
    meta: [
      { title: "Mock Interview — Clarity Open Tools" },
      {
        name: "description",
        content:
          "Practise interview answers out loud. Your browser asks the question and turns your answer into text, and you see your pace, filler words and what to work on. Free, by Clarity Lane.",
      },
      { property: "og:title", content: "Mock Interview — Clarity Open Tools" },
      {
        property: "og:description",
        content:
          "A calm space to practise interview answers out loud, with plain feedback on how you came across.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MockInterview,
});
function MockInterview() {
  const navigate = useNavigate();
  return (
    <div className="container tool-page">
      <PageHeading
        eyebrow="FIND YOUR WORDS. BUILD YOUR CONFIDENCE."
        title="Mock Interview"
        description="A calm space to practise out loud, reflect on your answers, and feel a little more prepared."
      />
      <FlowSteps current="interview" />
      <LiveBanner />
      <AiProvider client={siteAiClient}>
        <InterviewTool onAddCv={() => void navigate({ to: "/cv-check" })} />
      </AiProvider>
    </div>
  );
}
