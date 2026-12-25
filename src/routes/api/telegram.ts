import { createFileRoute } from "@tanstack/react-router";

import { botDeps, connect, receive } from "@/lib/telegram/bot.server";

/** The Telegram bot. POST is for Telegram; opening the address once connects the bot. */
export const Route = createFileRoute("/api/telegram")({
  server: {
    handlers: {
      POST: ({ request }) => receive(request, botDeps()),
      GET: () => connect(botDeps()),
    },
  },
});
