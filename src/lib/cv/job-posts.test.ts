import { describe, expect, it } from "vitest";
import { extractRequirements } from "./fit";
import { JOB_POSTS, UNSEEN_POSTS } from "./job-posts.fixtures";

const read = (text: string) => {
  const { requirements } = extractRequirements(text);
  const of = (kind: string) => requirements.filter((r) => r.kind === kind).map((r) => r.text);
  return { must: of("must"), nice: of("nice") };
};

describe("job posts as people meet them", () => {
  it.each([...JOB_POSTS, ...UNSEEN_POSTS])("reads $id", ({ text, must, nice }) => {
    expect(read(text)).toEqual({ must, nice });
  });
});
