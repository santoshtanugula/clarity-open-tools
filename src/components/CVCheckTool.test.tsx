import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CVCheckTool } from "./CVCheckTool";
import { openStep } from "./open-step";
import { CvReadError, readCvFile } from "@/lib/cv/read-file";

// Reading a real PDF or Word file needs a real browser, so that one function is
// replaced here. Everything else (parsing, scoring, checks) runs for real.
vi.mock("@/lib/cv/read-file", async (original) => ({
  ...(await original<typeof import("@/lib/cv/read-file")>()),
  readCvFile: vi.fn(),
}));
const readFile = vi.mocked(readCvFile);

// Every name, firm and number here is made up.
const CV_TEXT = `Meera Iyer
Pune | meera.iyer@example.com | +91 98765 43210

EXPERIENCE
Senior Manager, Northwind Retail    Apr 2019 – Present
• Led a team of 8 area managers across 40 stores, cutting stock-outs from 12% to 5%.
• Responsible for weekly reporting and stakeholder updates.
• Negotiated new transport contracts for the west region.
Operations Manager, Contoso Foods    Jun 2014 – Mar 2019
• Trained 25 new supervisors on safety and quality checks.
• Handled customer complaints and escalations.`;

const manyLines = (count: number) =>
  `EXPERIENCE\nSenior Manager, Northwind Retail    Apr 2019 – Present\n${Array.from(
    { length: count },
    (_, i) =>
      `• Opened ${i + 2} stores in zone ${String.fromCharCode(65 + i)} with the regional team`,
  ).join("\n")}`;

const cvBox = () => screen.getByLabelText("or paste the text") as HTMLTextAreaElement;
const fileInput = () => screen.getByLabelText("Upload your CV: PDF or Word") as HTMLInputElement;
const checkButton = () => screen.getByRole("button", { name: /check my cv/i });
const results = () => within(screen.getByRole("region", { name: /your cv, a little clearer/i }));
/** The lines of the person's own CV, in the step where they fix them. */
const ownLines = () => {
  openStep("Fix");
  return results().getAllByRole("article");
};
const pdf = (name = "meera-iyer-cv.pdf") =>
  new File(["%PDF-1.7 made up"], name, { type: "application/pdf" });

function pasteAndCheck(text: string) {
  fireEvent.change(cvBox(), { target: { value: text } });
  fireEvent.click(checkButton());
}

