import { describe, expect, it, vi } from "vitest";

import { aiStatusFor } from "./ai.functions";
import { readAiEnv } from "./env.server";
import { createRateLimiter } from "./limits.server";
import {
  codeForStatus,
  DEFAULT_BASE_URL,
  FREE_MODELS,
  MORE_FREE_MODELS,
  runJob,
  type AiEnv,
  type JobDeps,
  type LogEntry,
} from "./openrouter";
import type { AiJob } from "./types";

const ENV: AiEnv = {
  apiKey: "sk-or-test-key",
  baseUrl: "https://fake.example/api/v1",
  dataCollection: "deny",
};

const FOLLOWUP_INPUT = {
  round: "manager",
  role: "Plant Head",
  question: "Tell me about a time you cut costs.",
  answer: "I led a team of 12 and we cut scrap at the Pune plant.",
};

const ok = (content: unknown, model = FREE_MODELS[0]) =>
  new Response(
    JSON.stringify({
      model,
      choices: [
        { message: { content: typeof content === "string" ? content : JSON.stringify(content) } },
      ],
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  );

const fail = (status: number, message = "upstream said no", extra: object = {}) =>
  new Response(JSON.stringify({ error: { code: status, message, ...extra } }), { status });

function deps(responses: (Response | Error)[], overrides: Partial<JobDeps> = {}) {
  const queue = [...responses];
  const fetchMock = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => {
    const next = queue.shift();
    if (!next) throw new Error("no more scripted responses");
    if (next instanceof Error) throw next;
    return next;
  });
  const logs: LogEntry[] = [];
  const all: JobDeps = {
    env: ENV,
    fetch: fetchMock as unknown as typeof fetch,
    wait: async () => {},
    log: (entry) => logs.push(entry),
    ...overrides,
  };
  return { deps: all, fetchMock, logs };
}

const run = <J extends AiJob>(job: J, input: unknown, d: JobDeps) => runJob(job, input, d);

describe("the request sent to OpenRouter", () => {
  it("uses the free models with fallback, the privacy setting, the site headers and the key", async () => {
    const { deps: d, fetchMock } = deps([ok({ followup: "What did the 12 of you change first?" })]);
    const result = await run("interview_followup", FOLLOWUP_INPUT, d);
    expect(result).toEqual({
      ok: true,
      data: { followup: "What did the 12 of you change first?" },
      adjusted: false,
    });

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://fake.example/api/v1/chat/completions");
    const headers = init!.headers as Record<string, string>;
    expect(headers["Authorization"]).toBe("Bearer sk-or-test-key");
    expect(headers["HTTP-Referer"]).toBe("https://clarity-open-tools.lovable.app");
    expect(headers["X-Title"]).toBe("Clarity Open Tools");
    const body = JSON.parse(String(init!.body));
    expect(body.models).toEqual([...FREE_MODELS]);
    for (const model of [...FREE_MODELS, ...MORE_FREE_MODELS]) expect(model).toMatch(/:free$/);
    expect(body.model).toBeUndefined();
    expect(body.provider).toEqual({ data_collection: "deny" });
    expect(body.response_format).toEqual({ type: "json_object" });
    // Room for a model that thinks before it answers, and a hint to keep the thinking short.
    expect(body.max_tokens).toBe(4_000);
    expect(body.reasoning).toEqual({ effort: "low", exclude: true });
    expect(body.messages[1].content).toContain("I led a team of 12");
  });

  it("sends data_collection allow only when the owner sets it", async () => {
    const { deps: d, fetchMock } = deps([ok({ followup: "What changed?" })], {
      env: { ...ENV, dataCollection: "allow" },
    });
    await run("interview_followup", FOLLOWUP_INPUT, d);
    expect(JSON.parse(String(fetchMock.mock.calls[0]![1]!.body)).provider).toEqual({
      data_collection: "allow",
    });
  });
});

describe("error codes", () => {
  const cases: [string, Response | Error, string][] = [
    ["401 (bad or missing key)", fail(401, "No auth credentials found"), "not_configured"],
    ["402 (no credit)", fail(402, "Insufficient credits"), "no_credit"],
    [
      "404 with no endpoint left after the privacy filter",
      fail(404, "No endpoints found matching your data policy (Free model publication)"),
      "no_private_model",
    ],
    ["404 for anything else", fail(404, "Model not found"), "failed"],
    [
      "429 for the day",
      fail(429, "Rate limit exceeded: free-models-per-day-high-balance."),
      "daily_limit",
    ],
    ["500", fail(500, "Internal error"), "failed"],
    ["a network failure", new TypeError("fetch failed"), "failed"],
  ];

  it.each(cases)("maps %s", async (_name, response, code) => {
    const { deps: d } = deps([response]);
    expect(await run("interview_followup", FOLLOWUP_INPUT, d)).toEqual({ ok: false, code });
  });

  it("maps a 200 answer that carries an error inside it", async () => {
    const inside = () =>
      new Response(JSON.stringify({ error: { code: 429, message: "slow down" } }), { status: 200 });
    const { deps: d } = deps([inside(), inside()]);
    expect(await run("interview_followup", FOLLOWUP_INPUT, d)).toEqual({ ok: false, code: "busy" });
  });

  it("gives up after the time limit and says the AI is busy", async () => {
    vi.useFakeTimers();
    try {
      const fetchMock = vi.fn(
        (_url: string | URL | Request, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () =>
              reject(new DOMException("aborted", "AbortError")),
            );
          }),
      );
      const { deps: d } = deps([], { fetch: fetchMock as unknown as typeof fetch });
      const pending = run("interview_followup", FOLLOWUP_INPUT, d);
      await vi.advanceTimersByTimeAsync(25_000);
      expect(await pending).toEqual({ ok: false, code: "busy" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("never passes a provider's message or the key to the caller", async () => {
    const { deps: d } = deps([fail(500, "secret provider detail sk-or-test-key")]);
    const result = await run("interview_followup", FOLLOWUP_INPUT, d);
    expect(JSON.stringify(result)).not.toContain("provider detail");
    expect(JSON.stringify(result)).not.toContain("sk-or");
  });

  it("does not loosen the privacy setting when no private model is free", async () => {
    const none = () => fail(404, "No endpoints found matching your data policy");
    const { deps: d, fetchMock } = deps([none(), none()]);
    expect(await run("interview_followup", FOLLOWUP_INPUT, d)).toEqual({
      ok: false,
      code: "no_private_model",
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    for (const [, init] of fetchMock.mock.calls) {
      expect(JSON.parse(String(init!.body)).provider).toEqual({ data_collection: "deny" });
    }
  });

  it("maps status codes on their own", () => {
    expect(codeForStatus(404, "no endpoints available")).toBe("no_private_model");
    expect(codeForStatus(408)).toBe("busy");
    expect(codeForStatus(400)).toBe("failed");
  });
});

describe("checking the model's answer", () => {
  it("asks once more when the answer is not JSON, and uses the second answer", async () => {
    const { deps: d, fetchMock } = deps([
      ok("Sure! Here is a question: what changed?"),
      ok({ followup: "What changed first?" }),
    ]);
    const result = await run("interview_followup", FOLLOWUP_INPUT, d);
    expect(result).toEqual({
      ok: true,
      data: { followup: "What changed first?" },
      adjusted: false,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("fails with bad_output after two answers in the wrong shape", async () => {
    const { deps: d, fetchMock } = deps([ok({ question: "What?" }), ok("not json at all")]);
    expect(await run("interview_followup", FOLLOWUP_INPUT, d)).toEqual({
      ok: false,
      code: "bad_output",
      why: "no_json",
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("treats a follow-up longer than 30 words as the wrong shape, and says where", async () => {
    const long = Array.from({ length: 31 }, () => "word").join(" ");
    const { deps: d, logs } = deps([ok({ followup: long }), ok({ followup: long })]);
    expect(await run("interview_followup", FOLLOWUP_INPUT, d)).toEqual({
      ok: false,
      code: "bad_output",
      why: "wrong_shape: followup: At most 30 words",
    });
    expect(logs[0]).toMatchObject({
      status: "bad_output",
      why: "wrong_shape: followup: At most 30 words",
    });
  });

  it("says the answer was cut off when the model ran out of room before answering", async () => {
    const cut = () =>
      new Response(
        JSON.stringify({
          model: FREE_MODELS[0],
          choices: [{ message: { content: "" }, finish_reason: "length" }],
        }),
        { status: 200 },
      );
    const { deps: d, fetchMock } = deps([cut(), cut()]);
    expect(await run("interview_followup", FOLLOWUP_INPUT, d)).toEqual({
      ok: false,
      code: "bad_output",
      why: "cut_off",
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("says the answer was cut off when the JSON stops part way", async () => {
    const half = () =>
      new Response(
        JSON.stringify({
          choices: [{ message: { content: '{"followup": "What' }, finish_reason: "length" }],
        }),
        { status: 200 },
      );
    const { deps: d } = deps([half(), half()]);
    expect(await run("interview_followup", FOLLOWUP_INPUT, d)).toMatchObject({ why: "cut_off" });
  });

  it("never puts the person's words in the reason", async () => {
    const { deps: d } = deps([ok({ followup: 42 }), ok({ followup: ["Pune plant"] })]);
    const result = await run("interview_followup", FOLLOWUP_INPUT, d);
    expect(JSON.stringify(result)).not.toContain("Pune");
    expect(result).toMatchObject({
      code: "bad_output",
      why: expect.stringMatching(/^wrong_shape: followup: /),
    });
  });

  it("reads JSON wrapped in a code fence", async () => {
    const { deps: d } = deps([ok('```json\n{"followup": "What changed?"}\n```')]);
    expect(await run("interview_followup", FOLLOWUP_INPUT, d)).toMatchObject({ ok: true });
  });

  it("uses the answer, not a note after it, and skips a model's thinking", async () => {
    const { deps: d, fetchMock } = deps([
      ok(
        '<think>The shape is {"followup": ...}</think>{"followup": "What changed?"}\nNote: {"x": 1}',
      ),
    ]);
    expect(await run("interview_followup", FOLLOWUP_INPUT, d)).toMatchObject({
      ok: true,
      data: { followup: "What changed?" },
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("asks once more when the reply has no content", async () => {
    const { deps: d } = deps([
      new Response(JSON.stringify({ choices: [{ message: { content: "" } }] }), { status: 200 }),
      ok({ followup: "What changed?" }),
    ]);
    expect(await run("interview_followup", FOLLOWUP_INPUT, d)).toMatchObject({ ok: true });
  });

  it("asks a second set of models when the first is busy", async () => {
    const { deps: d, fetchMock, logs } = deps([fail(429), ok({ followup: "What changed?" })]);
    expect(await run("interview_followup", FOLLOWUP_INPUT, d)).toMatchObject({ ok: true });
    expect(fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init!.body)).models)).toEqual([
      [...FREE_MODELS],
      [...MORE_FREE_MODELS],
    ]);
    expect(logs[0]).toMatchObject({ status: "ok", attempts: 2 });
  });

  it("says busy when both sets are busy", async () => {
    const { deps: d, fetchMock } = deps([fail(503), fail(429)]);
    expect(await run("interview_followup", FOLLOWUP_INPUT, d)).toEqual({ ok: false, code: "busy" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not ask again when the day's answers are used up, or there is no credit", async () => {
    for (const no of [fail(429, "Rate limit exceeded: free-models-per-day"), fail(402)]) {
      const { deps: d, fetchMock } = deps([no, ok({ followup: "What?" })]);
      await run("interview_followup", FOLLOWUP_INPUT, d);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    }
  });

  it("keeps only the first four gaps and three bullets", async () => {
    const gap = { requirement: "SAP", why: "The job uses it.", how_to_show: "Name it." };
    const { deps: d } = deps([
      ok({
        summary: "A good fit.",
        gaps: [gap, gap, gap, gap, gap],
        tailored_bullets: ["a", "b", "c", "d"],
      }),
    ]);
    const result = await run(
      "fit_explain",
      { cv: "Led sales.", job: "Needs SAP.", verdict: "Stretch", requirements: [] },
      d,
    );
    expect(result.ok && result.data.gaps).toHaveLength(4);
    expect(result.ok && result.data.tailored_bullets).toHaveLength(3);
  });
});

describe("the number guard on each job", () => {
  it("replaces a number the model made up in a stronger answer, and says so", async () => {
    const { deps: d } = deps([
      ok({
        star: { situation: true, task: true, action: true, result: false },
        strongest: 'You said "I led a team of 12".',
        improve: "Add one or two figures for the result.",
        stronger_answer: "I led a team of 12 at our Pune plant and cut scrap by 35% in six months.",
      }),
    ]);
    const result = await run("interview_review", FOLLOWUP_INPUT, d);
    expect(result).toMatchObject({
      ok: true,
      adjusted: true,
      data: {
        improve: "Add one or two figures for the result.",
        stronger_answer:
          "I led a team of 12 at our Pune plant and cut scrap by [number] in [number] months.",
      },
    });
  });

  it("checks both CV versions", async () => {
    const { deps: d } = deps([
      ok({ versions: ["Cut costs by ₹2 crore for [for whom].", "Saved ₹5 crore across 3 sites."] }),
    ]);
    const result = await run(
      "cv_rewrite",
      { line: "Responsible for cutting costs by ₹2 crore" },
      d,
    );
    expect(result).toEqual({
      ok: true,
      adjusted: true,
      data: {
        versions: [
          "Cut costs by ₹2 crore for [for whom].",
          "Saved [number] across [number] sites.",
        ],
      },
    });
  });

  it("lets tailored bullets use the CV's numbers but not the job's", async () => {
    const { deps: d } = deps([
      ok({
        summary: "The job asks for 10 years; your CV shows 6.",
        gaps: [],
        tailored_bullets: ["Led 6 years of plant work across 10 years of change."],
      }),
    ]);
    const result = await run(
      "fit_explain",
      {
        cv: "Plant manager for 6 years.",
        job: "Needs 10 years in manufacturing.",
        verdict: "Stretch",
        requirements: [{ text: "10 years in manufacturing", kind: "must", status: "missing" }],
      },
      d,
    );
    expect(result).toMatchObject({
      ok: true,
      adjusted: true,
      data: {
        summary: "The job asks for 10 years; your CV shows 6.",
        tailored_bullets: ["Led 6 years of plant work across [number] years of change."],
      },
    });
  });
});

describe("size caps", () => {
  const cases: [AiJob, object][] = [
    ["cv_rewrite", { line: "x".repeat(601) }],
    ["interview_followup", { ...FOLLOWUP_INPUT, answer: "x".repeat(4_001) }],
    ["fit_explain", { cv: "x".repeat(20_001), job: "Needs SAP", verdict: "", requirements: [] }],
    ["fit_explain", { cv: "Led sales", job: "x".repeat(12_001), verdict: "", requirements: [] }],
  ];

  it.each(cases)("refuses an over-long %s without calling the AI", async (job, input) => {
    const { deps: d, fetchMock } = deps([]);
    expect(await run(job, input, d)).toEqual({ ok: false, code: "too_long" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("accepts text right at the cap", async () => {
    const { deps: d } = deps([ok({ versions: ["Led it.", "Ran it."] })]);
    expect(await run("cv_rewrite", { line: "x".repeat(600) }, d)).toMatchObject({ ok: true });
  });

  it("refuses input of the wrong shape as failed", async () => {
    const { deps: d, fetchMock } = deps([]);
    expect(await run("cv_rewrite", { line: 42 }, d)).toEqual({ ok: false, code: "failed" });
    expect(await run("cv_rewrite", { line: "   " }, d)).toEqual({ ok: false, code: "failed" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("the per-visitor limit", () => {
  it("allows 30 calls an hour, then says busy, then allows again after the hour", () => {
    let time = 0;
    const limiter = createRateLimiter({ now: () => time });
    for (let i = 0; i < 30; i += 1) expect(limiter.take("a")).toBe(true);
    expect(limiter.take("a")).toBe(false);
    expect(limiter.take("b")).toBe(true);
    time += 60 * 60 * 1000;
    expect(limiter.take("a")).toBe(true);
  });

  it("forgets the oldest visitors when too many are tracked", () => {
    const limiter = createRateLimiter({ max: 1, maxTracked: 2 });
    expect(limiter.take("a")).toBe(true);
    expect(limiter.take("b")).toBe(true);
    expect(limiter.take("c")).toBe(true);
    // "a" was forgotten, so it may call again.
    expect(limiter.take("a")).toBe(true);
    expect(limiter.take("c")).toBe(false);
  });

  it("says so, without calling the AI, once a visitor is over the limit", async () => {
    const { deps: d, fetchMock } = deps([], { allow: () => false });
    expect(await run("interview_followup", FOLLOWUP_INPUT, d)).toEqual({
      ok: false,
      code: "visitor_limit",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("settings and status", () => {
  it("is not configured without a key, and never calls the AI", async () => {
    const { deps: d, fetchMock } = deps([], { env: { ...ENV, apiKey: undefined } });
    expect(await run("interview_followup", FOLLOWUP_INPUT, d)).toEqual({
      ok: false,
      code: "not_configured",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports AI as on only when a key is set", () => {
    expect(aiStatusFor(readAiEnv({}))).toEqual({ enabled: false });
    expect(aiStatusFor(readAiEnv({ OPENROUTER_API_KEY: "   " }))).toEqual({ enabled: false });
    expect(aiStatusFor(readAiEnv({ OPENROUTER_API_KEY: "sk-or-abc" }))).toEqual({ enabled: true });
  });

  it("reads the settings with safe defaults", () => {
    expect(readAiEnv({})).toEqual({
      apiKey: undefined,
      baseUrl: DEFAULT_BASE_URL,
      dataCollection: "deny",
    });
    expect(
      readAiEnv({
        OPENROUTER_API_KEY: " sk-or-abc ",
        OPENROUTER_BASE_URL: "http://127.0.0.1:9999/api/v1/",
        OPENROUTER_DATA_COLLECTION: "ALLOW",
      }),
    ).toEqual({
      apiKey: "sk-or-abc",
      baseUrl: "http://127.0.0.1:9999/api/v1",
      dataCollection: "allow",
    });
    expect(
      readAiEnv({ OPENROUTER_BASE_URL: "not a url", OPENROUTER_DATA_COLLECTION: "maybe" }),
    ).toEqual({
      apiKey: undefined,
      baseUrl: DEFAULT_BASE_URL,
      dataCollection: "deny",
    });
  });

  it("finds the key in process.env, or in the worker's bindings", () => {
    const saved = process.env["OPENROUTER_API_KEY"];
    const g = globalThis as { __env__?: Record<string, unknown> };
    try {
      delete process.env["OPENROUTER_API_KEY"];
      g.__env__ = { OPENROUTER_API_KEY: "from-worker" };
      expect(readAiEnv().apiKey).toBe("from-worker");
      process.env["OPENROUTER_API_KEY"] = "from-process";
      expect(readAiEnv().apiKey).toBe("from-process");
      delete process.env["OPENROUTER_API_KEY"];
      delete g.__env__;
      expect(readAiEnv().apiKey).toBeUndefined();
    } finally {
      if (saved === undefined) delete process.env["OPENROUTER_API_KEY"];
      else process.env["OPENROUTER_API_KEY"] = saved;
      delete g.__env__;
    }
  });
});

describe("logging", () => {
  it("logs the job, model, outcome and time, and none of the person's words", async () => {
    let time = 1_000;
    const { deps: d, logs } = deps([ok({ followup: "What did the team change first?" })], {
      now: () => (time += 250),
    });
    await run("interview_followup", FOLLOWUP_INPUT, d);
    expect(logs).toEqual([
      {
        job: "interview_followup",
        model: FREE_MODELS[0],
        status: "ok",
        ms: 250,
        attempts: 1,
        adjusted: false,
      },
    ]);
    const logged = JSON.stringify(logs);
    expect(logged).not.toContain("Pune");
    expect(logged).not.toContain("team change");
  });

  it("logs the upstream status on a failure", async () => {
    const { deps: d, logs } = deps([fail(429), fail(429)]);
    await run("interview_followup", FOLLOWUP_INPUT, d);
    expect(logs[0]).toMatchObject({ status: "busy", http: 429 });
  });

  it("writes to the console without any of the person's words by default", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    try {
      const { deps: d } = deps([ok({ followup: "What changed?" })]);
      delete (d as Partial<JobDeps>).log;
      await run("interview_followup", FOLLOWUP_INPUT, d);
      expect(info).toHaveBeenCalledTimes(1);
      expect(String(info.mock.calls[0]![0])).not.toContain("Pune");
    } finally {
      info.mockRestore();
    }
  });
});
