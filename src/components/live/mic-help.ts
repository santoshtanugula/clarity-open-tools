import type { EarProblem } from "@/lib/live/ears";

/** Why she cannot hear, and what to do about it. */
export const MIC_HELP: Record<EarProblem, { title: string; text: string }> = {
  blocked: {
    title: "The microphone is blocked",
    text: "Allow it in your browser’s settings for this page, then try again. Opened this from Telegram, WhatsApp or LinkedIn? Use its menu to open it in Chrome or Safari.",
  },
  "no-microphone": {
    title: "No microphone was found",
    text: "Plug one in, or close another app that is using it, then try again.",
  },
  network: {
    title: "Your browser could not reach its speech service",
    text: "Check your connection and try again.",
  },
  failed: {
    title: "This browser cannot turn speech into text",
    text: "Open this page in Chrome, or connect your own AI, which works in any browser.",
  },
  credit: {
    title: "Your OpenRouter account has no credit",
    text: "Add credit, or go back and switch the live voice off.",
  },
  key: {
    title: "Your AI account is no longer connected",
    text: "Go back and connect it again.",
  },
  none: {
    title: "Your AI account cannot listen right now",
    text: "No private provider offers it. Go back and switch the live voice off.",
  },
};