beforeEach(() => {
  readFile.mockReset();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("before a check", () => {
  it("shows the example, clearly labelled, and the privacy note", () => {
    render(<CVCheckTool />);
    expect(screen.getByText("EXAMPLE RESULTS")).toBeInTheDocument();
    expect(screen.getByText(/example results from a made-up cv/i)).toBeInTheDocument();
    expect(
      screen.getByText("Read in your browser. Nothing is uploaded or stored."),
    ).toBeInTheDocument();
    expect(results().getAllByRole("article")).toHaveLength(3);
    expect(
      results().getAllByText("Responsible for weekly reporting and stakeholder updates.").length,
    ).toBeGreaterThan(0);
  });

  it("no longer says that nothing is processed", () => {
    render(<CVCheckTool />);
    expect(screen.queryByText(/layout preview/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/not read or assessed/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/file contents are not read/i)).not.toBeInTheDocument();
  });

  it("asks for a CV when the check is pressed with nothing to check", () => {
    render(<CVCheckTool />);
    fireEvent.click(checkButton());
    expect(screen.getByRole("alert")).toHaveTextContent("Upload your CV or paste the text first.");
    expect(screen.getByText("EXAMPLE RESULTS")).toBeInTheDocument();
  });
});

describe("checking pasted text", () => {
  it("replaces the example with the person's own results", () => {
    render(<CVCheckTool />);
    pasteAndCheck(CV_TEXT);

    expect(screen.queryByText("EXAMPLE RESULTS")).not.toBeInTheDocument();
    expect(screen.queryByText("SAMPLE ONLY")).not.toBeInTheDocument();
    expect(screen.queryByText(/made-up cv/i)).not.toBeInTheDocument();
    expect(
      screen.queryByText("Managed cross-functional projects for enterprise clients."),
    ).not.toBeInTheDocument();

    const lines = ownLines();
    expect(lines).toHaveLength(5);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Checked 5 lines from 2 roles. Your results are below.",
    );
  });

  it("lists the weakest lines first, each with its score, what it has and what it lacks", () => {
    render(<CVCheckTool />);
    pasteAndCheck(CV_TEXT);

    const lines = ownLines();
    const scores = lines.map((line) =>
      Number(within(line).getByTestId("line-score").textContent?.replace("/10", "")),
    );
    expect(scores).toEqual([1, 2, 4, 6, 9]);

    const weakest = within(lines[0] as HTMLElement);
    expect(
      weakest.getByText("Responsible for weekly reporting and stakeholder updates."),
    ).toBeInTheDocument();
    expect(weakest.getByText(/Start with what you did, not "responsible for"/)).toBeInTheDocument();

    const strongest = within(lines[4] as HTMLElement);
    expect(
      strongest.getByText(/Starts with what you did · Has a number · Shows before and after/),
    ).toBeInTheDocument();
    expect(strongest.getByText(/Say who it was for/)).toBeInTheDocument();
  });

  it("shows the average line strength with how it is worked out", () => {
    render(<CVCheckTool />);
    pasteAndCheck(CV_TEXT);
    // (9 + 1 + 4 + 6 + 2) / 5 = 4.4, shown as 44 out of 100
    expect(results().getByTestId("overall-score")).toHaveTextContent("44");
    expect(results().getByText("AVERAGE LINE STRENGTH")).toBeInTheDocument();
    expect(
      results().getByText(/average of your 5 line scores, shown out of 100/i),
    ).toBeInTheDocument();
    expect(results().getByText(/5 lines checked · 1 scores 7 or more/)).toBeInTheDocument();
  });

  it("builds the Fix first list from the checks, things to fix first", () => {
    render(<CVCheckTool />);
    pasteAndCheck(CV_TEXT);
    openStep("Fix");
    const list = within(results().getByRole("region", { name: "Fix first" }));
    const boxes = list.getAllByRole("checkbox");
    expect(boxes.length).toBeGreaterThanOrEqual(3);
    expect(
      list.getByText('2 lines start with a duty ("Responsible for", "Worked on").'),
    ).toBeInTheDocument();
    expect(
      list.getByText("We could not find your LinkedIn link at the top of your CV."),
    ).toBeInTheDocument();
    expect(list.getByText("Add a 2 to 3 line summary at the top.")).toBeInTheDocument();
    expect(list.getByText("3 of 5 lines have no number.")).toBeInTheDocument();
    expect(
      list.getAllByText("Handled customer complaints and escalations.").length,
    ).toBeGreaterThan(0);
    const text = list.getByRole("list").textContent ?? "";
    expect(text.indexOf("start with a duty")).toBeLessThan(text.indexOf("summary at the top"));
    fireEvent.click(boxes[0] as HTMLElement);
    expect(boxes[0]).toBeChecked();
  });

  it("gives no number when fewer than 3 lines are found, and says what was found", () => {
    render(<CVCheckTool />);
    pasteAndCheck(
      "EXPERIENCE\nSales Lead, Northwind Retail    2019 - 2022\n• Grew sales by 12% in two years",
    );
    expect(results().queryByTestId("overall-score")).not.toBeInTheDocument();
    expect(results().getByText(/We found 1 achievement line under 1 role/)).toBeInTheDocument();
    expect(
      results().getByText(/paste the text with each achievement on its own line/),
    ).toBeInTheDocument();
  });

  it("says plainly when it had to read roles without an experience heading", () => {
    render(<CVCheckTool />);
    pasteAndCheck(
      "• Led a team of 8 area managers\n• Opened 4 stores in Pune\n• Hired 6 sales officers",
    );
    expect(results().getByText(/could not find a work experience heading/i)).toBeInTheDocument();
  });

  it("shows the 5 weakest lines and a control to show the rest", () => {
    render(<CVCheckTool />);
    pasteAndCheck(manyLines(15));
    expect(ownLines()).toHaveLength(5);
    const more = results().getByRole("button", { name: "Show all 15 lines" });
    expect(more).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(more);
    expect(ownLines()).toHaveLength(15);
    expect(results().getByRole("button", { name: "Show fewer lines" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });

  it("has no show-all control when only a line or two would be folded", () => {
    render(<CVCheckTool />);
    pasteAndCheck(manyLines(7));
    expect(ownLines()).toHaveLength(7);
    expect(results().queryByRole("button", { name: /show all/i })).not.toBeInTheDocument();
  });

  it("clears an earlier error once a check works", () => {
    render(<CVCheckTool />);
    fireEvent.click(checkButton());
    expect(screen.getByRole("alert")).toBeInTheDocument();
    pasteAndCheck(CV_TEXT);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("uploading a file", () => {
  it("reads the file, shows a reading state, then the results", async () => {
    let finish: (value: { text: string; pages: number | null; kind: "pdf" }) => void = () => {};
    readFile.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    render(<CVCheckTool />);

    fireEvent.change(fileInput(), { target: { files: [pdf()] } });
    expect(screen.getByRole("status")).toHaveTextContent("Reading meera-iyer-cv.pdf…");
    expect(checkButton()).toBeDisabled();
    expect(screen.getByText("EXAMPLE RESULTS")).toBeInTheDocument();

    finish({ text: CV_TEXT, pages: 2, kind: "pdf" });
    await waitFor(() => expect(screen.queryByText("EXAMPLE RESULTS")).not.toBeInTheDocument());

    expect(readFile).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Read 2 pages from meera-iyer-cv.pdf. Checked 5 lines from 2 roles. Your results are below.",
    );
    expect(cvBox().value).toBe(CV_TEXT);
    expect(ownLines()).toHaveLength(5);
    expect(checkButton()).not.toBeDisabled();
  });

  it("uses the page count from the file for the two-page check", async () => {
    readFile.mockResolvedValue({ text: CV_TEXT, pages: 3, kind: "pdf" });
    render(<CVCheckTool />);
    fireEvent.change(fileInput(), { target: { files: [pdf()] } });
    expect(
      await results().findByText("Your CV runs to 3 pages. Keep it to 2."),
    ).toBeInTheDocument();
  });

  it("reads a file dropped onto the upload area", async () => {
    readFile.mockResolvedValue({ text: CV_TEXT, pages: null, kind: "docx" });
    render(<CVCheckTool />);
    const file = new File(["PK made up"], "meera-iyer-cv.docx");
    fireEvent.drop(screen.getByTestId("cv-drop-area"), { dataTransfer: { files: [file] } });
    await waitFor(() => expect(readFile).toHaveBeenCalledWith(file));
    await waitFor(() => expect(ownLines()).toHaveLength(5));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Read meera-iyer-cv.docx. Checked 5 lines from 2 roles.",
    );
  });

  it("shows the reader's message when the file cannot be used, and keeps the example", async () => {
    readFile.mockRejectedValue(new CvReadError("old-word"));
    render(<CVCheckTool />);
    fireEvent.change(fileInput(), { target: { files: [new File(["x"], "old-cv.doc")] } });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This is an old Word format. Save it as .docx or PDF, or paste the text.",
    );
    expect(screen.getByText("EXAMPLE RESULTS")).toBeInTheDocument();
    expect(checkButton()).not.toBeDisabled();
  });

  it("shows a plain message, not a technical one, for an unexpected failure", async () => {
    readFile.mockRejectedValue(new TypeError("Cannot read properties of undefined (reading 'x')"));
    render(<CVCheckTool />);
    fireEvent.change(fileInput(), { target: { files: [pdf()] } });
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("We could not read this file. Paste the text instead.");
    expect(alert).not.toHaveTextContent(/undefined/);
  });

  it("ignores a slow first file when a second one is chosen", async () => {
    let finishFirst: (value: {
      text: string;
      pages: number | null;
      kind: "pdf";
    }) => void = () => {};
    readFile.mockReturnValueOnce(new Promise((resolve) => (finishFirst = resolve)));
    readFile.mockResolvedValueOnce({ text: manyLines(4), pages: 1, kind: "pdf" });
    render(<CVCheckTool />);
    fireEvent.change(fileInput(), { target: { files: [pdf("first.pdf")] } });
    fireEvent.change(fileInput(), { target: { files: [pdf("second.pdf")] } });
    await waitFor(() => expect(ownLines()).toHaveLength(4));
    finishFirst({ text: CV_TEXT, pages: 2, kind: "pdf" });
    await Promise.resolve();
    expect(ownLines()).toHaveLength(4);
    expect(screen.getByRole("status")).toHaveTextContent("second.pdf");
  });
});

describe("privacy", () => {
  it("sends nothing anywhere and stores nothing while checking a CV", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const xhrOpen = vi.spyOn(XMLHttpRequest.prototype, "open");
    const xhrSend = vi.spyOn(XMLHttpRequest.prototype, "send");
    const beacon = vi.fn();
    Object.defineProperty(navigator, "sendBeacon", { value: beacon, configurable: true });
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const cookieBefore = document.cookie;

    render(<CVCheckTool />);
    pasteAndCheck(CV_TEXT);
    expect(ownLines()).toHaveLength(5);

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(xhrOpen).not.toHaveBeenCalled();
    expect(xhrSend).not.toHaveBeenCalled();
    expect(beacon).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    expect(document.cookie).toBe(cookieBefore);
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
    vi.unstubAllGlobals();
  });
});

// A made-up job. The CV above shows three of its four must-haves.
const JOB_TEXT = `Operations Head, Fabrikam Stores

Requirements
- 5+ years of experience in retail
- Experience leading a team
- Customer complaints and escalations
- Experience with Salesforce dashboards

Nice to have
- Supervisor training`;

const jobBox = () =>
  screen.getByLabelText("Paste a job description to check your fit") as HTMLTextAreaElement;
const fitButton = () => screen.getByRole("button", { name: /check my fit/i });
const fitCard = () => within(screen.getByRole("region", { name: /job fit/i }));
const verdict = () => fitCard().getByTestId("fit-verdict").textContent;

function checkFit(job = JOB_TEXT, cv = CV_TEXT) {
  fireEvent.change(cvBox(), { target: { value: cv } });
  fireEvent.change(jobBox(), { target: { value: job } });
  fireEvent.click(fitButton());
}

describe("job fit", () => {
  it("asks for the CV first when there is none", () => {
    render(<CVCheckTool />);
    fireEvent.change(jobBox(), { target: { value: JOB_TEXT } });
    fireEvent.click(fitButton());
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Check your CV first: upload it or paste the text in step 1.",
    );
    expect(screen.getByText("EXAMPLE RESULTS")).toBeInTheDocument();
  });

  it("stops asking for the CV once a CV has been checked", () => {
    render(<CVCheckTool />);
    fireEvent.click(fitButton());
    expect(screen.getByRole("alert")).toHaveTextContent("Check your CV first");
    fireEvent.change(cvBox(), { target: { value: CV_TEXT } });
    fireEvent.click(screen.getByRole("button", { name: "Check my CV" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("asks for the job description when the box is empty", () => {
    render(<CVCheckTool />);
    fireEvent.change(cvBox(), { target: { value: CV_TEXT } });
    fireEvent.click(fitButton());
    expect(screen.getByRole("alert")).toHaveTextContent("Paste a job description first.");
  });

  it("shows the example fit card, labelled as a sample and without toggles, before any check", () => {
    render(<CVCheckTool />);
    const sample = within(screen.getByRole("region", { name: /sample job fit/i }));
    expect(sample.getByText(/SAMPLE JOB FIT/)).toBeInTheDocument();
    expect(sample.getByTestId("fit-verdict")).toHaveTextContent("Apply after one fix");
    expect(sample.queryByRole("button", { name: "I have this" })).not.toBeInTheDocument();
  });

  it("checks the CV too if that has not been done, then shows the verdict and counts", () => {
    render(<CVCheckTool />);
    checkFit();
    expect(screen.queryByText("EXAMPLE RESULTS")).not.toBeInTheDocument();
    expect(ownLines()).toHaveLength(5);
    openStep("Check");
    // 3 of 4 must-haves and 1 of 1 nice-to-have: 52.5 + 30 = 82.5, shown as 83.
    expect(verdict()).toBe("Apply after one fix");
    expect(fitCard().getByText(/Must-haves met: 3 of 4/)).toBeInTheDocument();
    expect(fitCard().getByText(/Nice-to-haves met: 1 of 1/)).toBeInTheDocument();
    expect(fitCard().getByTestId("fit-score")).toHaveTextContent("83");
    expect(
      fitCard().getByText(/One thing to close first: “Experience with Salesforce dashboards”/),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Checked your CV against 5 lines from the job description.",
    );
  });

  it("says plainly that it is a word-level check", () => {
    render(<CVCheckTool />);
    checkFit();
    expect(
      fitCard().getByText(
        "This is a word-level check: it looks for the job's words in your CV. Mark anything it missed.",
      ),
    ).toBeInTheDocument();
  });

  it("shows, for each requirement, the words it found and did not find", () => {
    render(<CVCheckTool />);
    checkFit();
    const missing = within(
      fitCard().getByText("Experience with Salesforce dashboards").closest("li") as HTMLElement,
    );
    expect(missing.getByText(/Not found: Salesforce, dashboards/)).toBeInTheDocument();
    const met = within(
      fitCard().getByText("Customer complaints and escalations").closest("li") as HTMLElement,
    );
    expect(met.getByText(/Found: customer complaints, escalations/)).toBeInTheDocument();
    const years = within(
      fitCard().getByText("5+ years of experience in retail").closest("li") as HTMLElement,
    );
    expect(
      years.getByText(/Asks for 5 years\. Your role dates add up to about 1\d years/),
    ).toBeInTheDocument();
  });

  it("puts what is missing first, with two toggles, and the verdict follows them at once", () => {
    render(<CVCheckTool />);
    checkFit();
    const musts = within(fitCard().getByRole("list", { name: "Must-haves to look at" }));
    expect(musts.getAllByRole("button", { name: "I have this" })).toHaveLength(1);
    // What the CV shows already can only be set aside.
    const inCv = within(fitCard().getByRole("list", { name: "Must-haves in your CV" }));
    expect(inCv.queryByRole("button", { name: "I have this" })).not.toBeInTheDocument();
    expect(inCv.getAllByRole("button", { name: "Doesn't apply" })).toHaveLength(3);

    const missing = within(
      musts.getByText("Experience with Salesforce dashboards").closest("li") as HTMLElement,
    );
    const have = missing.getByRole("button", { name: "I have this" });
    expect(have).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(have);
    expect(have).toHaveAttribute("aria-pressed", "true");
    expect(verdict()).toBe("Apply now");
    expect(fitCard().getByText(/Must-haves met: 4 of 4/)).toBeInTheDocument();
    expect(fitCard().getByTestId("fit-score")).toHaveTextContent("100");

    // Pressing it again takes the correction back.
    fireEvent.click(have);
    expect(have).toHaveAttribute("aria-pressed", "false");
    expect(verdict()).toBe("Apply after one fix");

    // "Doesn't apply" takes the line out of the count.
    fireEvent.click(missing.getByRole("button", { name: "Doesn't apply" }));
    expect(verdict()).toBe("Apply now");
    expect(fitCard().getByText(/Must-haves met: 3 of 3/)).toBeInTheDocument();
  });

  it("can turn a met must-have off again with 'Doesn't apply' and worsen nothing else", () => {
    render(<CVCheckTool />);
    checkFit();
    const musts = within(fitCard().getByRole("list", { name: "Must-haves in your CV" }));
    const met = within(musts.getByText("Experience leading a team").closest("li") as HTMLElement);
    fireEvent.click(met.getByRole("button", { name: "Doesn't apply" }));
    // 2 of 3 must-haves and 1 of 1 nice-to-have: 46.7 + 30 = 76.7, shown as 77.
    expect(fitCard().getByText(/Must-haves met: 2 of 3/)).toBeInTheDocument();
    expect(fitCard().getByTestId("fit-score")).toHaveTextContent("77");
    expect(verdict()).toBe("Apply after one fix");
  });

  it("moves from 'Not this one' upwards as the person marks what the check missed", () => {
    const hardJob = `Requirements
- Aerospace welding certification
- Fluent Japanese
- Offshore drilling permits
- Retail store operations`;
    render(<CVCheckTool />);
    checkFit(hardJob, `${CV_TEXT}\n• Ran store operations for the retail arm.`);
    expect(verdict()).toBe("Not this one");
    const musts = within(fitCard().getByRole("list", { name: "Must-haves to look at" }));
    const haves = musts.getAllByRole("button", { name: "I have this" });
    fireEvent.click(haves[0] as HTMLElement);
    expect(verdict()).toBe("Stretch");
    fireEvent.click(haves[1] as HTMLElement);
    expect(verdict()).toBe("Apply after one fix");
    fireEvent.click(haves[2] as HTMLElement);
    expect(verdict()).toBe("Apply now");
  });

  it("says so when the job description has no clear requirements section", () => {
    render(<CVCheckTool />);
    checkFit(
      "We need someone great.\nYou must have run retail stores.\nA minimum of 5 years in retail.",
    );
    expect(fitCard().getByText(/had no clear requirements section/)).toBeInTheDocument();
    expect(fitCard().getByText(/Must-haves met: 2 of 2/)).toBeInTheDocument();
  });

  it("says so when it cannot find any requirement lines", () => {
    render(<CVCheckTool />);
    checkFit("Hello there.\nThanks for reading.");
    expect(fitCard().queryByTestId("fit-verdict")).not.toBeInTheDocument();
    expect(fitCard().getByText(/could not find any requirement lines/i)).toBeInTheDocument();
  });

  it("says it could not check the years when the role dates cannot be read", () => {
    render(<CVCheckTool />);
    const undated = CV_TEXT.replace("    Apr 2019 – Present", "").replace(
      "    Jun 2014 – Mar 2019",
      "",
    );
    checkFit(JOB_TEXT, undated);
    const years = within(
      fitCard().getByText("5+ years of experience in retail").closest("li") as HTMLElement,
    );
    expect(
      years.getByText(/We could not read your role dates, so we could not check this/),
    ).toBeInTheDocument();
    expect(years.getByText("Could not check")).toBeInTheDocument();
    expect(fitCard().getByText(/Must-haves met: 2 of 4/)).toBeInTheDocument();
  });

  it("checks the fit again when the CV is checked again", () => {
    render(<CVCheckTool />);
    checkFit();
    expect(fitCard().getByText(/Must-haves met: 3 of 4/)).toBeInTheDocument();
    pasteAndCheck(`${CV_TEXT}\n• Built Salesforce dashboards for 40 stores.`);
    expect(fitCard().getByText(/Must-haves met: 4 of 4/)).toBeInTheDocument();
    expect(verdict()).toBe("Apply now");
  });

  it("sends nothing anywhere and stores nothing while checking the fit", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const xhrOpen = vi.spyOn(XMLHttpRequest.prototype, "open");
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    render(<CVCheckTool />);
    checkFit();
    expect(verdict()).toBe("Apply after one fix");
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(xhrOpen).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
