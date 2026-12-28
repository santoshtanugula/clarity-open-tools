<div align="center">

# Clarity Open Tools

**Free, open career tools for mid-career professionals in India.**<br>
Check your CV line by line. Practise interviews out loud. No sign-up, and your CV never leaves your browser.

<a href="https://clarity-open-tools.lovable.app"><img alt="Try it live" src="https://img.shields.io/badge/Try_it_live-%E2%86%92-0b5a7a?style=for-the-badge"></a>
&nbsp;
<a href="https://github.com/santoshtanugula/clarity-open-tools/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/santoshtanugula/clarity-open-tools?style=for-the-badge&logo=github&label=Stars&color=e3a008"></a>
&nbsp;
<a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-555?style=for-the-badge"></a>

<br><br>

<img src="docs/screenshots/demo.gif" alt="Demo on a phone: a made-up CV checked against a job, then the clean CV, the cover letter, the LinkedIn profile and the interview questions" width="300">
&nbsp;&nbsp;
<img src="docs/screenshots/mock-interview-phone.png" alt="Mock Interview on a phone: pick a role, a round and how many questions" width="300">

<sub>CV Check on a made-up CV (demo), and Mock Interview. Every score comes from a fixed rule you can read.</sub>

<br><br>

<img src="docs/screenshots/cv-check-results.png" alt="CV Check on a laptop: how a made-up CV fits a job, and which of the job's keywords it shows" width="760">

**If these tools help you, a ⭐ helps other job seekers find them.**

</div>

---

