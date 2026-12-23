import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { sessionStore } from "@/lib/session";
import { CVCheckTool } from "./CVCheckTool";

const panel = () => within(document.getElementById("which-job")!);
const rows = () =>
  [...document.querySelectorAll(".jobs-list > li strong")].map((e) => e.textContent);

describe("which job first, in CV Check", () => {
  beforeEach(() => {
    render(<CVCheckTool />);
    fireEvent.click(screen.getByRole("button", { name: /try a made-up one/i }));
  });

  it("ranks the jobs and names what opens most", () => {
    expect(rows()).toEqual(["Operations Manager", "Supply Chain Manager", "City Lead"]);
    expect(panel().getByText(/is the one thing that opens all 3 of your jobs/)).toBeInTheDocument();
  });

  it("opens another job for the whole page", () => {
    fireEvent.click(panel().getByRole("button", { name: /^open ?: operations manager/i }));
    expect(sessionStore.get().fit?.job).toMatch(/^Operations Manager/);
    expect(screen.getByLabelText<HTMLTextAreaElement>(/paste a job description/i).value).toMatch(
      /^Operations Manager/,
    );
    expect(rows()).toHaveLength(3);
  });

  it("uses the person's corrections, and keeps them when they come back", () => {
    fireEvent.click(panel().getByRole("button", { name: /^open ?: operations manager/i }));
    const sap = sessionStore.get().fit?.analysis.requirements.find((r) => /SAP/.test(r.text));
    const verdicts = () =>
      [...document.querySelectorAll(".jobs-list .jobs-chip")].map((e) => e.textContent);
    expect(verdicts()[0]).toBe("Apply after one fix");
    const line = screen
      .getAllByText(sap?.text ?? "")
      .map((e) => e.closest("li"))
      .find((li) => li && within(li).queryByRole("button", { name: /i have this/i }));
    fireEvent.click(within(line as HTMLElement).getByRole("button", { name: /i have this/i }));
    expect(verdicts()[0]).toBe("Apply now");
    fireEvent.click(panel().getByRole("button", { name: /^open ?: city lead/i }));
    expect(sessionStore.get().overrides).toEqual({});
    expect(verdicts()[0]).toBe("Apply now");
    fireEvent.click(panel().getByRole("button", { name: /^open ?: operations manager/i }));
    expect(sessionStore.get().overrides).toEqual({ [sap?.id ?? ""]: "have" });
  });

  it("adds a job, refuses it twice, and takes one off", () => {
    const paste = (value: string) => {
      fireEvent.change(panel().getByLabelText("Another job"), { target: { value } });
      fireEvent.click(panel().getByRole("button", { name: /add this job/i }));
    };
    paste("Fleet Manager\n\nRequirements\n- Power BI");
    expect(rows()[0]).toBe("Fleet Manager");
    paste("Fleet Manager\n\nRequirements\n- Power BI");
    expect(panel().getByText(/on the list already/)).toBeInTheDocument();
    fireEvent.click(panel().getByRole("button", { name: "Remove Fleet Manager" }));
    expect(rows()).toHaveLength(3);
  });

  it("adds a job checked in the usual place", () => {
    fireEvent.change(screen.getByLabelText(/paste a job description/i), {
      target: { value: "Fleet Manager\n\nRequirements\n- Power BI" },
    });
    fireEvent.click(screen.getByRole("button", { name: /check my fit/i }));
    expect(rows()).toContain("Fleet Manager");
  });
});
