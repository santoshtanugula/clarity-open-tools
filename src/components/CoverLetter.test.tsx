import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CVCheckTool } from "./CVCheckTool";
import { openStep } from "./open-step";

const panel = () => {
  openStep("Apply");
  return within(document.getElementById("cover-letter")!);
};
const points = () =>
  panel()
    .getAllByLabelText<HTMLTextAreaElement>("Point")
    .map((p) => p.value);

describe("the cover letter in CV Check", () => {
  beforeEach(() => {
    render(<CVCheckTool />);
    fireEvent.click(screen.getByRole("button", { name: /try a made-up one/i }));
  });

  it("shows where a line comes from, and swaps it for another", () => {
    const before = points();
    fireEvent.focus(panel().getAllByLabelText("Point")[0]!);
    expect(panel().getByText(/Led a team of 24 across 6 warehouses/)).toBeInTheDocument();
    fireEvent.click(panel().getByRole("button", { name: /use another line/i }));
    expect(points()[0]).not.toBe(before[0]);
    expect(points()).toHaveLength(before.length);
    fireEvent.click(panel().getByRole("button", { name: /start again/i }));
    expect(points()).toEqual(before);
  });

  it("can add a line back after the last one is removed", () => {
    while (panel().queryAllByLabelText("Point").length) {
      fireEvent.focus(panel().getAllByLabelText("Point")[0]!);
      fireEvent.click(panel().getByRole("button", { name: "Remove" }));
    }
    fireEvent.click(panel().getByRole("button", { name: /add another line/i }));
    expect(points()).toHaveLength(1);
  });

  it("puts what the person types into the letter, and copies it", async () => {
    const writeText = vi.fn((_text: string) => Promise.resolve());
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    fireEvent.change(panel().getByLabelText("Company"), { target: { value: "Litware" } });
    fireEvent.change(panel().getByLabelText(/why this company/i), {
      target: { value: "I shop there every week" },
    });
    fireEvent.click(panel().getByRole("button", { name: "Copy" }));
    await waitFor(() => expect(panel().getByText("Copied")).toBeInTheDocument());
    const text = writeText.mock.calls[0]?.[0] ?? "";
    expect(text).toContain("role at Litware.");
    expect(text).toContain("I shop there every week.");
    expect(text).toMatch(/Kind regards,\nKavya Raman$/);
    vi.unstubAllGlobals();
  });

  it("starts a new letter for a new job", () => {
    fireEvent.change(panel().getByLabelText("Company"), { target: { value: "Litware" } });
    fireEvent.change(screen.getByLabelText(/paste a job description/i), {
      target: { value: "Requirements\n- Power BI" },
    });
    fireEvent.click(screen.getByRole("button", { name: /check my fit/i }));
    expect(panel().getByLabelText<HTMLInputElement>("Company").value).toBe("");
  });
});
