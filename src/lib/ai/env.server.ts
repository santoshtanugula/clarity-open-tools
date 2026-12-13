/**
 * Reads the AI settings on the server. Never import this from browser code: the file name
 * ends in .server.ts, so the build refuses to put it in the browser bundle.
 *
 * Where the values come from:
 *   - On the Cloudflare worker, secrets and variables are bindings. With the nodejs_compat
 *     flag (which this build sets) Cloudflare also copies them into `process.env`, and the
 *     nitro worker entry stores the same bindings in `globalThis.__env__` on every request.
 *     Both are checked, so the key is found whichever way the worker was set up.
 *   - In local development, TanStack Start copies `.env`, `.env.local` and the other Vite
 *     env files into `process.env` when the dev server starts.
 *
 * Always read inside a request, never at module load: on a worker the bindings are not
 * there yet when modules load.
 */

export const DEFAULT_BASE_URL = "https://openrouter.ai/api/v1";

export interface AiServerEnv {
  /** The OpenRouter key, or undefined when none is set. Never sent to the browser. */
  apiKey: string | undefined;
  /** Where chat requests go. Only changed for local testing against a fake server. */
  baseUrl: string;
  /** "deny" (the default) asks OpenRouter to use only providers that do not store or train on data. */
  dataCollection: "deny" | "allow";
}

type EnvSource = Record<string, unknown>;

function runtimeValue(name: string): unknown {
  const fromProcess = typeof process !== "undefined" ? process.env?.[name] : undefined;
  if (typeof fromProcess === "string" && fromProcess.trim()) return fromProcess;
  const workerEnv = (globalThis as { __env__?: EnvSource }).__env__;
  return workerEnv?.[name];
}

function cleanBaseUrl(value: string | undefined): string {
  if (!value) return DEFAULT_BASE_URL;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return DEFAULT_BASE_URL;
    return url.toString().replace(/\/+$/, "");
  } catch {
    return DEFAULT_BASE_URL;
  }
}

/** `source` is for tests; on the server the values are read from the runtime. */
export function readAiEnv(source?: EnvSource): AiServerEnv {
  const get = (name: string) => {
    const value = source ? source[name] : runtimeValue(name);
    return typeof value === "string" && value.trim() ? value.trim() : undefined;
  };
  return {
    apiKey: get("OPENROUTER_API_KEY"),
    baseUrl: cleanBaseUrl(get("OPENROUTER_BASE_URL")),
    // Anything but an explicit "allow" keeps the strict setting.
    dataCollection: get("OPENROUTER_DATA_COLLECTION")?.toLowerCase() === "allow" ? "allow" : "deny",
  };
}
