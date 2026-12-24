/**
 * The AI, called straight from the browser with the person's own OpenRouter key.
 *
 * The same prompts, privacy setting, shape checks and number guard as on the server, but
 * nothing passes through this site. Loaded only once an account is connected.
 */
import { DEFAULT_BASE_URL, MORE_FREE_MODELS, FREE_MODELS, PAID_MODELS, runJob } from "./openrouter";
import { ownAi, type OwnAi } from "./own-ai";
import type { AiJob, AiJobTypes, AiResult } from "./types";

export async function runOwn<J extends AiJob>(
  job: J,
  input: AiJobTypes[J]["input"],
  { key, paid }: OwnAi,
  fetchImpl: typeof fetch = (url, init) => fetch(url, init),
): Promise<AiResult<AiJobTypes[J]["output"]>> {
  const result = await runJob(job, input, {
    env: { apiKey: key ?? undefined, baseUrl: DEFAULT_BASE_URL, dataCollection: "deny" },
    fetch: fetchImpl,
    models: paid ? [PAID_MODELS, FREE_MODELS] : [FREE_MODELS, MORE_FREE_MODELS],
    log: () => {},
  });
  if (!result.ok && result.code === "not_configured") {
    // OpenRouter no longer accepts the key: it was deleted or has expired.
    if (ownAi.get().key === key) ownAi.disconnect();
    return { ok: false, code: "reconnect" };
  }
  return result;
}
