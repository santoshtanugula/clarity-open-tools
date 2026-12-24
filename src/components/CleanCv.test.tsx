import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CVCheckTool } from "./CVCheckTool";
import { openStep } from "./open-step";
import { sessionStore } from "@/lib/session";

const clean = () => {
  openStep("Fix");
  return within(screen.getByRole("region", { name: "Your clean CV" }));
};
const score = () => Number(screen.getByTestId("clean-score").textContent);
const bullets = () => clean().getAllByRole("textbox", { name: "Bullet" });

beforeEach(() => {
  render(<CVCheckTool />);
  fireEvent.click(screen.getByRole("button", { name: /try a made-up one/i }));
});

describe("the clean CV", () => {
  it("starts at the same score as the check, and rises as a line gets better", () => {
    const before = Number(screen.getByTestId("overall-score").textContent);
    expect(score()).toBe(before);
    const weak = bullets().find((b) => /Responsible for weekly/.test(b.textContent ?? ""))!;
    fireEvent.change(weak, {
      target: { value: "Cut weekly reporting from 6 hours to 2 for 5 leaders by automating it." },
    });
    expect(score()).toBeGreaterThan(before);
    expect(screen.getByTestId("overall-score")).toHaveTextContent(String(before));
  });

  it("checks the edited version, and puts everything back on undo", () => {
    const first = bullets()[0]!;
    const text = first.textContent;
    fireEvent.change(first, { target: { value: "Led a team of 30 across 8 warehouses." } });
    fireEvent.click(clean().getByRole("button", { name: /undo all edits/i }));
    expect(bullets()[0]).toHaveValue(text);

    fireEvent.change(bullets()[0]!, { target: { value: "Led a team of 30 across 8 warehouses." } });
    fireEvent.click(clean().getByRole("button", { name: /check this version/i }));
    expect(sessionStore.get().cvText).toContain("Led a team of 30 across 8 warehouses.");
    expect(clean().queryByRole("button", { name: /undo/i })).toBeNull();
  });

  it("adds a line with Enter, and takes an empty one out with Backspace", async () => {
    const count = bullets().length;
    fireEvent.keyDown(bullets()[0]!, { key: "Enter" });
    expect(bullets()).toHaveLength(count + 1);
    await waitFor(() => expect(bullets()[1]).toHaveFocus());
    fireEvent.keyDown(bullets()[1]!, { key: "Backspace" });
    expect(bullets()).toHaveLength(count);
  });

  it("warns about [parts] that are not filled in", () => {
    fireEvent.change(bullets()[0]!, { target: { value: "Led [number] people." } });
    expect(clean().getByText(/1 part in \[brackets\] still needs/)).toBeInTheDocument();
  });

  it("keeps the edits when the person leaves the page and comes back", () => {
    fireEvent.change(bullets()[0]!, { target: { value: "Led 30 people." } });
    expect(JSON.stringify(sessionStore.get().draft)).toContain("Led 30 people.");
  });

  it("downloads a Word file named after the person", async () => {
    const make = vi.fn((_: Blob) => "blob:x");
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: make, revokeObjectURL: vi.fn() }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    fireEvent.click(clean().getByRole("button", { name: /^word/i }));
    expect(await clean().findByText("Kavya-Raman-CV.docx is in your downloads.")).toBeVisible();
    expect(make.mock.calls[0]?.[0].size).toBeGreaterThan(1000);
    click.mockRestore();
    vi.unstubAllGlobals();
  });
});

it("shows the robot view for pasted text, and suggests uploading the file", () => {
  openStep("Fix");
  const robot = within(screen.getByRole("region", { name: /hiring software can read this cv/i }));
  expect(robot.getByText(/upload the file instead of pasting/i)).toBeInTheDocument();
  expect(robot.getByText("kavya.raman@example.com")).toBeInTheDocument();
});
