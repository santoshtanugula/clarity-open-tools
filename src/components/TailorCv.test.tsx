import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { sessionStore } from "@/lib/session";
import { CVCheckTool } from "./CVCheckTool";
import { openStep } from "./open-step";

const panel = () => {
  openStep("Fix");
  return within(document.getElementById("tailor")!);
};
const press = (name: RegExp) => fireEvent.click(panel().getByRole("button", { name }));
const draft = () => JSON.stringify(sessionStore.get().draft);
const count = () => Number(screen.getByTestId("tailor-count").textContent);

describe("tailoring in CV Check", () => {
  beforeEach(() => {
    render(<CVCheckTool />);
    fireEvent.click(screen.getByRole("button", { name: /try a made-up one/i }));
  });

  it("changes nothing until asked, then shows every change", () => {
    const before = draft();
    expect(panel().getByText(/changes ready, using only facts/)).toBeInTheDocument();
    expect(draft()).toBe(before);
    press(/tailor my cv/i);
    expect(draft()).toContain("People management");
    expect(panel().getByText("People management")).toBeInTheDocument();
    expect(panel().getByText("SAP")).toBeInTheDocument();
    expect(panel().getByText(/Not added, because your CV does not show it/)).toBeInTheDocument();
  });

  it("undoes one change, puts it back, and undoes them all", () => {
    const before = draft();
    press(/tailor my cv/i);
    const all = count();
    press(/^undo ?: skills/i);
    expect(count()).toBeLessThan(all);
    expect(draft()).not.toContain("People management");
    press(/^put back ?: skills/i);
    expect(count()).toBe(all);
    press(/undo all/i);
    expect(draft()).toBe(before);
  });

  it("can still undo everything after the tailored version is checked", () => {
    const before = draft();
    press(/tailor my cv/i);
    fireEvent.click(screen.getByRole("button", { name: /check this version/i }));
    expect(panel().getByRole("button", { name: /undo all/i })).toBeInTheDocument();
    press(/undo all/i);
    expect(draft()).toBe(before);
  });

  it("takes one job's changes out before the next, also from the checked version", () => {
    const before = draft();
    press(/tailor my cv/i);
    fireEvent.click(screen.getByRole("button", { name: /check this version/i }));
    fireEvent.change(screen.getByLabelText(/paste a job description/i), {
      target: { value: "Requirements\n- Kafka" },
    });
    fireEvent.click(screen.getByRole("button", { name: /check my fit/i }));
    expect(draft()).toBe(before);
    expect(sessionStore.get().review?.text).not.toContain("People management");
  });

  it("goes back to the person's own CV when they check another job", () => {
    const before = draft();
    press(/tailor my cv/i);
    fireEvent.change(screen.getByLabelText(/paste a job description/i), {
      target: { value: "Requirements\n- Kafka" },
    });
    fireEvent.click(screen.getByRole("button", { name: /check my fit/i }));
    expect(draft()).toBe(before);
    expect(panel().getByRole("button", { name: /tailor my cv/i })).toBeInTheDocument();
  });
});
