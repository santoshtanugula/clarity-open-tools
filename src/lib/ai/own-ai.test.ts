import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { siteAiClient } from "./client";
import {
  challengeFor,
  checkKey,
  finishSignIn,
  KEY_STORAGE,
  ownAi,
  PENDING_STORAGE,
  signInAddress,
} from "./own-ai";
import { FREE_MODELS, PAID_MODELS } from "./openrouter";
import { runOwn } from "./own-client";

const KEY = "sk-or-v1-made-up-key";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const answering = (...replies: (() => Response)[]) =>
  vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => {
    const reply = replies.length > 1 ? replies.shift()! : replies[0]!;
    return reply();
  });
const pending = () => JSON.parse(localStorage.getItem(PENDING_STORAGE) ?? "null");

beforeEach(() => ownAi.reset());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("signing in at OpenRouter", () => {
  it("matches the worked example in the PKCE standard (RFC 7636)", async () => {
    expect(await challengeFor("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe(
      "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
    );
  });

  it("sends the challenge, and never the verifier", async () => {
    const url = new URL(await signInAddress(true, "https://tools.example"));
    expect(url.origin + url.pathname).toBe("https://openrouter.ai/auth");
    expect(url.searchParams.get("callback_url")).toBe("https://tools.example/connect-ai");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    const { verifier } = pending();
    expect(url.searchParams.get("code_challenge")).toBe(await challengeFor(verifier));
    expect(url.toString()).not.toContain(verifier);
  });

  it("swaps the code for a key, keeps it on the device, and leaves nothing half done", async () => {
    await signInAddress(true);
    const { verifier, state } = pending();
    const fetchMock = answering(() => json({ key: KEY }));
    expect(await finishSignIn(`?code=abc&state=${state}`, fetchMock)).toEqual({ ok: true });
    expect(fetchMock.mock.calls[0]![0]).toBe("https://openrouter.ai/api/v1/auth/keys");
    expect(JSON.parse(String(fetchMock.mock.calls[0]![1]!.body))).toEqual({
      code: "abc",
      code_verifier: verifier,
      code_challenge_method: "S256",
    });
    expect(ownAi.get()).toEqual({ key: KEY, remember: true, paid: false });
    expect(localStorage.getItem(KEY_STORAGE)).toContain(KEY);
    expect(pending()).toBeNull();
  });

  it("keeps the key in memory only when the person said not to remember it", async () => {
    await signInAddress(false);
    await finishSignIn(
      "?code=abc",
      answering(() => json({ key: KEY })),
    );
    expect(ownAi.get().key).toBe(KEY);
    expect(JSON.stringify({ ...localStorage })).not.toContain(KEY);
  });

  it("refuses a code from another sign-in, an old one, or one nobody asked for", async () => {
    const fetchMock = answering(() => json({ key: KEY }));
    expect(await finishSignIn("?code=abc", fetchMock)).toEqual({ ok: false, problem: "expired" });
    await signInAddress(true);
    expect(await finishSignIn("?code=abc&state=other", fetchMock)).toMatchObject({ ok: false });
    await signInAddress(true);
    vi.useFakeTimers({ now: Date.now() + 2 * 60 * 60 * 1000 });
    expect(await finishSignIn("?code=abc", fetchMock)).toMatchObject({ problem: "expired" });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(ownAi.get().key).toBeNull();
  });

  it("says plainly what went wrong", async () => {
    const problem = async (search: string, fetchImpl: typeof fetch) => {
      await signInAddress(true);
      return finishSignIn(search, fetchImpl);
    };
    const offline = vi.fn(async () => Promise.reject(new TypeError("offline")));
    expect(await problem("?error=access_denied", offline)).toMatchObject({ problem: "denied" });
    expect(await problem("?code=a", offline)).toMatchObject({ problem: "offline" });
    expect(
      await problem(
        "?code=a",
        answering(() => json({}, 403)),
      ),
    ).toMatchObject({
      problem: "expired",
    });
    expect(
      await problem(
        "?code=a",
        answering(() => json({ key: 1 })),
      ),
    ).toMatchObject({
      problem: "refused",
    });
  });
});

describe("the connection", () => {
  it("is forgotten everywhere on disconnect", () => {
    ownAi.connect(KEY, true);
    ownAi.setPaid(true);
    expect(JSON.parse(localStorage.getItem(KEY_STORAGE)!)).toEqual({ key: KEY, paid: true });
    ownAi.disconnect();
    expect(ownAi.get().key).toBeNull();
    expect(localStorage.getItem(KEY_STORAGE)).toBeNull();
  });

  it("follows changes another tab made on this device while this one slept", () => {
    ownAi.connect(KEY, true);
    ownAi.setPaid(true);
    localStorage.setItem(KEY_STORAGE, JSON.stringify({ key: KEY, paid: false }));
    window.dispatchEvent(new Event("focus"));
    expect(ownAi.get()).toEqual({ key: KEY, remember: true, paid: false });
    localStorage.removeItem(KEY_STORAGE);
    window.dispatchEvent(new Event("storage"));
    expect(ownAi.get().key).toBeNull();
  });

  it("does not lose a key the person chose not to have remembered", () => {
    ownAi.connect(KEY, false);
    window.dispatchEvent(new Event("focus"));
    expect(ownAi.get().key).toBe(KEY);
  });

  it("reads how many free answers are left, and copes when OpenRouter does not say", async () => {
    const daily = { data: { free_model_daily_requests: { used: 3, remaining: 47, limit: 50 } } };
    expect(
      await checkKey(
        KEY,
        answering(() => json(daily)),
      ),
    ).toEqual({
      status: "works",
      free: { left: 47, limit: 50 },
    });
    expect(
      await checkKey(
        KEY,
        answering(() => json({ data: {} })),
      ),
    ).toEqual({
      status: "works",
      free: null,
    });
    expect(
      await checkKey(
        KEY,
        answering(() => json({}, 401)),
      ),
    ).toEqual({ status: "refused" });
    expect(
      await checkKey(
        "hello",
        answering(() => json({})),
      ),
    ).toEqual({ status: "refused" });
  });
});

describe("asking the AI with an own account", () => {
  const input = { line: "Led a team of 8." };
  const good = () =>
    json({
      choices: [{ message: { content: '{"versions": ["Led 8 people.", "Ran a team of 90."]}' } }],
    });

  it("goes from the browser to OpenRouter, privately, with free models and the number guard", async () => {
    const fetchMock = answering(good);
    vi.stubGlobal("fetch", fetchMock);
    ownAi.connect(KEY, false);
    expect(await siteAiClient.rewrite(input)).toEqual({
      ok: true,
      adjusted: true,
      data: { versions: ["Led 8 people.", "Ran a team of [number]."] },
    });
    expect(await siteAiClient.status()).toBe(true);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect((init!.headers as Record<string, string>)["Authorization"]).toBe(`Bearer ${KEY}`);
    const body = JSON.parse(String(init!.body));
    expect(body.models).toEqual([...FREE_MODELS]);
    expect(body.provider).toEqual({ data_collection: "deny" });
  });

  it("uses a paid model only when the person turned that on", async () => {
    const fetchMock = answering(good);
    await runOwn("cv_rewrite", input, { key: KEY, remember: true, paid: true }, fetchMock);
    expect(JSON.parse(String(fetchMock.mock.calls[0]![1]!.body)).models).toEqual([...PAID_MODELS]);
  });

  it("disconnects, and says so, when OpenRouter no longer accepts the key", async () => {
    ownAi.connect(KEY, true);
    const refused = answering(() => json({}, 401));
    expect(await runOwn("cv_rewrite", input, ownAi.get(), refused)).toEqual({
      ok: false,
      code: "reconnect",
    });
    expect(ownAi.get().key).toBeNull();
  });
});
