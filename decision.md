# Decisions

2026-12-14. Name "Bandmate", no "IELTS" in name or logo (trademark). Site english.josefyang.com.
2026-12-14. Phase 1 is Writing only (Task 1 academic charts, Task 2 essays). Reading, Listening, Speaking guide later.
2026-12-14. Cloudflare Pages + Functions + D1 + Workers AI, Preact + Vite. All free tiers.
2026-12-14. Accounts: Firebase Auth (email+password, Google) on Spark, not Access "Everyone": Access caps free at 50 users and has no passwords.
2026-12-14. Bot check: Turnstile on sign-up and every sign-in, enforced by our own endpoints. Grading requires human=1 and a verified email, so accounts made by calling Firebase directly cannot grade.
2026-12-14. /admin behind Cloudflare Access (one email, 30-day session); the Worker also verifies the Access JWT and the email.
2026-12-14. NVIDIA key lives encrypted (AES-GCM, MASTER_KEY secret) in D1, pasted in /admin, never sent to the browser.
2026-12-14. Graders are an ordered list set in /admin: Nemotron 3 Super, then Inkling 2 Small, then Workers AI gpt-oss-120b. A grader that errors or is silent 25s hands over to the next.
2026-12-14. Workers free plan has 10ms CPU, so the server only pipes the model's stream; the browser parses it and the server validates the final JSON on save.
2026-12-14. Bands are computed in code, never trusted from the model: criteria whole numbers, task = mean rounded to the half, Writing = (T1 + 2xT2)/3. Notes whose quote is not in the essay are dropped.
2026-12-14. Limits: 5 gradings per user per day, 150 site-wide (UTC day, resets 07:00 Jakarta), editable in /admin.
2026-12-16. Look v3 "highlighter": yellow accent (#FFCF33, ink text on it; pen #8A6200 for text), soft paper gradient and dot grid, content capped at --maxw with side gutters.
2026-12-16. Gamification is computed from existing attempt rows (shared/game.ts): XP, 10 levels, 9 badges, 3 weekly quests. No new tables, so it can never drift from the record.
2026-12-16. Grader providers: NVIDIA Build and OpenCode Zen (OpenAI-compatible, key stored encrypted like NVIDIA's). Route ids starting "opencode/" go to Zen; the fallback chain order is unchanged.
2026-12-16. Writing difficulty (admin: auto/easy/standard/hard) picks the prompt pool and adds a feedback-register note to the grader. Bands always use the same descriptors. Auto: under 6 easy, 7+ hard.
2026-12-16. Speaking marking moved out: the app lists verified free AI examiners and keeps the copy-paste examiner prompt and band log. Shadowing, coach and /api/speaking/upgrade removed.
2026-12-16. Installable PWA. The service worker never caches /api or Firebase paths; pages are network-first, hashed assets cache-first.
2026-12-16. Mobile signed-in nav is a bottom bar: Desk, Reading, centre Search (command palette), Writing, More sheet.
