import type { ReactNode } from "react";

import { AiClientContext } from "./context";
import type { AiClient } from "@/lib/ai/client";

/**
 * Gives the tools below it an AI client. Without one, AI is off: the tools then show the
 * fixed-rule feedback only, as they always have. Tests pass a stand-in client here.
 */
export function AiProvider({ client, children }: { client: AiClient; children: ReactNode }) {
  return <AiClientContext.Provider value={client}>{children}</AiClientContext.Provider>;
}
