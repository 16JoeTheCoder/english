# Bandmate handoff (2026-12-16)
Phase 2 merged: yellow v3 look, long GSAP/Lenis landing, gamified Desk (shared/game.ts) with band chart, 5 reading tests,
56 writing prompts with levels, OpenCode Zen provider, writing difficulty, Speaking AI examiners tab, faster listening,
installable PWA, mobile bottom bar. Deploy steps: SETUP.md section 4. Decisions: decision.md.
Phase 3 merged: grader v2 (thinking off, JSON repair, browser per-model budget + resume ticket, new NVIDIA defaults,
OpenCode Go), /admin Band benchmark (migration 0003), Desk continue-session box, writing layout with planning pad.
Deploy steps: SETUP.md section 5. Grader logic: functions/api/grade.ts, src/lib/mark.ts, shared/grade.ts.
Open: render studio listening audio (ELEVENLABS_API_KEY=... node scripts/build-listening-audio.mjs --upload).
Dev preview of signed-in screens: npm run dev, localStorage.setItem('bm:preview','1') (dev builds only).
