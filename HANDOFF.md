# Bandmate v2 handoff (2026-12-15)
Done: /admin dual auth (CF Access header/cookie or verified Firebase on ADMIN_EMAIL list) + 403 codes/hints; 0002 migration;
APIs me/skills/drafts/vocab/reports/audio/tts/speaking/upgrade/admin; shell (rail, tab bar, Cmd+K, Night Desk, onboarding);
Landing (GSAP/Lenis, free pricing); Desk; Reading (3 tests, highlighter, evidence review, drills); Listening (2 tests,
exam/practice, R2 -> Aura-2 -> browser voice); Speaking (5 tabs); Writing mock, cloud drafts, vocab bank, print; full mock;
admin console. Content validated (node scripts/validate-content.mjs). tsc + build clean.
Audit so far (1440, Paper): fixed huge icons, navigator overflow, stale-state answer loss, blank page when /api/config fails.
Next: audit 390x844 + Night Desk for listening/speaking/history/admin; update DESIGN.md/SETUP.md/decision.md/log.md;
render studio audio: ELEVENLABS_API_KEY=... node scripts/build-listening-audio.mjs --upload.
Dev preview of signed-in screens: npm run dev, localStorage.setItem('bm:preview','1') (dev builds only).
