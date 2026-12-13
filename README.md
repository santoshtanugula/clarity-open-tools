# Clarity Open Tools

Free, open career tools for mid-career professionals in India, made by [Clarity Lane](https://claritylane.me). No sign-up.

| Tool               | What it does                                                                                                             | Status                                        |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| **CV Check**       | Scores every line of your CV, lists what to fix first, and checks your fit against a job description.                    | Screens built; scoring in progress            |
| **Mock Interview** | Asks interview questions out loud, listens to your answer, and shows how you came across: length, pace and filler words. | Screens built; voice and feedback in progress |

## How it works

- **Fixed rules, no AI.** Every score and every piece of feedback comes from a rule you can read in `src/lib/`. The same input always gives the same result.
- **Your CV stays in your browser.** Files are read on your own device. Nothing is uploaded and nothing is stored.
- **Voice uses what your browser already has.** The interviewer's voice and the speech-to-text are the browser's own. In Chrome, the audio goes to Google to be turned into text; nothing is sent to this site.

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
| `src/routes/`     | The three pages: home, CV Check, Mock Interview                     |
| `src/components/` | Screens and shared layout                                           |
| `src/lib/`        | The rules: CV reading and scoring, interview questions and feedback |
| `src/test/`       | Test setup and routing test                                         |

## Contributing

Bug reports and small fixes are welcome. Please keep to three rules:

1. No AI calls and no server-side processing of a person's CV or answers.
2. Feedback must come from a rule that fired on the person's own text. Nothing invented.
3. Every sample CV, name and company in tests must be made up.

The screens were first laid out with [Lovable](https://lovable.dev); the project stays connected to it, so please do not rewrite history on `main`.

## Licence

[MIT](LICENSE). Use it, change it and share it; keep the copyright notice.
