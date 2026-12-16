# Setup and deploy

Written for a deployment agent that holds Cloudflare and Firebase credentials. Run every command
in the repo root (16JoeTheCoder/english) on the machine where those credentials live, unless a step says otherwise.

Assumed accounts. Firebase: Google account josefyang.official@gmail.com, project `bandmate-english`, Spark plan.
Cloudflare: the account that owns the josefyang.com zone. Site: https://english.josefyang.com.

## 1. Firebase (Auth only, no Hosting, no Firestore)

1. Create the project: `firebase projects:create bandmate-english --display-name "Bandmate"`.
   If the id is taken, use `bandmate-english-<4 random chars>` and put that id in `FIREBASE_PROJECT_ID`
   and `FIREBASE_AUTH_DOMAIN` (`<id>.firebaseapp.com`) in wrangler.toml.
2. Add a web app: `firebase apps:create WEB bandmate-web --project bandmate-english`, then
   `firebase apps:sdkconfig WEB <appId> --project bandmate-english`. Copy `apiKey` to `FIREBASE_API_KEY`
   and `appId` to `FIREBASE_APP_ID` in wrangler.toml. These are public values; committing them is fine.
3. Turn on Authentication and the Email/Password provider through the Identity Toolkit admin API
   (token from `gcloud auth print-access-token` as the owner account):
   - `POST https://identitytoolkit.googleapis.com/v2/projects/bandmate-english/identityPlatform:initializeAuth` (skip if already on)
   - `PATCH https://identitytoolkit.googleapis.com/admin/v2/projects/bandmate-english/config?updateMask=signIn.email.enabled,signIn.email.passwordRequired,authorizedDomains`
     with `{"signIn":{"email":{"enabled":true,"passwordRequired":true}},"authorizedDomains":["localhost","bandmate-english.firebaseapp.com","bandmate-english.web.app","english.josefyang.com"]}`
     (add `x-goog-user-project: bandmate-english` header).
4. Google sign-in needs an OAuth client that only the console creates cleanly. Try
   `PATCH .../config/defaultSupportedIdpConfigs/google.com` if a web OAuth client already exists. Otherwise this is
   the one manual click, done by Josef: Firebase console > bandmate-english > Authentication > Sign-in method >
   Google > Enable > pick support email > Save.
5. Optional: Authentication > Templates > set the sender name of the verification email to "Bandmate".

## 2. Cloudflare

1. D1: `npx wrangler d1 create bandmate`, paste the id into `database_id` in wrangler.toml, then
   `npm run db:migrate`.
2. Turnstile: create a Managed widget for `english.josefyang.com` and `localhost`
   (`POST /accounts/{account_id}/challenges/widgets`). Site key goes in `TURNSTILE_SITE_KEY` in wrangler.toml.
3. Pages project: `npx wrangler pages project create bandmate --production-branch main`.
4. Secrets (the values never go in git):
   - `npx wrangler pages secret put TURNSTILE_SECRET --project-name bandmate` (Turnstile secret)
   - `npx wrangler pages secret put MASTER_KEY --project-name bandmate` (value from `openssl rand -base64 32`;
     keep it, losing it means pasting the NVIDIA key again)
   - `npx wrangler pages secret put ADMIN_EMAIL --project-name bandmate` (the email Josef signs in to /admin with)
5. Access (Zero Trust > Access > Applications > Self-hosted, or the API):
   name "Bandmate admin", destinations `english.josefyang.com/admin` and `english.josefyang.com/api/admin`,
   session duration 720h (30 days), one policy Allow > Emails > the ADMIN_EMAIL address, login method One-time PIN.
   Put the app's AUD tag in `ACCESS_AUD` and `<team>.cloudflareaccess.com` in `ACCESS_TEAM_DOMAIN` in wrangler.toml.
6. Build and deploy: `npm ci && npm run build && npx wrangler pages deploy dist --project-name bandmate --branch main`.
7. Custom domain: add `english.josefyang.com` to the Pages project (Custom domains), which creates the CNAME.

