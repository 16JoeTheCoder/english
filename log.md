# Log

2026-12-14. Planned the app (Claude Doc), then built phase 1: Writing Task 1 and 2 with timed writing, streamed marking with
the examiner's working shown live, marked script with numbered criterion underlines, revise and resubmit, history,
email/Google accounts with Turnstile, and /admin (encrypted key, grader priority list from NVIDIA's model list, limits, users, log).
Not yet run against real Firebase, NVIDIA or D1: needs the deploy in SETUP.md. Browser preview could not run in the build
environment (Playwright's browser download was blocked), so the layout audit was done by reading the CSS; fixed admin losing
its side padding, criteria cramped at 390px (now 2x2), grader rows cramped on mobile, History overriding mobile padding.
