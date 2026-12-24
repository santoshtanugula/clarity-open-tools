import { createContext, useContext, useEffect, useState } from "react";

import { disabledAiClient, type AiClient } from "@/lib/ai/client";
import { useOwnAi } from "@/lib/ai/own-ai";

/** The AI client for the tools. Without a provider, AI is off. */
export const AiClientContext = createContext<AiClient>(disabledAiClient);

export function useAiClient(): AiClient {
  return useContext(AiClientContext);
}

/**
 * True once the server says AI is switched on. False while the page is drawn on the
 * server and until the answer comes back, so AI controls never flash up and vanish. Asked
 * again when the person connects or disconnects their own AI account.
 */
export function useAiEnabled(): boolean {
  const client = useAiClient();
  const { key } = useOwnAi();
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    let live = true;
    client
      .status()
      .then((on) => {
        if (live) setEnabled(on);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [client, key]);
  return enabled;
}
