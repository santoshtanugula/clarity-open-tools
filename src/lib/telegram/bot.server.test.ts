import { afterEach, describe, expect, it, vi } from "vitest";

import { BOT_SITE, connect, receive, secretFor } from "./bot.server";

const TOKEN = "123:made-up-token";
afterEach(() => vi.restoreAllMocks());

function telegram(answers: Record<string, unknown> = {}) {
  const calls: { method: string; body: Record<string, unknown> }[] = [];
  const fake = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const method = String(url).split("/").at(-1) ?? "";
    calls.push({ method, body: JSON.parse(String(init?.body)) });
    return Response.json(answers[method] ?? { ok: true, result: true });
  });
  return { calls, fetch: fake as typeof fetch };
}
const post = (
  secret: string,
  body = '{"message":{"chat":{"id":7,"type":"private"},"text":"hi"}}',
) =>
  new Request(`${BOT_SITE}/api/telegram`, {
    method: "POST",
    headers: { "x-telegram-bot-api-secret-token": secret },
    body,
  });

describe("messages from Telegram", () => {
  it("answers Telegram, and nobody else", async () => {
    const { calls, fetch } = telegram();
    const deps = { token: TOKEN, fetch };
    expect((await receive(post("guess"), deps)).status).toBe(401);
    expect(calls).toHaveLength(0);
    expect((await receive(post(await secretFor(TOKEN)), deps)).status).toBe(200);
    expect(calls).toMatchObject([{ method: "sendMessage", body: { chat_id: 7 } }]);
  });
  it("does nothing without a token", async () => {
    expect((await receive(post(""), { token: undefined, fetch })).status).toBe(404);
  });
  it("never logs the token, and does not ask Telegram to send the message again", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const broken = (async (url: string) => {
      throw new Error(`could not reach ${url}`);
    }) as unknown as typeof fetch;
    const response = await receive(post(await secretFor(TOKEN)), { token: TOKEN, fetch: broken });
    expect(response.status).toBe(200);
    expect(warn).toHaveBeenCalled();
    expect(JSON.stringify(warn.mock.calls)).not.toContain(TOKEN);
  });
});

describe("connecting the bot", () => {
  const me = { ok: true, result: { username: "MadeUpBot" } };
  it("tells Telegram where the bot lives, once", async () => {
    const first = telegram({ getMe: me, getWebhookInfo: { ok: true, result: { url: "" } } });
    const reply = await connect({ token: TOKEN, fetch: first.fetch });
    expect(await reply.json()).toEqual({ state: "connected", bot: "MadeUpBot" });
    const hook = first.calls.at(-1);
    expect(hook).toMatchObject({
      method: "setWebhook",
      body: { secret_token: await secretFor(TOKEN) },
    });
    const url = hook?.body["url"];
    expect(url).toContain(`${BOT_SITE}/api/telegram`);
    const again = telegram({ getMe: me, getWebhookInfo: { ok: true, result: { url } } });
    await connect({ token: TOKEN, fetch: again.fetch });
    expect(again.calls.map((c) => c.method)).toEqual(["getMe", "getWebhookInfo"]);
  });
  it("says what is wrong, without the token", async () => {
    const { fetch } = telegram({ getMe: { ok: false } });
    expect(await (await connect({ token: TOKEN, fetch })).json()).toMatchObject({
      state: "token_refused",
    });
    expect(await (await connect({ token: undefined, fetch })).json()).toMatchObject({
      state: "no_token",
    });
  });
});
