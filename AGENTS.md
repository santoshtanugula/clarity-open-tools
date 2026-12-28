<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Project architecture

- Use the fixed TanStack file routes for the public pages (home, CV Check, Mock Interview, Live Interview) and /connect-ai (where a person connects their own AI account); screens live in src/components, because this stack does not support React Router or src/pages.
- Rules live in src/lib as pure functions with tests (src/lib/cv for CV Check, src/lib/interview for Mock Interview, src/lib/live for the spoken Live Interview call); components only call them and show the result.
- A person's CV, job description and answers are handled in their browser and never stored. Scores over time (src/lib/progress.ts) are kept in local storage only after the person presses the button for it, as dates and numbers and never a word of theirs. The one exception to handling text in the browser is AI, and AI goes only through src/lib/ai (openrouter.ts). It runs in two ways: on the server with the site's key (ai.functions.ts), or, for a person who connected their own OpenRouter account, in their browser with their key (own-client.ts). A person's own key is made and used in their browser only (own-ai.ts): never send it to this site's server, never log it, and never ask a paid model unless they chose it, and never swap the one they chose for another. AI is optional (off when OPENROUTER_API_KEY is not set), asks for the person's consent before the first call of a visit, sends `data_collection: deny`, runs every answer through the number guard (src/lib/ai/guard.ts), and never replaces the fixed rules: if it is off, busy or fails, the tools work as before. Read the site's secrets only in *.server.ts files, inside a request, and never with a VITE_ name. Never log a person's text. The count of shared free AI used today (free-use.ts) is always OpenRouter's own; when it cannot be read, say so and show no number.
- The first CV Check result says how the whole CV reads (src/lib/cv/reading.ts) and can be shared as a picture or as squares of text (src/lib/cv-card.ts). What is shared holds scores and shapes only: never a name, a job or a word of the CV. A link may carry the score as `?beat=`. Star and follow invitations come only after a person has their own result, and nothing is ever locked behind them.
- Every score and fixed feedback line must come from a rule that fired on the person's own text. Say when something could not be read instead of guessing. On the interview scorecard the AI may mark each answer, but the score and the verdict are always worked out in scorecard.ts, rule marks and AI marks are never mixed in one scorecard, and rule marks never call anyone ready. AI text is always labelled as AI, with its [placeholders] marked for the person to fill in.
- The live interview (src/lib/live) must hold up without AI: recorded lines and fixed rules run the whole call, and take over whenever the person's own AI is slow, fails or says something unfit (own-brain.ts). Its lines live in lines.ts and are recorded with scripts/record-voice.py; reword one and it must be recorded again. It uses the person's own account only, never the site's key. Hearing and speaking through that account (src/lib/ai/own-voice.ts) costs a little, so it needs a paid AI chosen or the switch turned on, with the cost shown by the Start button. No score is shown before the call ends, and she never praises.
- The Telegram bot (src/lib/telegram, route /api/telegram) only sends people to the live interview. It stores nothing, never logs a message or its token, and answers only requests that carry the secret made from the token. chat.ts is pure and says everything; bot.server.ts makes the calls.
- Pages are server-rendered, so browser-only code (file reading, PDF and Word libraries, speech) is loaded inside effects or event handlers, never at module top level.
- Sample results are shown only before a person runs a tool, and are always labelled as an example.
- Use semantic design tokens in src/styles.css for the shared palette and sizing, so all screens retain one visual identity.
- The game (games/last-the-month) is written in Blood on Blood Native: events.blood holds what can happen, picks.blood what a player chooses first, month.blood the rules and their tests. Its browser version in public/games/last-the-month is compiled output, committed because the site is built without the Blood compiler: never edit it by hand, run `npm install` and `npm run build` in games/last-the-month. A link to it carries a month and a score, and both the page (src/lib/last-the-month/result.ts) and the game check it.
- Every sample CV, name, company and contact detail in tests and examples is made up.
