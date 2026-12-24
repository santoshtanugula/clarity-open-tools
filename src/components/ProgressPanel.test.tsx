import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CVCheckTool } from "./CVCheckTool";
import { openStep } from "./open-step";
import { ProgressPanel } from "./ProgressPanel";
import { DEMO_CV } from "@/lib/cv/demo";
import { progressStore, STORAGE_KEY } from "@/lib/progress";

const OWN_CV = DEMO_CV.replace("kavya.raman@example.com", "someone@example.com");
const check = (text: string) => {
  fireEvent.change(document.querySelector("#cv-text")!, { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: /check my cv/i }));
};
const panel = () => within(screen.getByRole("region", { name: "Your progress" }));

describe("progress in CV Check", () => {
  it("draws a line once a better version is checked, and keeps it only when asked", () => {
    render(<CVCheckTool />);
    check(OWN_CV);
    openStep("Practise");
    expect(panel().getByText(/your line starts here/i)).toBeInTheDocument();
    check(
      OWN_CV.replace(
        "Responsible for weekly reporting to the leadership team.",
        "Cut weekly reporting from 6 hours to 2 for 5 leaders by automating it.",
      ),
    );
    openStep("Practise");
    expect(panel().getByRole("group", { name: "CV score over time" })).toBeInTheDocument();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    fireEvent.click(panel().getByRole("button", { name: /keep my scores/i }));
    const stored = window.localStorage.getItem(STORAGE_KEY) ?? "";
    expect(JSON.parse(stored)).toHaveLength(2);
    expect(stored).not.toMatch(/someone|Northwind/);

    fireEvent.click(panel().getByRole("button", { name: /delete my history/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("never counts the made-up CV", () => {
    render(<CVCheckTool />);
    fireEvent.click(screen.getByRole("button", { name: /try a made-up one/i }));
    fireEvent.click(screen.getByRole("button", { name: /check my cv/i }));
    expect(progressStore.get().entries).toEqual([]);
    openStep("Practise");
    expect(screen.queryByRole("region", { name: "Your progress" })).toBeNull();
  });
});

it("reads out each point of the interview line", () => {
  const add = (at: number, fillers: number) =>
    progressStore.add({ kind: "interview", at, answered: 5, words: 100, fillers, pace: 120 });
  render(<ProgressPanel kind="interview" />);
  act(() => {
    add(Date.UTC(2026, 0, 5), 6);
    add(Date.UTC(2026, 0, 9), 2);
  });
  expect(
    panel()
      .getAllByRole("img")
      .map((p) => p.getAttribute("aria-label")),
  ).toEqual(["5 Jan: 6", "9 Jan: 2"]);
  expect(panel().getByText("10")).toBeInTheDocument();
});
