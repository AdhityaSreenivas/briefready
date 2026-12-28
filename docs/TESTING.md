# Testing

Last full run: 28 December 2026.

| Check | Result |
|---|---|
| Unit tests and sample requests (`npm test`) | 71 of 71 pass |
| Browser tests, desktop and phone (`npm run test:e2e`) | 12 of 12 pass |
| Accessibility scan (axe) on the start page and all three result tabs | No problems found |
| Known vulnerabilities in shipped packages (`npm audit --omit=dev`) | 0 |

All sample requests are written by us. They are not real client messages.

## First run on unseen requests

Eight requests were written after the rules were finished and scored once, using rules only.

| Planted in the request | Found |
|---|---|
| Confirmed facts | 27 of 27 |
| Unclear phrases | 7 of 7 |
| Missing decisions | 15 of 17 |

There was also **one wrong confirmation**: "Payment ₹5,000" was read as an online payments feature.

All three mistakes were fixed. These requests are now regression tests, so they no longer count as unseen. Eight is a small number and we wrote them ourselves, so treat this as an early sign, not proof.

## Problems found and fixed while building

| Found by | Problem | Fix |
|---|---|---|
| Sample requests | "a contact form and maybe a blog" made the contact form look undecided | "Maybe" now only affects what follows it |
| Sample requests | Lines wrapped mid-sentence were not read | Wrapped lines are joined before matching |
| Realistic messages | Bullet lists, "must track X and send Y" and "30-35k" were ignored | New rules, plus "Lines to read yourself" for anything left over |
| Unseen requests | A payment amount was confirmed as a feature | Payment words next to an amount no longer count |
| Browser tests | The cursor moved late after confirming a point, losing the first letters typed | Focus moves at once |
| Screenshots | Confirming "ASAP" by hand turned the client's own words green | They stay amber, because the client still didn't give a date |

## Not tested yet

- Live Gemini answers. The AI route is tested with stand-in answers and with a failing key, not a working one.
- Real users.
