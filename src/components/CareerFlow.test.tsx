/** The three steps together: CV, then job, then an interview about both. */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CVCheckTool } from "./CVCheckTool";
import { openStep } from "./open-step";
import { InterviewTool } from "./InterviewTool";
import { DEMO_CV } from "@/lib/cv/demo";
import { fakeInterviewAdapters } from "@/lib/interview/speech.fakes";
import { sessionStore } from "@/lib/session";

afterEach(cleanup);

const tryDemo = () => fireEvent.click(screen.getByRole("button", { name: /made-up one/ }));
const adapters = () => fakeInterviewAdapters({ canListen: false }).adapters;

describe("CV to job to interview", () => {
  it("offers to use a CV after an interview without one", () => {
    const add = vi.fn();
    render(<InterviewTool adapters={adapters()} onAddCv={add} />);
    fireEvent.change(screen.getByLabelText("Role title"), { target: { value: "Planner" } });
    fireEvent.click(screen.getByRole("radio", { name: "3" }));
    fireEvent.click(screen.getByRole("button", { name: /Start interview/ }));
    for (let i = 0; i < 3; i += 1) {
      fireEvent.change(screen.getByLabelText("Your answer"), { target: { value: "I plan." } });
      fireEvent.click(screen.getByRole("button", { name: /Next question|See my results/ }));
    }
    expect(screen.queryByText("An answer from your own CV")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add my CV" }));
    expect(add).toHaveBeenCalledOnce();
  });

  it("colours the job's keywords and explains the one that is chosen", () => {
    render(<CVCheckTool />);
    tryDemo();
    expect(screen.getByText("MADE-UP CV")).toBeInTheDocument();
    const panel = within(screen.getByTestId("job-keywords"));
    const missing = within(panel.getByRole("group", { name: "Not in your CV" }));
    fireEvent.click(missing.getByRole("button", { name: "SAP" }));
    expect(panel.getByText(/“SAP” is not in your CV/)).toBeInTheDocument();
    const same = within(panel.getByRole("group", { name: "In your CV" }));
    fireEvent.click(same.getByRole("button", { name: "Power BI" }));
    expect(panel.getByText(/uses the job’s own words/)).toBeInTheDocument();
  });

  it("carries the CV and job into the interview, then back", () => {
    const go = vi.fn();
    const first = render(<CVCheckTool onPractise={go} />);
    tryDemo();
    fireEvent.click(screen.getByRole("button", { name: "Next: fix your CV" }));
    fireEvent.click(screen.getByRole("button", { name: "Next: your letter and LinkedIn" }));
    fireEvent.click(screen.getByRole("button", { name: "Next: practise the interview" }));
    fireEvent.click(screen.getByRole("button", { name: /Start the mock interview/ }));
    expect(go).toHaveBeenCalledOnce();
    first.unmount();

    const second = render(<InterviewTool adapters={adapters()} />);
    expect(screen.getByLabelText("Role title")).toHaveValue("Supply Chain Manager");
    expect(screen.getByRole("switch", { name: /my CV and this job/ })).toBeChecked();
    fireEvent.click(screen.getByRole("radio", { name: "3" }));
    fireEvent.click(screen.getByRole("button", { name: /Start interview/ }));
    const answer = (text: string) => {
      fireEvent.change(screen.getByLabelText("Your answer"), { target: { value: text } });
      fireEvent.click(screen.getByRole("button", { name: /Next question|See my results/ }));
    };
    answer("I run warehouses.");
    const session = within(document.getElementById("interview-session") as HTMLElement);
    expect(session.getByText("From your CV")).toBeInTheDocument();
    expect(session.getByText(/cut order delays from 11% to 4%/)).toBeInTheDocument();
    answer("I changed how we planned the routes.");
    expect(session.getByText("From the job post")).toBeInTheDocument();
    answer("I have not used it.");
    expect(screen.getByText(/Your CV has the proof/)).toBeInTheDocument();
    // Each answer is followed by the one the CV gives, and all of it can be kept.
    const own = screen.getAllByText("An answer from your own CV");
    expect(own.length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText("For you to add:").length).toBeGreaterThan(0);
    expect(screen.getByRole("heading", { name: "Keep this practice" })).toBeInTheDocument();
    expect(screen.queryByText("See what you could have said")).not.toBeInTheDocument();
    expect(sessionStore.get().practised).toBe(true);
    second.unmount();

    render(<CVCheckTool onPractise={go} />);
    expect(screen.getByLabelText("or paste the text")).toHaveValue(DEMO_CV);
    // Back where they were, with everything still there.
    expect(screen.getByRole("button", { name: /Start the mock interview/ })).toBeInTheDocument();
    openStep("Check");
    expect(screen.getByTestId("fit-verdict")).toBeInTheDocument();
  });

  it("asks ordinary questions when the person switches their CV off", () => {
    const first = render(<CVCheckTool onPractise={() => {}} />);
    tryDemo();
    first.unmount();
    render(<InterviewTool adapters={adapters()} />);
    fireEvent.click(screen.getByRole("switch", { name: /my CV and this job/ }));
    fireEvent.click(screen.getByRole("button", { name: /Start interview/ }));
    for (let i = 0; i < 5; i += 1) {
      expect(screen.queryByText("From your CV")).not.toBeInTheDocument();
      expect(screen.queryByText("From the job post")).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: /Next question|See my results/ }));
    }
  });

  it("offers to add a CV when there is none", () => {
    const add = vi.fn();
    render(<InterviewTool adapters={adapters()} onAddCv={add} />);
    fireEvent.click(screen.getByRole("button", { name: /Add my CV and job/ }));
    expect(add).toHaveBeenCalledOnce();
  });

  it("keeps everything in memory: nothing stored, nothing sent", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    render(<CVCheckTool onPractise={() => {}} />);
    tryDemo();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
    setItem.mockRestore();
  });
});
