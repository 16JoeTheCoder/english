# Log

2026-12-14. Planned the app (Claude Doc), then built phase 1: Writing Task 1 and 2 with timed writing, streamed marking with
the examiner's working shown live, marked script with numbered criterion underlines, revise and resubmit, history,
email/Google accounts with Turnstile, and /admin (encrypted key, grader priority list from NVIDIA's model list, limits, users, log).
Not yet run against real Firebase, NVIDIA or D1: needs the deploy in SETUP.md. Browser preview could not run in the build
environment (Playwright's browser download was blocked), so the layout audit was done by reading the CSS; fixed admin losing
its side padding, criteria cramped at 390px (now 2x2), grader rows cramped on mobile, History overriding mobile padding.

2026-12-16. Phase 2. Yellow redesign with side margins and gradient; longer GSAP + Lenis landing built, critiqued in a real
browser at 1440 and 390, 7 defects fixed (pinned panel overflow, stat wrap, finale clipping and others). Desk: band history
chart, XP/levels/quests/badges, "1 days" fixed, duplicate today's-set key fixed. Reading tests r4, r5; writing prompts now 56
(16 T1, 40 T2) with easy/standard/hard levels. OpenCode Zen provider and writing difficulty in /admin. Speaking: AI examiners
tab. Listening: queued whole-part prefetch, first lines warmed on load, async R2 cache write. PWA manifest, icons, service
worker; mobile bottom bar with Search and More sheet. Checked Desk, Admin, Speaking, Write, Reading and landing at 1440 (Paper
and Night) and 390. tsc, build and content validation clean. No new migrations.
