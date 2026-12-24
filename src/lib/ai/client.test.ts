import { describe, expect, it } from "vitest";

import { AI_MESSAGES, disabledAiClient, freeAgainAt, messageFor, serverAiClient } from "./client";
import { consentStore } from "./consent";
import { AI_ERROR_CODES } from "./types";

describe("plain messages for each error code", () => {
  it("has a message for every code", () => {
    for (const code of AI_ERROR_CODES) expect(messageFor(code)).toBeTruthy();
  });

  it("says the fixed rules still work when the AI is busy", () => {
    for (const code of ["busy", "daily_limit", "visitor_limit", "no_credit"] as const) {
      expect(AI_MESSAGES[code]).toContain("The fixed-rule feedback still works.");
    }
  });

  it("says when the free answers start again, and whose they are", () => {
    const own = { key: "sk-or-v1-made-up-key", remember: true, model: null };
    const paid = { ...own, model: { id: "acme/writer-2", name: "Writer 2" } };
    expect(messageFor("daily_limit")).toMatch(/everyone on this site.*start again at \d/);
    expect(messageFor("daily_limit", own)).toMatch(/^Your account’s free AI answers.*at \d/);
    expect(messageFor("no_credit", paid)).toMatch(/no credit for this AI/);
    expect(messageFor("busy", paid)).toMatch(/^Writer 2 is busy/);
    const sameMoment = new Date(Date.UTC(2026, 11, 25)).toLocaleTimeString("en-IN", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
    expect(freeAgainAt(new Date(Date.UTC(2026, 11, 24, 9)))).toBe(sameMoment);
  });

  it("says plainly when no private model is free", () => {
    expect(AI_MESSAGES.no_private_model).toBe(
      "No private AI model is free right now. Try again later.",
    );
  });

  it("falls back to the generic message for an unknown code", () => {
    expect(messageFor("something-new" as never)).toBe(AI_MESSAGES.failed);
  });
});

describe("the clients", () => {
  it("never throw: outside a server, every call becomes a plain failure", async () => {
    // In tests there is no server to answer, so the server functions throw.
    expect(await serverAiClient.rewrite({ line: "Led sales" })).toEqual({
      ok: false,
      code: "failed",
    });
    expect(await serverAiClient.status()).toBe(false);
  });

  it("with AI off, report not_configured and AI as off", async () => {
    expect(await disabledAiClient.status()).toBe(false);
    expect(
      await disabledAiClient.followup({ round: "", role: "", question: "Q", answer: "A" }),
    ).toEqual({
      ok: false,
      code: "not_configured",
    });
  });
});

describe("consent", () => {
  it("is kept in memory for the visit only, and starts unknown", () => {
    expect(consentStore.get()).toBe("unknown");
    let calls = 0;
    const stop = consentStore.subscribe(() => (calls += 1));
    consentStore.set("granted");
    consentStore.set("granted");
    expect(consentStore.get()).toBe("granted");
    expect(calls).toBe(1);
    consentStore.reset();
    expect(consentStore.get()).toBe("unknown");
    stop();
    expect(localStorage.length).toBe(0);
    expect(document.cookie).toBe("");
  });
});
