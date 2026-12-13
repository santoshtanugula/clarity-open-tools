import { useCallback, useRef, useState } from "react";

import { messageFor } from "@/lib/ai/client";
import { consentStore, useAiConsent } from "@/lib/ai/consent";
import type { AiResult } from "@/lib/ai/types";

export type AiRequestState<T> =
  | { status: "idle" }
  | { status: "consent" }
  | { status: "loading" }
  | { status: "done"; data: T; adjusted: boolean }
  | { status: "error"; message: string };

/**
 * One AI request behind a button, with the consent question in front of it the first time.
 *
 * `run(call)` asks for consent if the person has not answered yet, then makes the call.
 * "No thanks" leaves things as they were; the next press asks again.
 */
export function useAiRequest<T>() {
  const consent = useAiConsent();
  const [state, setState] = useState<AiRequestState<T>>({ status: "idle" });
  const pending = useRef<(() => Promise<AiResult<T>>) | null>(null);
  const latest = useRef(0);

  const load = useCallback(async (call: () => Promise<AiResult<T>>) => {
    const mine = ++latest.current;
    setState({ status: "loading" });
    const result = await call();
    if (mine !== latest.current) return;
    setState(
      result.ok
        ? { status: "done", data: result.data, adjusted: result.adjusted }
        : { status: "error", message: messageFor(result.code) },
    );
  }, []);

  const run = useCallback(
    (call: () => Promise<AiResult<T>>) => {
      if (consentStore.get() === "granted") {
        void load(call);
        return;
      }
      pending.current = call;
      setState({ status: "consent" });
    },
    [load],
  );

  const accept = useCallback(() => {
    consentStore.set("granted");
    const call = pending.current;
    pending.current = null;
    if (call) void load(call);
    else setState({ status: "idle" });
  }, [load]);

  const decline = useCallback(() => {
    consentStore.set("declined");
    pending.current = null;
    setState({ status: "idle" });
  }, []);

  return { state, consent, run, accept, decline };
}
