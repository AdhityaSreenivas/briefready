# BriefReady

**Live site: [briefready.perfectionists.me](https://briefready.perfectionists.me)**. No login or setup. Pick a sample request to see it work.

Paste a vague project request. Get a draft brief built from the client's own words, a deliverables checklist, and a short list of questions to send back.

**The rule: no quote, no confirmation.** A point is only marked Confirmed when its exact words are in the request. Everything else is Unclear or Missing, and is copied as "to be confirmed".

![The review screen: the client's message on the left with highlighted quotes, and the draft brief on the right with 6 of 11 decisions settled](docs/review-screen.png)

Built by team Perfectionists (S Adhitya Sreenivas and Alshadh S) for HackTheFuture 2026, Full-Stack Product Engineering.

## What works now

- Paste a request of 10 to 6,000 characters. The preview highlights it as you type, and the original stays beside the review.
- Every point is labelled Confirmed, Unclear or Missing. Confirmed and Unclear points show the client's exact words. Select a quote to find it in the message.
- Vague words ("simple", "ASAP"), undecided items ("maybe a blog") and things the client ruled out are kept out of the confirmed list.
- A progress bar shows which decisions are settled and what to ask next.
- The brief is fully editable: reword, add, remove with undo, or mark a point "Not sure".
- Settle an open point with the client's answer. It is marked as added by you, not by the client.
- A deliverables checklist is built from confirmed points only.
- Up to seven questions, most important first, come as one editable message ready to send.
- Copy the brief, checklist or message with one click.
- It works by keyboard and on a phone, and saves the draft in your browser.

## Not working yet

- **AI reading is off on the live site.** The code is there, but no Gemini key is set and it has not been tested with real Gemini answers. The live site uses the built-in rules only.
- **No testing with real users yet.**
- See [Known limits](#known-limits) for the rest.

## Next: Round 3

1. **Client reply loop.** Paste the client's reply and the brief updates itself, with new quotes.
2. **Contradiction detection.** Two statements that disagree, such as two launch dates, are shown side by side with a question.
3. **Version history and export.** See what changed after each reply, and download the brief as a file.

## Run it

Needs Node 20.9 or newer.

```bash
npm install
npm run dev        # http://localhost:3000
```

It works straight away with the built-in rules. To add AI reading, copy `.env.example` to `.env.local` and set `GEMINI_API_KEY` ([free key](https://aistudio.google.com/apikey)).

| Command | What it does |
|---|---|
| `npm test` | Unit tests and 46 sample requests |
| `npm run test:e2e` | Browser tests on desktop and phone sizes, with accessibility checks. Run `npx playwright install chromium` once first |
| `npm run typecheck` | Type check |
| `npm run build` | Production build |

## Deploy on Vercel

The live site deploys from `main`. To host your own copy, import the repository. No settings need changing. Add `GEMINI_API_KEY` under Environment Variables if you want AI reading. No login is needed to use the site.

## How it works

1. **Paste** a request. The original stays on screen, unchanged.
2. **Extract.** Fixed rules find deliverables, features, dates, amounts and responsibilities. If the user turns AI on, Gemini adds points the rules can't see.
3. **Verify.** Code finds every quote in the original text and checks the words around it ("no", "maybe", "our current").
4. **Settle.** Type the client's answer, or choose "Include it" or "Leave it out". Anything you settle is marked as yours, not the client's, and can be undone.
5. **Copy** the brief, checklist or a ready-to-send message with your questions.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the design and [docs/TESTING.md](docs/TESTING.md) for test results.

## Privacy

- No accounts, no database, no analytics.
- With AI off, the text never leaves the browser.
- With AI on (off by default), the text goes to Google Gemini through our server. The page says so, and that Google may use free-tier text to improve its products.
- Drafts are kept in the browser's local storage until you choose "Change request".
- Client text is never written to server logs.

## Known limits

- English requests only. Quotes in other scripts work, but the rules don't read them.
- Rules can still confirm something wrongly when wording is unusual. See the test results.
- The rules know common kinds of work. Lines they can't sort are listed under "Read these yourself" instead of being dropped.
- A matching quote proves the words are there, not that they were understood. A person should read every label.
- Drafts stay in one browser. There are no accounts, sharing links or file export.
- The AI limit (5 a minute per visitor) is kept in memory, so it is approximate when several server instances run.

## Built with

Next.js, React, TypeScript, Tailwind CSS, Zod, Google Gen AI SDK, Vitest, Playwright, axe-core. Fonts: Inter and Space Grotesk (SIL Open Font License). No templates or earlier project code were used.
