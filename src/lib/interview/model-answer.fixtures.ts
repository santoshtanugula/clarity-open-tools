/**
 * Made-up CV lines, each with what its owner would say about it out loud. Written by hand
 * before the rules saw them. Every person, company and number is invented.
 */
export interface SpokenLine {
  line: string;
  /** Still in the job. */
  now?: boolean;
  before?: string;
  did?: string;
  change?: string;
}

export const SPOKEN: SpokenLine[] = [
  {
    line: "Reduced medication errors from 9 to 2 in a year by double checking charts",
    before: "Medication errors were at 9.",
    did: "I worked on it by double checking charts.",
    change: "I reduced medication errors from 9 to 2 in a year.",
  },
  {
    line: "Trained 11 new nurses on ventilator care",
    did: "I trained 11 new nurses on ventilator care.",
  },
  {
    line: "Handling team of 22 agents",
    now: true,
    did: "I am handling team of 22 agents.",
  },
  {
    line: "Moved the build from Jenkins to GitHub Actions, cutting release time by 60%",
    did: "I moved the build from Jenkins to GitHub Actions.",
    change: "That cut release time by 60%.",
  },
  {
    line: "We saved Rs. 12 lakh in one year by catching duplicate invoices",
    change: "We saved Rs. 12 lakh in one year by catching duplicate invoices.",
  },
];

/** Written after the rules, to see how they do on lines nobody tuned them for. */
export const UNSEEN: SpokenLine[] = [
  {
    line: "Cut customer wait time from 14 minutes to 6 by adding a second counter",
    before: "Customer wait time was 14 minutes.",
    did: "I worked on it by adding a second counter.",
    change: "I cut customer wait time from 14 minutes to 6.",
  },
  {
    line: "Wrote the safety manual used at 4 plants",
    did: "I wrote the safety manual used at 4 plants.",
  },
  {
    line: "Negotiated new rates with 6 transporters, saving ₹18 lakh a year",
    did: "I negotiated new rates with 6 transporters.",
    change: "That saved ₹18 lakh a year.",
  },
  {
    line: "Teach yoga to 3 batches every morning",
    now: true,
    did: "I teach yoga to 3 batches every morning.",
  },
  {
    line: "Increased newsletter readers from 2,000 to 9,500",
    before: "Newsletter readers were at 2,000.",
    change: "I increased newsletter readers from 2,000 to 9,500.",
  },
];
