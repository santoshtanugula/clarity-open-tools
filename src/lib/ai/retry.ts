/** One quiet second try when the free AI is busy, so a short rush sorts itself out. */
import type { AiResult } from "./types";

/** The wait before the second try. An object, so tests can shorten it. */
export const RETRY = { waitMs: 6_000 };

/** `onWait` is told that the AI is busy and will be asked again. */
export async function retryWhenBusy<T>(
  call: () => Promise<AiResult<T>>,
  onWait?: () => void,
): Promise<AiResult<T>> {
  const first = await call();
  if (first.ok || first.code !== "busy") return first;
  onWait?.();
  await new Promise((resolve) => setTimeout(resolve, RETRY.waitMs));
  return call();
}
