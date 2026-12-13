# Clarity Open Tools

Build a small public website called "Clarity Open Tools": two free career tools for professionals in India, made by Clarity Lane (claritylane.me). Name the project "Clarity Open Tools".

IMPORTANT: build only the screens and layout. Do NOT write any scoring, CV-reading, speech or AI logic, and do NOT add a database, login or backend. A developer will add the logic through GitHub pull requests. Where logic is needed, show a clearly marked placeholder panel with realistic sample content.

Look and feel: clean, calm, professional, mobile-first (must look right at 390px wide). White background, dark slate text (hsl 210 25% 10%), primary colour deep teal-blue hsl(197 80% 28%), soft warm accent hsl(45 90% 95%), Inter font, rounded corners (1rem), generous spacing. No stock photos. Plain language, no hype.

Pages:

1. Home ("/"): heading "Free career tools. Open source. No sign-up." Short line: "Made by Clarity Lane for mid-career professionals in India." Two large cards linking to the tools:
   - "CV Check" - "Score every line of your CV and see if a job is worth applying to. Your CV stays in your browser."
   - "Mock Interview" - "Practise out loud. The interviewer speaks, you answer, and you see how you came across."
   Below: a row with three short trust points: "No sign-up", "Your CV never leaves your browser", "Open source on GitHub".

2. CV Check ("/cv-check"): 
   - Step 1 panel: a file drop area ("Upload your CV: PDF or Word") plus a "or paste the text" textarea, and a button "Check my CV".
   - Step 2 (optional) panel: textarea "Paste a job description to check your fit" and a button "Check my fit".
   - Results area (placeholder with sample data): an overall summary card; a list of CV lines each with a score out of 10, a "has" list and a "missing" list; a "Fix first" checklist; and a fit verdict card showing one of "Apply now", "Apply after one fix", "Stretch", "Not this one" with must-haves met and missing.
   - A small privacy note under the upload: "Read in your browser. Nothing is uploaded or stored."

3. Mock Interview ("/mock-interview"):
   - Setup panel: role title input, a round picker with five options (General, HR screen, Hiring manager, Panel, CXO / final round), number of questions (3, 5, 8), and a "Start interview" button.
   - Interview panel (placeholder): the current question in large text, a big round microphone button with states "Tap to answer" / "Listening..." / "Tap when done", a live transcript box, a "Type instead" link that shows a textarea, and "Next question".
   - Results panel (placeholder with sample data): per answer show length in seconds, words per minute, filler-word count, and 2-3 plain feedback lines; plus an overall summary.

Shared layout: a simple top bar with the name "Clarity Open Tools" and links to the two tools; a footer with "Star on GitHub" (link placeholder "#"), "Made by Clarity Lane" linking to https://claritylane.me, and a call-to-action band above the footer on every tool page: "Want a mentor's view? Join the free Clarity Lane masterclass." with a button "Reserve my seat" linking to https://claritylane.me/masterclass?utm_source=open-tools.

Accessibility: real buttons and labels, visible focus states, good contrast. Keep components small and in separate files (src/pages, src/components). Use React Router for the three routes.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/5576ced6-a458-4a30-aadb-906001e8f312).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
