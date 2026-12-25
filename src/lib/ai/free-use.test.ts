import { describe, expect, it, vi } from "vitest";

import {
  createFreeUseReader,
  freeCountFrom,
  freeLevel,
  KEEP_MS,
  readFreeUse,
  type FreeUse,
} from "./free-use";

const env = {
  apiKey: "sk-or-v1-made-up-key",
  baseUrl: "https://ai.example/api/v1",
  dataCollection: "deny",
} as const;
const body = (daily: unknown) => ({ data: { label: "x", free_model_daily_requests: daily } });
const answers = (value: unknown, status = 200) =>
  vi.fn(async () => new Response(JSON.stringify(value), { status })) as unknown as typeof fetch;

describe("reading OpenRouter's count", () => {
  it("takes used from the limit and what remains", () => {
    expect(freeCountFrom(body({ used: 12, remaining: 38, limit: 50 }))).toEqual({
      used: 12,
      left: 38,
      limit: 50,
    });
  });

  it("never goes past the limit in either direction", () => {
    expect(freeCountFrom(body({ remaining: -3, limit: 50 }))).toMatchObject({ used: 50, left: 0 });
    expect(freeCountFrom(body({ remaining: 60, limit: 50 }))).toMatchObject({ used: 0, left: 50 });
  });

  it("says nothing when any part is missing or odd", () => {
    for (const odd of [
      null,
      undefined,
      {},
      { remaining: 5 },
      { limit: 50 },
      { remaining: "5", limit: 50 },
      { remaining: 0, limit: 0 },
      { remaining: Number.NaN, limit: 50 },
    ])
      expect(freeCountFrom(body(odd))).toBeNull();
    expect(freeCountFrom(null)).toBeNull();
    expect(freeCountFrom("busy")).toBeNull();
  });
});

describe("asking about the site's key", () => {
  it("asks no model, and returns the count without the key", async () => {
    const fetchImpl = answers(body({ used: 12, remaining: 38, limit: 50 }));
    const use = await readFreeUse(env, fetchImpl);
    expect(use).toEqual({ status: "known", used: 12, left: 38, limit: 50 });
    expect(fetchImpl).toHaveBeenCalledOnce();
    expect(vi.mocked(fetchImpl).mock.calls[0]?.[0]).toBe("https://ai.example/api/v1/key");
    expect(JSON.stringify(use)).not.toContain("sk-or");
  });

  it("is off without a key, and asks nobody", async () => {
    const fetchImpl = answers({});
    expect(await readFreeUse({ ...env, apiKey: undefined }, fetchImpl)).toEqual({ status: "off" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("is unknown, never a guess, when the count cannot be read", async () => {
    const unknown = { status: "unknown" };
    expect(await readFreeUse(env, answers(body({ remaining: 5, limit: 50 }), 500))).toEqual(
      unknown,
    );
    expect(await readFreeUse(env, answers(body(null)))).toEqual(unknown);
    const notJson = (async () => new Response("<html>")) as typeof fetch;
    expect(await readFreeUse(env, notJson)).toEqual(unknown);
    const never = ((_: string, init: RequestInit) =>
      new Promise((_resolve, reject) =>
        init.signal?.addEventListener("abort", () => reject(new Error("too slow"))),
      )) as unknown as typeof fetch;
    expect(await readFreeUse(env, never, 5)).toEqual(unknown);
  });
});

describe("keeping the count for a crowd", () => {
  it("asks again only when it is old or an AI call was made", async () => {
    let time = 0;
    let used = 0;
    const read = vi.fn(async (): Promise<FreeUse> => ({
      status: "known",
      used: ++used,
      left: 9,
      limit: 50,
    }));
    const reader = createFreeUseReader(read, () => time);
    await reader.get();
    time = KEEP_MS - 1;
    expect(await reader.get()).toMatchObject({ used: 1 });
    time = KEEP_MS;
    expect(await reader.get()).toMatchObject({ used: 2 });
    reader.forget();
    expect(await reader.get()).toMatchObject({ used: 3 });
  });
});

describe("how much is left", () => {
  const level = (left: number, limit: number) => freeLevel({ used: limit - left, left, limit });
  it("is low when one interview could finish it, or a fifth is left", () => {
    expect(level(38, 50)).toBe("plenty");
    expect(level(11, 50)).toBe("plenty");
    expect(level(10, 50)).toBe("low");
    expect(level(201, 1000)).toBe("plenty");
    expect(level(200, 1000)).toBe("low");
    expect(level(9, 20)).toBe("low");
    expect(level(0, 50)).toBe("gone");
  });
});
