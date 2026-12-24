import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CVCheckTool } from "./CVCheckTool";
import { openStep } from "./open-step";

const panel = () => {
  openStep("Apply");
  return within(document.getElementById("linkedin")!);
};
const headline = () => panel().getByLabelText<HTMLTextAreaElement>("Your headline").value;

describe("the LinkedIn profile in CV Check", () => {
  beforeEach(() => {
    render(<CVCheckTool />);
    fireEvent.click(screen.getByRole("button", { name: /try a made-up one/i }));
  });

  it("changes the headline, and goes back", () => {
    const first = headline();
    fireEvent.click(panel().getByRole("radio", { name: /Your best result/ }));
    expect(headline()).toContain("cut order delays from 11% to 4%");
    fireEvent.change(panel().getByLabelText("Your headline"), { target: { value: "My own" } });
    expect(panel().queryByRole("radio", { checked: true })).not.toBeInTheDocument();
    expect(panel().getByText("6 of 220 characters")).toBeInTheDocument();
    fireEvent.click(panel().getByRole("button", { name: /start again/i }));
    expect(headline()).toBe(first);
  });

  it("copies About with its paragraphs and what the person wants next", async () => {
    const writeText = vi.fn((_text: string) => Promise.resolve());
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    fireEvent.change(panel().getByLabelText("What do you want next?"), {
      target: { value: "I want to run a larger network" },
    });
    fireEvent.click(panel().getByRole("button", { name: "Copy About" }));
    await waitFor(() => expect(panel().getByText("Copied")).toBeInTheDocument());
    expect(writeText.mock.calls[0]?.[0]).toMatch(
      /\n• .+\n[\s\S]*\n\nI want to run a larger network\.$/,
    );
    vi.unstubAllGlobals();
  });
});
