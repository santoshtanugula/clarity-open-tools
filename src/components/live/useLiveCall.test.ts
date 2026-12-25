import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import type { EarProblem, Ears } from "@/lib/live/ears";

import { useLiveCall } from "./useLiveCall";

let allow: (problem: EarProblem | null) => void = () => {};
const close = vi.fn();

vi.mock("@/lib/interview/speech", () => ({ canListen: () => true }));
vi.mock("@/lib/live/mouth", () => ({
  browserMouth: () => ({ unlock() {}, warm() {}, close() {} }),
}));
vi.mock("@/lib/live/ears", () => ({
  browserEars: () =>
    ({
      open: () => new Promise((resolve) => (allow = resolve)),
      close,
    }) as unknown as Ears,
}));

it("stays with typing when the microphone is allowed after the person chose to type", async () => {
  const { result } = renderHook(() => useLiveCall());
  await act(async () => {
    result.current.prepare(
      { round: "manager", role: "", manner: "friendly", format: "manager", questions: [] } as never,
      false,
    );
  });
  expect(result.current.mic.status).toBe("asking");
  act(() => result.current.typeInstead());
  await act(async () => allow(null));
  expect(result.current.mic.status).toBe("typing");
  expect(result.current.ears).toBeNull();
  expect(close).toHaveBeenCalled();
});
