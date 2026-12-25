/**
 * The Telegram bot's connection. The token is read on the server, inside a request, and is
 * never logged: it is part of every address the bot calls.
 */
import { runtimeValue } from "../ai/env.server";
import { PROFILE, replyTo, type Update } from "./chat";

/** Fixed, so that nobody can point the bot at another site with a made-up host name. */
export const BOT_SITE = "https://clarity-open-tools.lovable.app";
const API = "https://api.telegram.org";
const TIMEOUT_MS = 8_000;

export interface BotDeps {
  token: string | undefined;
  /** Another address only for testing against a local stand-in. */
  api?: string | undefined;
  fetch: typeof fetch;
  random?: () => number;
}

export const botDeps = (): BotDeps => {
  const token = runtimeValue("TELEGRAM_BOT_TOKEN");
  const api = runtimeValue("TELEGRAM_API_URL");
  return {
    api: typeof api === "string" ? api : undefined,
    token: typeof token === "string" && token.trim() ? token.trim() : undefined,
    fetch: (url, init) => fetch(url, init),
  };
};

/** Telegram sends this back with every message, which shows that the message is Telegram's. */
export async function secretFor(token: string): Promise<string> {
  const bytes = new TextEncoder().encode(`telegram-webhook:${token}`);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i += 1) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}

interface Answer {
  ok: boolean;
  result?: unknown;
}

async function call(deps: BotDeps, method: string, body: object): Promise<Answer> {
  try {
    const response = await deps.fetch(`${deps.api ?? API}/bot${deps.token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const answer = (await response.json()) as Answer;
    if (!answer.ok) console.warn(`telegram ${method} refused: ${response.status}`);
    return answer;
  } catch {
    // The error itself can hold the address, and so the token.
    console.warn(`telegram ${method} failed`);
    return { ok: false };
  }
}

/** A message from Telegram. */
export async function receive(request: Request, deps: BotDeps): Promise<Response> {
  if (!deps.token) return new Response("Not set up", { status: 404 });
  const given = request.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (!same(given, await secretFor(deps.token))) return new Response("No", { status: 401 });
  let update: Update;
  try {
    update = (await request.json()) as Update;
  } catch {
    return new Response("Not JSON", { status: 400 });
  }
  for (const { method, body } of replyTo(update, BOT_SITE, deps.random))
    await call(deps, method, body);
  // Always fine: after an error Telegram would send the same message again and again.
  return new Response("ok");
}

/**
 * Connects the bot to this site. Opening the address again changes nothing, and it shows
 * only whether the bot is connected.
 */
export async function connect(deps: BotDeps): Promise<Response> {
  const tell = (state: string, bot: string | null = null) =>
    Response.json({ state, bot }, { headers: { "cache-control": "no-store" } });
  if (!deps.token) return tell("no_token");
  const me = await call(deps, "getMe", {});
  if (!me.ok) return tell("token_refused");
  const name = (me.result as { username?: string } | undefined)?.username ?? null;
  const secret = await secretFor(deps.token);
  // A new token for the same bot changes the address, so that the bot is connected afresh.
  const address = `${BOT_SITE}/api/telegram?v=${secret.slice(0, 8)}`;
  const info = await call(deps, "getWebhookInfo", {});
  if ((info.result as { url?: string } | undefined)?.url === address)
    return tell("connected", name);
  const done = [
    await call(deps, "setMyCommands", { commands: PROFILE.commands }),
    await call(deps, "setMyDescription", { description: PROFILE.description }),
    await call(deps, "setMyShortDescription", { short_description: PROFILE.short }),
    // Last, so that a half-finished try is done again next time.
    await call(deps, "setWebhook", {
      url: address,
      secret_token: secret,
      allowed_updates: ["message", "callback_query"],
    }),
  ];
  return tell(done.at(-1)?.ok ? "connected" : "failed", name);
}
