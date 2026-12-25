import { createFileRoute } from "@tanstack/react-router";
import { AiProvider } from "@/components/ai/AiProvider";
import { ConnectAiReturn } from "@/components/ConnectAiReturn";
import { siteAiClient } from "@/lib/ai/client";

export const Route = createFileRoute("/connect-ai")({
  head: () => ({
    meta: [
      { title: "Connect your own AI — Clarity Open Tools" },
      { name: "description", content: "Finishes connecting your own AI account." },
      { name: "robots", content: "noindex" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: ConnectAi,
});

function ConnectAi() {
  return (
    <AiProvider client={siteAiClient}>
      <ConnectAiReturn />
    </AiProvider>
  );
}