## 3. Smoke test (report each result)

1. Open https://english.josefyang.com, create an account with email, confirm the verification email arrives, verify.
2. Sign in with Google.
3. Open /admin: Access should ask for a one-time PIN, then the admin page loads.
4. Paste the NVIDIA key, press Test key. Load the model list. Check that the order matches the recommended
   order in section 5.
5. Submit a 250-word Task 2 essay and note which grader marked it (shown on the result). Then switch that model off,
   grade again, and confirm the next one marks it.
6. Switch both NVIDIA models off and grade once to confirm Workers AI works, then switch them back on.

## 4. Phase 2 update (2026-12-16)

No new D1 migrations: make sure `0001` and `0002` are applied (`npm run db:migrate` is idempotent). New settings
(`opencode_key`, `opencode_base`, `writing_difficulty`) are created at runtime from /admin. No new secrets.

1. Build and deploy as in step 2.6. `public/_headers` serves `/sw.js` with `no-cache`; keep it.
2. OpenCode (optional): in /admin > Model providers > OpenCode Zen, paste a key from opencode.ai/auth (Zen needs a
   credit balance), press Test key, then add an `opencode/...` model to the grader order. The key is stored AES-GCM
   encrypted with MASTER_KEY, like the NVIDIA key.
3. `/api/speaking/upgrade` was removed; nothing else calls it.

Smoke test (report each):
1. `GET /api/me` signed in returns `counts`, `history` and `writing_level`.
2. /admin: switch Writing difficulty to Easy, open /write/2 and see "Easier"; set it back to Auto.
3. /admin: Test the whole chain passes with the current order.
4. Desk shows level, XP, quests, badges and the band history chart.
5. /speaking?tab=examiners lists the four free tools; Copy examiner prompt works.
6. Listening Part 1 starts audio within about a second of pressing play.
7. `/manifest.webmanifest`, `/sw.js` and `/icons/icon-192.png` return 200; Chrome on Android offers Install;
   on a phone the signed-in bottom bar shows Search in the centre.

## 5. Phase 3 update (2026-12-16)

One new D1 migration, `0003_bench.sql` (benchmark tables). No new secrets. Firebase is unchanged.

1. `npm ci`, then `npm run db:migrate` (applies 0003 to the remote `bandmate` D1; idempotent).
2. Build and deploy as in step 2.6.
3. /admin > Graders & limits: press **Use recommended order**, then **Save order**. Recommended: Inkling 2 Small,
   Nemotron 3.5 Lightning, Qwen 4, Nemotron 3.5 Super VL, MiniMax M3.1 Flash, Workers AI. A saved chain that still
   holds the retired `nvidia/nemotron-3-super-120b-a12b` is mapped to Nemotron 3.5 Super VL automatically.
4. OpenCode Go (optional): /admin > Model providers > OpenCode Go, paste the Go plan API key, keep the base URL
   `https://opencode.ai/zen/go/v1` (an old Zen URL saved in phase 2 is ignored), switch the picker to OpenCode, focus
   the Add box to load the live model list, add models, put them in the order you want, Save order.

Smoke test (report each):
1. `/admin` > Test the whole chain passes.
2. Submit a 250-word Task 2 essay: the marking screen names the model, and the result arrives in under about a minute.
3. /admin > Band benchmark: save one sample, Run it against one model; a band, the difference and the time appear,
   and clicking the band shows the raw answer.
4. Start a Task 2 draft, go to the Desk in a new tab: the centred "Continue where you left off?" box lists it.
5. /write/2 shows the task on top, the answer box below, and the planning pad on the left (toggle in the top bar).

## Local dev

`cp .dev.vars.example .dev.vars`, `npm run build`, `npx wrangler pages dev dist --d1 DB=bandmate`.
Turnstile's test keys always pass on localhost. /admin cannot work locally (no Access token).
