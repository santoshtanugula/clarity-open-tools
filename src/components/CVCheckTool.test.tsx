import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CVCheckTool } from "./CVCheckTool";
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

    const lines = results().getAllByRole("article");
    expect(lines).toHaveLength(5);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Checked 5 lines from 2 roles. Your results are below.",
    );
  });

  it("lists the weakest lines first, each with its score, what it has and what it lacks", () => {
    render(<CVCheckTool />);
    pasteAndCheck(CV_TEXT);

    const lines = results().getAllByRole("article");
    const scores = lines.map((line) =>
      Number(within(line).getByTestId("line-score").textContent?.replace("/10", "")),
    );
    expect(scores).toEqual([2, 3, 5, 6, 9]);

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
    // (9 + 2 + 5 + 6 + 3) / 5 = 5, shown as 50 out of 100
    expect(results().getByTestId("overall-score")).toHaveTextContent("50");
    expect(results().getByText("AVERAGE LINE STRENGTH")).toBeInTheDocument();
    expect(
      results().getByText(/average of your 5 line scores, shown out of 100/i),
    ).toBeInTheDocument();
    expect(results().getByText(/5 lines checked · 1 scores 7 or more/)).toBeInTheDocument();
  });

  it("builds the Fix first list from the checks, things to fix first", () => {
    render(<CVCheckTool />);
    pasteAndCheck(CV_TEXT);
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

  it("shows 12 lines and a control to show the rest", () => {
    render(<CVCheckTool />);
    pasteAndCheck(manyLines(15));
    expect(results().getAllByRole("article")).toHaveLength(12);
    const more = results().getByRole("button", { name: "Show all 15 lines" });
    expect(more).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(more);
    expect(results().getAllByRole("article")).toHaveLength(15);
    expect(results().getByRole("button", { name: "Show fewer lines" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });

  it("has no show-all control for 12 lines or fewer", () => {
    render(<CVCheckTool />);
    pasteAndCheck(manyLines(12));
    expect(results().getAllByRole("article")).toHaveLength(12);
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
    expect(results().getAllByRole("article")).toHaveLength(5);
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
    await waitFor(() => expect(results().getAllByRole("article")).toHaveLength(5));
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
    await waitFor(() => expect(results().getAllByRole("article")).toHaveLength(4));
    finishFirst({ text: CV_TEXT, pages: 2, kind: "pdf" });
    await Promise.resolve();
    expect(results().getAllByRole("article")).toHaveLength(4);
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
    expect(results().getAllByRole("article")).toHaveLength(5);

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
