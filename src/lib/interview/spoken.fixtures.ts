/**
 * Made-up answers as a phone's microphone writes them down: few full stops, repeated words,
 * Indian English. Each was judged by hand before the rules were run.
 */
import type { StoryPart } from "./structure";

export interface SpokenAnswer {
  id: string;
  text: string;
  /** The first words of every stretch, and the part it belongs to. */
  parts: [StoryPart, string][];
  /** Did the person say how it ended? */
  ended: boolean;
  /** A number that says something about the work, or null when none was given. */
  number: string | null;
  /** What an interviewer would ask next. */
  next: string;
}

export const SPOKEN: SpokenAnswer[] = [
  {
    id: "present tense, the way many people tell a story",
    text: "so basically what happened is there is one client in Pune and he is calling every day and shouting that the report is wrong so I go to his office and I sit with his accountant and we check line by line and we find that they are using old rates so I change the rates in the system the same evening and after that he never called to complain again",
    parts: [
      ["scene", "so basically"],
      ["action", "so I go"],
      ["result", "after that he never"],
    ],
    ended: true,
    number: null,
    next: "What did you learn from it?",
  },
  {
    id: "the job as it was, then the one thing that changed it",
    text: "in my last company the attendance was done on paper and every month salary was getting delayed because of that so I was handling the payroll and I was collecting the sheets from nine branches and I was entering them one by one and then I made one Google form for the branches and salary is now going on the first of every month",
    parts: [
      ["scene", "in my last company"],
      ["action", "then I made one"],
      ["result", "and salary is now"],
    ],
    ended: true,
    number: "nine",
    next: "How big was the difference?",
  },
  {
    id: "says the story ended badly",
    text: "We had a big order for a hotel chain and the fabric came in the wrong shade. I called the mill the same night and I asked them to dye a fresh lot. I also told the client about the delay. But they cancelled the order in the end and we lost around six lakhs.",
    parts: [
      ["scene", "We had a big order"],
      ["action", "I called the mill"],
      ["result", "But they cancelled"],
    ],
    ended: true,
    number: "six lakhs",
    next: "What would you do differently now?",
  },
  {
    id: "a saving that never happened",
    text: "Our delivery boys were returning late and customers were complaining about cold food. The owner wanted to save money so that he could open a second kitchen. I made a new route plan with the two senior riders. I shared it in the group and I followed up with each rider for a week.",
    parts: [
      ["scene", "Our delivery boys"],
      ["action", "I made a new"],
    ],
    ended: false,
    number: "two",
    next: "And what came of it?",
  },
  {
    id: "someone else did it",
    text: "There was a conflict between the design team and the developers about the release date. My manager called a meeting and she decided to move the date by two weeks. The designers agreed and the developers were happy with it. It was a tense time for everybody but the meeting helped a lot to clear the air.",
    parts: [["scene", "There was a conflict"]],
    ended: false,
    number: "two",
    next: "So what did you do about it?",
  },
  {
    id: "thanks, praise and a customer who came back",
    text: "A guest had lost her passport at our hotel and her flight was in five hours. I checked the camera footage and I found that it had fallen in the taxi. I rang the taxi stand and asked the driver to turn around. She got it back two hours before the flight and she wrote a letter to the general manager.",
    parts: [
      ["scene", "A guest had lost"],
      ["action", "I checked the camera"],
      ["result", "She got it back"],
    ],
    ended: true,
    number: "two",
    next: "What did you learn from it?",
  },
  {
    id: "the lesson said the Indian English way",
    text: "I was new and I sent the wrong price list to a dealer. He had already quoted it to his customers. I informed my manager within ten minutes and I spoke to the dealer myself. We honoured the old price for that one order. From that day onwards I am always checking the date on the file before sending anything.",
    parts: [
      ["scene", "I was new"],
      ["action", "I informed"],
      ["result", "From that day"],
    ],
    ended: true,
    number: "ten",
    next: "Where have you used that lesson since?",
  },
  {
    id: "exam results went up",
    text: "Half of my class was failing in maths when I took over class nine. I tested them in the first week and I grouped them by what they did not know. Every Saturday I took one extra class for the weakest group. By the final exam thirty four out of thirty eight children had passed and two parents came to thank me.",
    parts: [
      ["scene", "Half of my class"],
      ["action", "I tested them"],
      ["result", "By the final exam"],
    ],
    ended: true,
    number: "thirty four",
    next: "How did you measure that result?",
  },
  {
    id: "fillers and false starts",
    text: "um so I I was actually like the only tester in the team and um the release was on Friday you know and there were like sixty open bugs so I I sorted them by how many users would see them and um I told the lead that we can ship with these forty but not with these twenty and he agreed and and the release went out on Friday without any issue",
    parts: [
      ["scene", "um so I I was"],
      ["action", "so I I sorted"],
      ["result", "and the release went"],
    ],
    ended: true,
    number: "forty",
    next: "What did you learn from it?",
  },
  {
    id: "only we, no I",
    text: "We were running a blood donation camp in college and only twenty people had signed up. We went to every hostel and we made a small video with the seniors. We also asked the canteen to give free juice. Finally one hundred and forty people came and the hospital invited us again the next year.",
    parts: [
      ["scene", "We were running"],
      ["action", "We went to every"],
      ["result", "Finally one hundred"],
    ],
    ended: true,
    number: "one hundred and forty",
    next: "What was your own part in that?",
  },
];

