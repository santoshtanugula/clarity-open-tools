import { describe, expect, it } from "vitest";

import { compareJobs, MAX_JOBS, withJob } from "./compare-jobs";
import { DEMO_CV, DEMO_JOB, DEMO_OTHER_JOBS } from "./demo";
import { analyseFit, fitOutcome } from "./fit";
import { parseCv } from "./parse";

const NOW = new Date(2026, 11, 1);
const FAR_OFF = `Head of Supply Chain
Adatum Pharma, Mumbai

Requirements
- 15+ years of experience in supply chain
- Demand forecasting
- SAP
- MBA`;
const JOBS = [FAR_OFF, DEMO_JOB, ...DEMO_OTHER_JOBS];
const job = (title: string, ...lines: string[]) =>
  `${title}\n\nRequirements\n${lines.map((l) => `- ${l}`).join("\n")}`;
const cv = (...lines: string[]) =>
  `Asha Rao\n\nExperience\nAccountant, Contoso    Jan 2016 – Present\n${lines.map((l) => `• ${l}`).join("\n")}`;

describe("several jobs for one CV", () => {
  const { jobs, openers } = compareJobs(JOBS, DEMO_CV, {}, NOW);

  it("puts the best match first, whatever order they were pasted in", () => {
    const order = [
      "Operations Manager",
      "Supply Chain Manager",
      "City Lead",
      "Head of Supply Chain",
    ];
    expect(jobs.map((j) => j.title)).toEqual(order);
    expect(compareJobs([...JOBS].reverse(), DEMO_CV, {}, NOW).jobs.map((j) => j.title)).toEqual(
      order,
    );
  });

  it("gives each job the verdict it gets by itself", () => {
    for (const { text, outcome } of jobs)
      expect(outcome).toEqual(fitOutcome(analyseFit(text, parseCv(DEMO_CV), DEMO_CV, NOW), {}));
  });

  it("says when the years are short", () => {
    expect(jobs.map((j) => j.years)).toEqual([null, null, null, { needed: 15, have: 9 }]);
  });

  it("finds the one thing that opens most jobs", () => {
    expect(openers[0]?.name).toBe("SAP");
    expect(openers[0]?.opens.map((o) => [o.job.title, o.from, o.to])).toEqual([
      ["Supply Chain Manager", "Stretch", "Apply after one fix"],
      ["Operations Manager", "Apply after one fix", "Apply now"],
      // Here it is only good to have, and still enough.
      ["City Lead", "Stretch", "Apply after one fix"],
    ]);
  });

  it("only promises what the full check gives once the CV has it", () => {
    for (const { name, opens } of openers)
      for (const { job: each, to } of opens) {
        const better = `${DEMO_CV}, ${name}`;
        expect(fitOutcome(analyseFit(each.text, parseCv(better), better, NOW), {}).verdict).toBe(
          to,
        );
      }
  });
});

describe("what opens a job", () => {
  it("counts two names of one tool together", () => {
    const { openers } = compareJobs(
      [job("DevOps Engineer", "K8s"), job("Platform Engineer", "Kubernetes")],
      cv("Built 12 reports in Excel."),
      {},
      NOW,
    );
    expect(openers).toHaveLength(1);
    expect(openers[0]?.opens).toHaveLength(2);
  });

  it("tries a tool on the jobs that ask only for its kind", () => {
    const { openers } = compareJobs(
      [job("Cloud Engineer", "AWS"), job("Platform Engineer", "Cloud platforms")],
      cv("Built 12 reports in Excel."),
      {},
      NOW,
    );
    expect(openers[0]?.name).toBe("AWS");
    expect(openers[0]?.opens).toHaveLength(2);
  });

  it("goes by what the person has corrected", () => {
    const post = job("Data Lead", "Kafka", "Excel");
    const line = cv("Built 12 reports in Excel.");
    const id = analyseFit(post, parseCv(line), line, NOW).requirements.find((r) =>
      r.text.includes("Kafka"),
    )?.id as string;
    for (const said of ["have", "na"] as const) {
      const { jobs, openers } = compareJobs([post], line, { [post]: { [id]: said } }, NOW);
      expect(jobs[0]?.outcome.verdict).toBe("Apply now");
      expect(jobs[0]?.gaps).toEqual([]);
      expect(openers).toEqual([]);
    }
  });

  it("points at a tool of the same kind the person knows", () => {
    const { openers } = compareJobs(
      [job("Accountant", "Zoho Books"), job("Senior Accountant", "Zoho Books", "GST")],
      cv("Closed books in Tally Prime.", "Filed GST for 4 states."),
      {},
      NOW,
    );
    expect(openers[0]).toMatchObject({ name: "Zoho Books", near: "Tally Prime" });
  });

  it("knows “Reconciled 6 bank accounts” is bank reconciliation", () => {
    const { jobs } = compareJobs(
      [job("Accountant", "Bank reconciliation")],
      cv("Reconciled 6 bank accounts every week."),
      {},
      NOW,
    );
    expect(jobs[0]?.gaps).toEqual([]);
  });

  it("does not call a degree the one thing to add", () => {
    const { openers } = compareJobs(
      [job("Finance Manager", "MBA", "Excel"), job("Finance Lead", "MBA")],
      cv("Built 12 reports in Excel."),
      {},
      NOW,
    );
    expect(openers).toEqual([]);
  });

  it("has nothing to say without jobs, or for a post that asks nothing", () => {
    expect(compareJobs([], DEMO_CV, {}, NOW)).toEqual({ jobs: [], openers: [] });
    expect(
      compareJobs(["Hello there"], DEMO_CV, {}, NOW).jobs[0]?.outcome.verdict ?? null,
    ).toBeNull();
  });
});

describe("the list of jobs", () => {
  it("holds a job once, and no more than it can show", () => {
    const one = withJob([], "Data Analyst\nSQL");
    expect(withJob(one, " Data Analyst \n\n SQL")).toBe(one);
    expect(withJob(one, "  ")).toBe(one);
    const many = Array.from({ length: 12 }, (_, i) => `Job ${i}`).reduce(withJob, [] as string[]);
    expect(many).toHaveLength(MAX_JOBS);
    expect(many.at(-1)).toBe("Job 11");
  });
});
