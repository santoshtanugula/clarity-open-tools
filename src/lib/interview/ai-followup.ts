/**
 * Asks the AI interviewer for a follow-up question. If it cannot, says why in the
 * interview's own words, and the interview simply goes on to the next question.
 */
import type { AiClient } from "@/lib/ai/client";

import type { FollowupOutcome, FollowupRequest } from "./useInterview";

/** Why there is no follow-up, said in the interview's own words. */
const NO_FOLLOWUP: Record<string, string> = {
  busy: "The free AI is busy right now, so here is the next question. Try the AI interviewer again in a few minutes.",
  no_private_model: "No private AI model is free right now, so here is the next question.",
};
const NO_FOLLOWUP_OTHER = "The AI interviewer could not answer, so here is the next question.";

export async function askFollowup(
  client: AiClient,
  request: FollowupRequest,
): Promise<FollowupOutcome> {
  const result = await client.followup(request);
  if (result.ok) return { question: result.data.followup };
  return { message: NO_FOLLOWUP[result.code] ?? NO_FOLLOWUP_OTHER };
}
