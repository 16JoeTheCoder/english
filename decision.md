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
2026-12-16. Grader v2: short firm prompt; thinking off (Nemotron/Qwen enable_thinking false, Inkling reasoning_effort none, others low) and JSON mode where supported, retried plain on a 400. Paragraphs are split from blank lines in code, sentence numbers computed in code.
2026-12-16. Each model gets a budget in the browser (25 s stall, 100 s total, about 9k characters of reasoning with no answer, unreadable JSON); then the browser asks /api/grade for the next model with a signed resume ticket (HMAC of uid+expiry, 15 min) so it costs no second marking. Replaces the old whole-grade retry.
2026-12-16. Default chain: Inkling 2 Small, Nemotron 3.5 Lightning, Qwen 4, Nemotron 3.5 Super VL, MiniMax M3.1 Flash, Workers AI. Nemotron 3 Super was retired from NVIDIA's catalog and is remapped.
2026-12-16. OpenCode moved from Zen to the Go plan (base https://opencode.ai/zen/go/v1); model list comes live from its /models so truncated names in the UI don't matter. NVIDIA and OpenCode share one priority list.
2026-12-16. Band benchmark in /admin stores samples and runs in D1 (0003). Runs go one model at a time with the real grader prompt, two in parallel from the browser.
2026-12-16. Unfinished sessions live in localStorage (bm:sessions, newest 4). Entries are validated against the saved work when read, so finished work drops out without every page having to clear it.
2026-12-16. Writing layout: task on top, answer below, planning pad on the left. The pad stays on the device and is never sent.