/** Written after the rules, to see how they do on answers they were not made for. */
export const UNSEEN_SPOKEN: SpokenAnswer[] = [
  {
    id: "a nurse on a night shift",
    text: "it was a night shift and we were two nurses for twenty two patients and one patient in bed nine started breathing very fast so I checked his oxygen and it was eighty four and I put him on the mask and I called the doctor on duty and I stayed with him till the doctor came and by morning he was stable and the family thanked me",
    parts: [
      ["scene", "it was a night shift"],
      ["action", "so I checked"],
      ["result", "and by morning"],
    ],
    ended: true,
    number: "eighty four",
    next: "What did you learn from it?",
  },
  {
    id: "a sales target",
    text: "In March I was at sixty percent of my target with ten days left. I listed all the customers who had taken a quote and not come back. I called forty of them and I offered free installation. Eleven of them bought and I finished the month at one hundred and eight percent.",
    parts: [
      ["scene", "In March"],
      ["action", "I listed"],
      ["result", "Eleven of them"],
    ],
    ended: true,
    number: "one hundred and eight percent",
    next: "How did you measure that result?",
  },
  {
    id: "told as now, with a plain ending",
    text: "So there is this vendor who is always sending the bills late and accounts is blaming me for it. I talk to him and he says his boy is on leave. So I make a small sheet for him with only four columns and I show his wife how to fill it. Now the bills are coming before the fifth of every month.",
    parts: [
      ["scene", "So there is"],
      ["action", "I talk to him"],
      ["result", "Now the bills"],
    ],
    ended: true,
    number: "four",
    next: "How big was the difference?",
  },
  {
    id: "stops before the end",
    text: "The mixer in our plant was stopping two or three times in a shift and nobody could say why. I noted the time of every stop for one week. I saw that it stopped only when the new operator was loading it. I showed him the right order for the bags and I put a chart on the wall near the mixer.",
    parts: [
      ["scene", "The mixer"],
      ["action", "I noted"],
    ],
    ended: false,
    number: "two",
    next: "And what came of it?",
  },
  {
    id: "a habit, not a story",
    text: "Whenever there is a conflict I listen to both people first. I always keep calm and I never take sides. Usually the problem is only a misunderstanding. I make sure that everybody gets to speak and I try to find a solution that both of them can accept without feeling bad.",
    parts: [["scene", "Whenever there is"]],
    ended: false,
    number: null,
    next: "Can you give me one real example of that?",
  },
  {
    id: "a loss told honestly",
    text: "We were bidding for the canteen contract of a big factory. I prepared the menu and the costing in three days. I did not check the price of gas cylinders again before we sent it. They rejected our bid because it was too high. Next time I will get one more person to check the costing.",
    parts: [
      ["scene", "We were bidding"],
      ["action", "I prepared"],
      ["result", "They rejected"],
    ],
    ended: true,
    number: "three",
    next: "What would you do differently now?",
  },
  {
    id: "helping one person",
    text: "One of my juniors was making many mistakes and she was crying in the washroom after a review. I took her for a tea and I listened. She was scared to ask questions. I sat with her for half an hour every evening for one month. She is now leading her own team of five and she still sends me a message on Teachers' Day.",
    parts: [
      ["scene", "One of my juniors"],
      ["action", "I took her"],
      ["result", "She is now leading"],
    ],
    ended: true,
    number: "five",
    next: "What did you learn from it?",
  },
  {
    id: "money recovered",
    text: "Three dealers had not paid us since Diwali and the amount was around fourteen lakhs. I went to meet each of them in person instead of sending emails. With two of them I agreed on small parts every week. We got back eleven lakhs by the end of January and all three are still buying from us.",
    parts: [
      ["scene", "Three dealers"],
      ["action", "I went to meet"],
      ["result", "We got back"],
    ],
    ended: true,
    number: "eleven lakhs",
    next: "How did you measure that result?",
  },
];

