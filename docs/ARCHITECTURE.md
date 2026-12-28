# Architecture

```mermaid
flowchart LR
  A[Request] --> R[Rules in the browser]
  A -->|only if the user turns AI on| S[Server route]
  S --> G[Gemini]
  G --> V[Quote checker]
  R --> M[Merge]
  V --> M
  M --> D[Missing decisions]
  D --> UI[Review, edit, copy]
```

| File | Job |
|---|---|
| `src/lib/quote.ts` | Finds a quote in the request and returns the client's own characters |
| `src/lib/text.ts` | Splits sentences and reads "no", "maybe" and "our current" around a quote |
| `src/lib/vague.ts` | Words that can't be built or tested as written |
| `src/lib/rules.ts` | Finds points with fixed rules |
| `src/lib/decisions.ts` | What every brief must settle, and the question for each |
| `src/lib/engine.ts` | Checks AI points, merges both sources, keeps the promise |
| `src/lib/answer.ts` | Settles open points and undoes it |
| `src/lib/brief.ts` | Text for the brief, checklist and questions |
| `src/lib/gemini.ts` | The one place that talks to the AI |
| `src/app/api/review/route.ts` | Input checks, limits, fallback |
| `src/components/` | The interface |

## Main decisions

**The AI proposes and code decides.** An AI point is discarded if its quote isn't in the request. A real quote is still not enough. The point is downgraded to Unclear when:

- the label isn't backed by the quoted words
- the label has a number the quote doesn't
- the label uses a vague word
- the sentence says no, maybe, or describes what the client has today

**Rules first, AI optional.** The rules are plain TypeScript with no server calls, so the same code runs in the browser, on the server and in tests. If Gemini is slow, down or not set up, the user still gets a review and is told which kind it was.

**When rules and AI disagree, the careful answer wins.** Wrongly marking something Unclear costs one question. Wrongly marking it Confirmed can cost a project.

**"Missing" is never the AI's call.** Code compares the points found with a fixed list of decisions.

**Nothing is silently dropped.** Sentences that produce no point are shown to the user.

**Text can't give orders.** The request is sent to the AI as data, and answers must fit a fixed format. Lines such as "ignore previous instructions" can't produce Confirmed points, whoever extracted them.

**The client's words and the user's words never mix.** In the interface the client's text is always on a dark panel and the brief is always on a light one. Highlights keep the colour the client's words earned, even after the user settles the point.

**The preview uses the same code.** The marked-up text that appears while typing is a real review, run in the browser on each change.

**No database.** The product doesn't need one, and client messages are private. Drafts stay in the browser.
