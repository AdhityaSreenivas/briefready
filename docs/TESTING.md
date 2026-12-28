# Testing

Last full run: 28 December 2026.

| Check | Result |
|---|---|
| Unit tests and 46 sample requests (`npm test`) | 89 of 89 pass |
| Browser tests, desktop and phone (`npm run test:e2e`) | 16 of 16 pass |
| Accessibility scan (axe) on the start page and all three result tabs | No problems found |
| Known vulnerabilities in shipped packages (`npm audit --omit=dev`) | 0 |

All sample requests are written by us. They are not real client messages.

## First runs on unseen requests

Each batch was written after the rules were finished, scored once using rules only, then used to fix mistakes. After that a batch is a regression test and no longer counts as unseen.

| Batch | Written to be | First-run result |
|---|---|---|
| 1 (8 requests) | Similar to our samples | 27 of 27 planted facts, 7 of 7 unclear phrases and 15 of 17 gaps found. 1 wrong confirmation |
| 2 (10 requests) | Messy, like real chats | Several wrong confirmations, for example praise for a past blog read as a request for one. Much of the text was not sorted |
| 3 (6 requests) | Messy, after fixing batch 2 | 12 of 14 confirmations were right. 2 were wrong |

What this means: wrong confirmations still happen on new wording, so people must read every label. The batches are small and we wrote them ourselves. Real client messages will be harder.

## Problems found and fixed while building

| Found by | Problem | Fix |
|---|---|---|
| Sample requests | "a contact form and maybe a blog" made the contact form look undecided | "Maybe" now only affects what follows it |
| Sample requests | Lines wrapped mid-sentence were not read | Wrapped lines are joined before matching |
| Realistic messages | Bullet lists, "must track X and send Y" and "30-35k" were ignored | New rules, plus "Read these yourself" for anything left over |
| Unseen requests | A payment amount was confirmed as a feature | Payment words next to an amount no longer count |
| Batch 2 | "Loved the blog you did for Tara" confirmed a blog | Words about past work and past developers are treated as background |
| Batch 2 | "1. … 2. … 3. …" on one line was not read as a list | Numbered lists are split wherever they appear |
| Batch 2 | "Update the prices on our website" was read as building a website | "Our website" now means it already exists, unless the client says build or design |
| Batch 3 | A printed "menu card" was labelled as a menu page | Menu cards are their own deliverable |
| Browser tests | The cursor moved late after confirming a point, losing the first letters typed | Focus moves at once |
| Screenshots | Confirming "ASAP" by hand turned the client's own words green | They stay amber, because the client still didn't give a date |

## Not tested yet

- Live Gemini answers. The AI route is tested with stand-in answers and with a failing key, not a working one.
- Real users.