/** Easy to praise by mistake: a happy manager in the middle, "now I am…", "I will…". */
export const TRICKY_SPOKEN: SpokenAnswer[] = [
  {
    id: "the manager is happy, the story has no end",
    text: "Our store had a big stock of winter jackets left in February. I told my manager that we should bundle them with caps and he was happy with the idea. I made the posters myself and I spoke to the two people at the till. I also moved the jackets to the front of the shop near the door.",
    parts: [
      ["scene", "Our store"],
      ["action", "I told my manager"],
    ],
    ended: false,
    number: "two",
    next: "And what came of it?",
  },
  {
    id: "now I am looking for a job is no result",
    text: "I am a commerce graduate and I live in Nagpur with my parents. I joined a small audit firm after college and I worked there for two years. I prepared returns for about forty clients. Now I am looking for a bigger firm where I can learn more about company audits and move to a better role.",
    parts: [
      ["scene", "I am a commerce"],
      ["action", "I prepared"],
    ],
    ended: false,
    number: "forty",
    next: "And what came of it?",
  },
  {
    id: "the customer closed his shop",
    text: "We had one client who was always late with payments and my team was tired of it. I called him every week and I sent him the statement each time. He promised many times. In the end he closed his shop and we lost the money, around two lakhs, and I had to write it off.",
    parts: [
      ["scene", "We had one client"],
      ["action", "I called him"],
      ["result", "In the end he"],
    ],
    ended: true,
    number: "two lakhs",
    next: "What would you do differently now?",
  },
  {
    id: "two people left at the start",
    text: "Two cooks left in the same week just before the wedding season. I called an agency and I asked my old colleagues for names. I cooked on the line myself for ten days. We served all eleven weddings and not one plate went out late.",
    parts: [
      ["scene", "Two cooks left"],
      ["action", "I called an agency"],
      ["result", "We served all"],
    ],
    ended: true,
    number: "eleven",
    next: "What did you learn from it?",
  },
  {
    id: "opens with the result",
    text: "I cut the time to close the books from nine days to four. It was a mess when I came. Every branch sent its own format and people were working Sundays. I made one template and I trained every branch on a call. I also stopped two reports that nobody was reading.",
    parts: [
      ["result", "I cut the time"],
      ["scene", "It was a mess"],
      ["action", "I made one template"],
    ],
    ended: true,
    number: "nine",
    next: "How did you measure that result?",
  },
  {
    id: "what I would do",
    text: "If I face an angry customer I will first listen to him and I will not interrupt. Then I will say sorry for the trouble and I will check the order. If it is our mistake I will replace it. If it is not I will explain him politely and I will offer some help so that he feels respected.",
    parts: [["scene", "If I face"]],
    ended: false,
    number: null,
    next: "Can you give me one real example of that?",
  },
  {
    id: "a deadline is not an ending",
    text: "The auditors asked for three years of invoices and half of them were in boxes. They wanted it by Friday. I split the boxes between four of us and I made a list of what was missing. I called the old accountant for the rest. We gave the full set on Thursday evening and they closed the audit with no remarks.",
    parts: [
      ["scene", "The auditors"],
      ["action", "I split the boxes"],
      ["result", "We gave the full set"],
    ],
    ended: true,
    number: "four",
    next: "How big was the difference?",
  },
];