Made by [Clarity Lane](https://claritylane.me).

| Tool               | What it does                                                                                                                                                                                    | Status                                   |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| **CV Check**       | Scores every line of your CV, then colours a job post's keywords: green in your CV, amber close, red missing. Shows what hiring software reads, then gives you a clean CV to edit and download. | Working                                  |
| **Mock Interview** | Asks out loud about your own CV lines and the job's gaps, listens, and shows how you came across.                                                                                               | Working; voice tested only in simulation |
| **Live Interview** | A spoken call that runs like a real interview: she asks, you talk, she picks up on what you said. Interrupt her, ask her to repeat, or take your time. Then see the one thing to fix.           | Working; voice tested only in simulation |
| **Last the month** | A one-minute game: ₹19,000 comes in, PG and EMI take ₹14,000, and the rest has to last 30 days. Written in [Blood](https://www.npmjs.com/package/blood-native), in `games/last-the-month`.      | Working; not yet tried on a real phone   |

Both tools also have [optional AI features](#ai-features-optional): an interviewer who asks a follow-up on what you said, a review of each answer with a stronger version, two stronger versions of any CV line, and a plain explanation of your job fit.

## CV → job → interview

Your results come in four short steps: **Check, Fix, Apply, Practise**. Each one ends with a button to the next.

1. **CV Check** reads your CV and scores every line.
2. Paste a job post: each keyword turns green (your CV says it), amber (said another way) or red (missing), with the CV line behind it.
3. Open the robot view: your page beside the plain text simple hiring software gets, with mixed-up lines marked.
4. Edit the clean CV, watch the score move, and download it as Word or PDF. The files are made in your browser.
5. Copy your **LinkedIn profile**: headlines to choose from, About, skills and each job, written from the same CV.
6. **Mock Interview** asks about both, in a natural recorded voice: "This line on your CV caught my eye…", "This job asks for something I could not find on your CV…". Then it checks whether you said the number that is on your CV. After each answer it shows the one your own CV gives, and the whole practice downloads as Word or PDF.
7. **Your progress** draws a line through your scores, and makes a picture of your own numbers to share. It never carries your name or CV.

No CV to hand? Press **Try a made-up one** in CV Check. Every question quotes your own text word for word; the sentences around the quotes are hand-written in [`tailored.ts`](src/lib/interview/tailored.ts), not made up by AI.

## The rules, and how to test them

No model decides your score. Each part is a plain rule with made-up examples you can read, and you can add your own:

| Part                                                      | What it knows                                                                                                                                                                                             | Examples it is tested on                                                                                                                 |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| [CV reading](src/lib/cv/parse.ts)                         | Forms ("Organisation: / Designation: / Duration:"), sentences ("Worked as … from …"), dates such as `01-Apr-19`, `2016–20` and "since June 2020"                                                          | [18 whole CVs](src/lib/cv/real-layouts.fixtures.ts)                                                                                      |
| [Job posts](src/lib/cv/job-lines.ts)                      | Emoji lists, lettered lists, "Exp: 2-4 yrs" in a forwarded message, and leaving out perks, legal notices and "send your CV to"                                                                            | [9 job posts](src/lib/cv/job-posts.fixtures.ts)                                                                                          |
| [Skills](src/lib/cv/skills.ts)                            | "P2P" is "procure to pay". Tableau shows "BI tools", but not Power BI. In "AWS, Azure or GCP", one is enough                                                                                              | [41 job lines against CV lines](src/lib/cv/keywords.fixtures.ts)                                                                         |
| [Tailoring](src/lib/cv/tailor.ts)                         | Fits a CV to one job with facts already in it: the job's name beside yours, the best line first, skills your jobs show. Every change can be undone, and what is missing is listed, never added            | [Every made-up CV against several jobs](src/lib/cv/tailor.test.ts)                                                                       |
| [Cover letter](src/lib/cv/letter.ts)                      | Turns CV lines into sentences the person can say ("Led a team" becomes "I led a team"), picks the ones that answer the job, and lists what it did not claim                                               | [CV lines and job posts, some written after the rules](src/lib/cv/letter.test.ts)                                                        |
| [CVs as people paste them](src/lib/cv/capitals.ts)        | Reads a CV typed without capitals, work told in paragraphs, projects for clients, and job posts forwarded on a phone; only the size of letters ever changes                                               | [Eleven messy made-up CVs with their jobs, by hand](src/lib/cv/messy.fixtures.ts)                                                        |
| [Which job first](src/lib/cv/compare-jobs.ts)             | Puts several jobs in order for one CV, and finds the one missing skill that would better the verdict on most of them, by comparing each job again as if the CV had it                                     | [Four made-up jobs, by hand](src/lib/cv/compare-jobs.test.ts)                                                                            |
| [CVs from everywhere](src/lib/cv/abroad.fixtures.ts)      | Reads bio-data forms, US and Gulf layouts, two columns on one line, arrows for bullets, jobs told in a sentence, and a job post that asks for everything in one breath                                    | [Sixteen CVs and jobs, by hand](src/lib/cv/everyday.fixtures.ts)                                                                         |
| [LinkedIn profile](src/lib/cv/linkedin.ts)                | Writes headlines, an About section and the text for each job from CV lines, within LinkedIn's limits, and leaves phone numbers and emails out                                                             | [Every number checked against the CV](src/lib/cv/linkedin.test.ts)                                                                       |
| [LinkedIn's own PDF](src/lib/cv/linkedin-file.ts)         | Puts a "Save to PDF" file back in the order of a CV: which column is which, and which posts belong to one company                                                                                         | [Two files, by hand](src/lib/cv/linkedin-file.fixtures.ts)                                                                               |
| [Interview answers](src/lib/interview/structure.ts)       | How much was background, what you did and what changed, and the question likely to come next                                                                                                              | [38 answers, split by hand](src/lib/interview/structure.fixtures.ts), 25 of them [as people speak](src/lib/interview/spoken.fixtures.ts) |
| [Interview scorecard](src/lib/interview/scorecard.ts)     | A verdict, a mark for each area [that round checks](src/lib/interview/areas.ts) and one fix for each answer. Fixed rules mark how it was told; the optional AI marks what was said; the sums are the same | [Rules marked against hand-judged spoken answers](src/lib/interview/scorecard.test.ts)                                                   |
| [Answers from your CV](src/lib/interview/model-answer.ts) | For each question, the CV line that answers it, said out loud, with a gap where only you know the rest                                                                                                    | [Lines said by hand](src/lib/interview/model-answer.fixtures.ts), and every number checked against the CV                                |

**Did it read your CV wrong?** Add the layout, with made-up names, to the examples and open a pull request. That is the most useful thing you can give this project.

## How it works

- **Fixed rules first.** Every score and every piece of fixed feedback comes from a rule you can read in `src/lib/`. The same input always gives the same result. This always works, with or without AI.
- **Your CV stays in your browser.** Files are read on your own device. Nothing is uploaded and no word of it is stored: moving from CV Check to Mock Interview keeps your CV in the page's memory, and a reload forgets it. If you press **Keep my scores on this device**, dates and numbers stay in your browser until you delete them. The only exception is an AI feature you choose to use, after you agree to it (see below).
- **Voice uses what your browser already has.** The interviewer's voice and the speech-to-text are the browser's own. In Chrome, the audio goes to Google to be turned into text; nothing is sent to this site.

## Live Interview

`/live-interview` is one conversation with nothing to tap. [`call.ts`](src/lib/live/call.ts) runs it, and every rule in it can be read and tested:

- **Turn-taking** ([`turns.ts`](src/lib/live/turns.ts)): how long a silence means "I have finished", judged by the words just before it. "I spoke to the vendor and…" gets twice as long as a finished sentence.
- **Follow-ups** ([`interviewer.ts`](src/lib/live/interviewer.ts)): picked by what the answer lacks, such as your own part or the result. Friendly, quiet or tough; like a person, or like an AI screening call.
- **Your own AI, if you connect one** ([`own-brain.ts`](src/lib/live/own-brain.ts)): it hears each answer and asks in its own words. If it is slow, fails, praises you or makes up a number, the recorded questions carry on instead.
- **Voice**: every line is recorded in one voice. Without your own AI, your browser turns speech into text. With a paid one, your voice goes from your browser straight to OpenRouter, for a few US cents a call, shown before you start.

### The Telegram bot (optional)

A bot in Telegram asks who should interview you and for how long, then opens the call with those choices made. It keeps nothing: what you picked travels inside the buttons. What it says is in [`chat.ts`](src/lib/telegram/chat.ts), and its connection is in [`bot.server.ts`](src/lib/telegram/bot.server.ts). To run your own, change `BOT_SITE` there to your site, make a bot with [@BotFather](https://t.me/BotFather), save its token as the server secret `TELEGRAM_BOT_TOKEN`, and open `/api/telegram` on your site once.

## AI features (optional)

When the site has an OpenRouter key, the tools offer a few AI extras on top of the fixed rules:

- **Mock Interview:** an AI interviewer that asks one follow-up question on something you said (shown and spoken, answered by voice or typing), an AI verdict on the whole interview, and an AI review of each answer: a mark, a STAR checklist, what worked, what to improve, and a stronger 90-second version.
- **CV Check:** "Make it stronger (AI)" on every line, with two stronger versions to copy, and "Explain my fit (AI)" on the job-fit card: a short summary, the gaps and how to show them, and CV lines tailored to the job.

How they behave:

- **You choose.** Before the first AI call of a visit, the page tells you that your text goes to a free AI model through OpenRouter, and asks "Use AI" or "No thanks". The answer is kept in memory only, so a reload asks again.
- **Free models, private providers only.** Calls go from this site's server to free OpenRouter models, with automatic fallback between them (the lists are `FREE_MODELS` and `MORE_FREE_MODELS` in `src/lib/ai/openrouter.ts`). When all are busy, the page tries once more by itself, then offers "Try again". Every call sends `provider: { data_collection: "deny" }`, so OpenRouter only uses providers that do not store or train on your text. If none is free, you are told so; the setting is never loosened on its own. We do not save your text, and the server logs only the job, the model, the outcome and the time taken.
- **The AI cannot add a number you didn't give.** After the model answers, code checks every number in its answer (digits, ₹/$/% amounts, crore, lakh, million and so on, and number words from "two" to "ninety-nine") against the numbers in your own text. A number that is not there is replaced with `[number]`, and the page says "We removed a number the AI made up." The prompts also ask for placeholders such as `[number of people]` instead of guesses, and these are highlighted for you to fill in. The guard is a pure function with its own tests: `src/lib/ai/guard.ts`. It checks the number, not what it is attached to; it leaves "one" and ordinals such as "first" alone; and it does not check names of companies, tools or degrees.
- **Fixed rules always work.** If AI is not set up, busy or fails, the AI controls hide or say so in a line, and everything else works as before.
- **You can see how much is left.** The site shows how many of today's shared free AI tries are used. The number is OpenRouter's own count for the site's account (`free_model_daily_requests`), read on the server at most every 15 seconds, and again after an AI call. A try that failed can count too. If OpenRouter does not give the count, the page says so and shows no number. See `src/lib/ai/free-use.ts`.
- **People can use their own account.** The site's free answers are shared by every visitor, and OpenRouter allows only a small number a day. "Use my own AI" connects a person's own OpenRouter account by signing in there (OAuth with PKCE), with no key to copy. Their key is made in their browser and stays there: in memory, or in local storage if they leave "Remember on this device" on. Their text then goes straight from their browser to OpenRouter, with the same privacy setting and number guard. Free models are used unless they choose a paid one, which their own OpenRouter credit pays for: a few well-known models are offered first, and any other text model can be searched for, with today's prices from OpenRouter (`src/lib/ai/models.ts`). The model they choose is never swapped for another, and the maker of a paid model may keep text for a short time for safety checks. See `src/lib/ai/own-ai.ts`.
- **The site's key never reaches the browser.** It is read only in server code (`*.server.ts`), and a test checks that the browser bundle does not hold it.

### Use your own key

1. Get a key at [openrouter.ai](https://openrouter.ai/keys). OpenRouter sets its own daily limits on free models.
2. Copy `.env.example` to `.env` in the project folder and set `OPENROUTER_API_KEY=` to your key. `.env` is ignored by git; never commit it. When the dev server starts, TanStack Start loads `.env` (and `.env.local`) into the server's environment.
3. Run `bun run dev`. The AI controls appear once the page has loaded.

Without a key the site works with fixed rules only, and no AI control is shown.

On a deployed site, set `OPENROUTER_API_KEY` as a server secret (on Lovable, in the project's Secrets). The server reads it from `process.env` or the Cloudflare worker's bindings. Two optional settings: `OPENROUTER_DATA_COLLECTION` (`deny` by default) and `OPENROUTER_BASE_URL` (only for testing against a local fake server).

A basic limit of 30 AI calls per visitor per hour is kept in the server's memory. It resets whenever the worker restarts and is not shared between copies of the worker, so it is a guard against accidents, not a real usage limit.

## Run it

You need [Bun](https://bun.sh) 1.4 or later.

```sh
git clone https://github.com/santoshtanugula/clarity-open-tools.git
cd clarity-open-tools
bun install
bun run dev
```

## Check it

```sh
bun run lint
bun run test
bun run build
```

The same three checks run on every pull request.

## Layout

| Path              | What lives there                                                    |
| ----------------- | ------------------------------------------------------------------- |
| `src/routes/`     | Home, CV Check, Mock Interview, Live Interview, connect your own AI |
| `src/components/` | Screens and shared layout                                           |
| `src/lib/`        | The rules: CV reading and scoring, interview questions and feedback |
| `src/lib/live/`   | The live interview call: turn-taking, follow-ups, hearing, speaking |
| `src/lib/ai/`     | The optional AI: server functions, prompts, number guard, client    |
| `src/test/`       | Test setup and routing test                                         |

## Contributing

Bug reports and small fixes are welcome. New here? [CONTRIBUTING.md](CONTRIBUTING.md) takes you through a first fix. Please keep to three rules:

1. AI only through `src/lib/ai/`: optional, behind the person's consent, checked by the number guard, and never in place of the fixed rules. No other server-side processing of a person's CV or answers.
2. Fixed feedback must come from a rule that fired on the person's own text. Nothing invented.
3. Every sample CV, name and company in tests must be made up.

The screens were first laid out with [Lovable](https://lovable.dev); the project stays connected to it, so please do not rewrite history on `main`.

## Licence

[MIT](LICENSE). Use it, change it and share it; keep the copyright notice.

The PDF download uses two subset files of the [Inter](https://github.com/rsms/inter) font, under the [SIL Open Font License](public/fonts/OFL.txt).
