/**
 * Made-up answers, each split by hand into its three parts before the rules were run.
 * `parts` holds the first words of every stretch and the part it belongs to.
 */
import type { StoryPart } from "./structure";

export interface JudgedAnswer {
  id: string;
  text: string;
  parts: [StoryPart, string][];
}

export const ANSWERS: JudgedAnswer[] = [
  {
    id: "a well-shaped story",
    text: "Our support team was getting forty complaints a day about late refunds. I pulled three months of tickets and found that most of them waited on one approval. I spoke to the finance head and agreed that small refunds could skip it. As a result, complaints came down to nine a day within a month.",
    parts: [
      ["scene", "Our support team"],
      ["action", "I pulled three"],
      ["result", "As a result"],
    ],
  },
  {
    id: "nearly all background",
    text: "So this was in my last company, which was a mid-size logistics firm with around six hundred people. The team was split across three cities and there was a lot of history between them. The manager before me had left suddenly and nobody knew who owned what. There were also two software systems which did not talk to each other. The client was not happy at all with the delays. I called a meeting with all three leads.",
    parts: [
      ["scene", "So this was"],
      ["action", "I called a meeting"],
    ],
  },
  {
    id: "speech with no full stops",
    text: "we had a warehouse where the stock count was always wrong and the sales team was promising things that were not there so i sat with the floor supervisor for two days and then i changed the counting from monthly to weekly for the fast moving items and then i trained six people on the scanner in the end the error went from eleven percent to two percent",
    parts: [
      ["scene", "we had a warehouse"],
      ["action", "so i sat"],
      ["result", "in the end"],
    ],
  },
  {
    id: "a failure with a lesson",
    text: "Two years ago I was responsible for a product launch in the south. We were late by five weeks because the packaging vendor failed the first quality test. I told my director the same day and moved the launch to one city. I also found a second vendor. What I learned is to never depend on one vendor for a launch date.",
    parts: [
      ["scene", "Two years ago"],
      ["action", "I told my director"],
      ["result", "What I learned"],
    ],
  },
  {
    id: "numbers in the problem are not the result",
    text: "Our monthly churn had gone from 2.1 to 4.8 percent in one quarter and the board was asking questions. I listened to thirty cancellation calls myself. I rebuilt the first week of onboarding with the product team. Churn fell to 2.4 percent by March and the new onboarding is still in use.",
    parts: [
      ["scene", "Our monthly churn"],
      ["action", "I listened"],
      ["result", "Churn fell"],
    ],
  },
  {
    id: "never says what was done",
    text: "In my current role the biggest challenge is that the teams are spread out and the priorities change every week. There is a lot of pressure from the client side. The people are good but they are tired. It is a difficult situation and it needs a lot of patience and communication from everyone who is involved in it.",
    parts: [["scene", "In my current role"]],
  },
  {
    id: "action first, then the reason",
    text: "I closed our oldest branch. It had been losing money for four years and the lease was coming up. I met every one of the eleven people there before the news went out, and I found new roles for eight of them. The branch closed two weeks early, and we saved thirty lakh rupees a year.",
    parts: [
      ["action", "I closed"],
      ["result", "The branch closed"],
    ],
  },
  {
    id: "a team story told with we",
    text: "The app was crashing every evening when the orders peaked and the call centre could not cope with it. We added two servers but that did not help. We went through the logs and we found one slow query. We rewrote it and put a cache in front. Since then we have not had a single crash in the evening.",
    parts: [
      ["scene", "The app was"],
      ["action", "We added"],
      ["result", "Since then"],
    ],
  },
];

/** Written after the rules were finished, to see whether they hold on answers they never met. */
export const UNSEEN_ANSWERS: JudgedAnswer[] = [
  {
    id: "a teacher's story",
    text: "In my third year at the school, my class ten group was failing physics, with nearly half of them below the pass mark. I sat with each student for ten minutes and asked where they got stuck. Then I made short worksheets for the four topics that came up most. By the end of the year forty-one of forty-three passed.",
    parts: [
      ["scene", "In my third year"],
      ["action", "I sat with"],
      ["result", "By the end"],
    ],
  },
  {
    id: "an engineer, spoken without stops",
    text: "um so at that time our build used to take fifty minutes and everybody was just waiting for it and so i looked at where the time was going and i split the tests into four groups that run side by side and then i removed the ones nobody needed and because of that the build came down to eleven minutes and people stopped complaining",
    parts: [
      ["scene", "um so at that time"],
      ["action", "so i looked"],
      ["result", "because of that"],
    ],
  },
  {
    id: "a nurse under pressure",
    text: "It was a Sunday night and we had two nurses for eighteen patients. Three new admissions came in within an hour. I called the duty doctor first, and asked for one nurse from the next ward. I moved the most serious patient closer to our desk. Nobody was left waiting for more than ten minutes, and the ward now uses the same plan for Sundays.",
    parts: [
      ["scene", "It was a Sunday"],
      ["action", "I called"],
      ["result", "Nobody was left"],
    ],
  },
  {
    id: "a disagreement that ends without a result",
    text: "My director wanted to launch in five cities at once. The sales team had only four people and none of them had sold this product before. I prepared a one-page note with the cost of each city. I asked for twenty minutes with my director and walked through it line by line. I suggested that we start with two cities.",
    parts: [
      ["scene", "My director wanted"],
      ["action", "I prepared"],
    ],
  },
  {
    id: "a manager with a low performer",
    text: "One person in my team had missed three deadlines in a row, and the others had started to cover for him. I took him out for a coffee and I asked what was going on. His father was in hospital. We agreed on fewer tasks for six weeks and I checked in with him every Monday. He was back to his usual pace in two months and he got promoted the next year.",
    parts: [
      ["scene", "One person"],
      ["action", "I took him"],
      ["result", "He was back"],
    ],
  },
];
