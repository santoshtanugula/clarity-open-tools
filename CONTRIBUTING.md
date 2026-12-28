# Help build Clarity Open Tools

You don't need permission to start, and small fixes are welcome.

## Your first fix, in an evening

1. Pick an open issue labelled [good first issue](https://github.com/santoshtanugula/clarity-open-tools/issues?q=is%3Aopen+label%3A%22good+first+issue%22) and comment that you're taking it.
2. Fork the project, then run it:
   ```sh
   bun install   # needs Bun 1.4 or later
   bun run dev
   ```
3. Add the example from the issue as a test. See it fail.
4. Make it pass with the smallest change you can.
5. Run the checks: `bun run lint`, `bun run test`, `bun run build`.
6. Open a pull request. Say what you changed, what you tested and what you didn't.

Stuck? Ask on the issue, or in [Questions and ideas](https://github.com/santoshtanugula/clarity-open-tools/issues/56). A half-finished question is fine.

## A few rules

- Every score comes from a rule that fired on the person's own text. Nothing is invented.
- AI goes only through `src/lib/ai/`, with the person's consent, and never replaces the fixed rules.
- Every CV, name and company in tests is made up. Never use a real CV.
- Please don't rewrite history on `main`.
- Using AI to help is fine. Say so, and only send code you have run and can explain.
- One change per pull request.

## Something wrong, but no time to fix it?

Open an issue with what you did, what happened and what you expected. That helps as much as code.

## Ways to help without code

- Try the mock interview by voice on your phone and [tell us how it went](https://github.com/santoshtanugula/clarity-open-tools/issues/7).
- Send a made-up CV in a layout we read wrongly.
- Tell us where this guide was unclear.
