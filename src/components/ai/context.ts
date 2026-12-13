import { createContext, useContext, useEffect, useState } from "react";

import { disabledAiClient, type AiClient } from "@/lib/ai/client";

/** The AI client for the tools. Without a provider, AI is off. */
export const AiClientContext = createContext<AiClient>(disabledAiClient);

export function useAiClient(): AiClient {
  return useContext(AiClientContext);
}

/**
 * True once the server says AI is switched on. False while the page is drawn on the
 * server and until the answer comes back, so AI controls never flash up and vanish.
 */
export function useAiEnabled(): boolean {
  const client = useAiClient();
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
  }, [client]);
  return enabled;
}
