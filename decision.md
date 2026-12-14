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
