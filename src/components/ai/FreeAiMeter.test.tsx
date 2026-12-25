import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AiProvider } from "./AiProvider";
import { ConnectAi } from "./ConnectAi";
import { disabledAiClient, freeAgainAt } from "@/lib/ai/client";
import type { FreeUse } from "@/lib/ai/free-use";
import { EVERY_MS, resetFreeUse, sharedAiUsed } from "@/lib/ai/free-use-store";
import { ownAi } from "@/lib/ai/own-ai";

const known = (used: number, limit = 50): FreeUse => ({
  status: "known",
  used,
  left: limit - used,
  limit,
});

async function show(freeUse: () => Promise<FreeUse>) {
  const client = { ...disabledAiClient, freeUse };
  const view = render(
    <AiProvider client={client}>
      <ConnectAi />
    </AiProvider>,
  );
  await act(async () => {});
  return view;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  resetFreeUse();
  ownAi.reset();
});

describe("today's shared free AI", () => {
  it("shows the real count, with the way to an own account under it", async () => {
    await show(async () => known(12));
    expect(screen.getByText("12 of 50 free AI tries used today")).toBeTruthy();
    expect(screen.getByText(/Use yours 😜/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /use my own ai/i })).toBeTruthy();
  });

  it("asks more strongly when it is low, and says when more come when it is gone", async () => {
    await show(async () => known(44));
    expect(screen.getByText("Only 6 left for everyone here. Use yours 😜")).toBeTruthy();
    cleanup();
    resetFreeUse();
    await show(async () => known(50));
    expect(screen.getByText(/^All gone!/).textContent).toContain(freeAgainAt());
  });

  it("gives no number when the count cannot be read", async () => {
    const { container } = await show(async () => {
      throw new Error("offline");
    });
    expect(screen.getByText(/can’t see today’s count/)).toBeTruthy();
    expect(container.querySelector(".free-ai")?.textContent).not.toMatch(/\d/);
  });

  it("shows nothing when the site has no AI", async () => {
    const { container } = await show(async () => ({ status: "off" }));
    expect(container.querySelector(".free-ai")).toBeNull();
  });

  it("goes away once the person uses their own account, and stops asking", async () => {
    const freeUse = vi.fn(async () => known(12));
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}")),
    );
    const { container } = await show(freeUse);
    await act(async () => ownAi.connect("sk-or-v1-made-up-key", false));
    expect(container.querySelector(".free-ai")).toBeNull();
    await act(async () => vi.advanceTimersByTimeAsync(EVERY_MS * 3));
    expect(freeUse).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
  });

  it("moves after an AI call and once a minute", async () => {
    let used = 12;
    await show(async () => known(used));
    used = 13;
    sharedAiUsed();
    await act(async () => vi.advanceTimersByTimeAsync(2_000));
    expect(screen.getByText(/^13 of 50/)).toBeTruthy();
    used = 20;
    await act(async () => vi.advanceTimersByTimeAsync(EVERY_MS));
    expect(screen.getByText(/^20 of 50/)).toBeTruthy();
  });

  it("asks once for the page, however many places show it", async () => {
    const freeUse = vi.fn(async () => known(12));
    const client = { ...disabledAiClient, freeUse };
    render(
      <AiProvider client={client}>
        <ConnectAi />
        <ConnectAi />
      </AiProvider>,
    );
    await act(async () => {});
    expect(screen.getAllByText(/^12 of 50/)).toHaveLength(2);
    expect(freeUse).toHaveBeenCalledOnce();
  });
});
