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
4. Paste the NVIDIA key, press Test key. Load the model list. Check that the order is
   1 `nvidia/nemotron-3-super-120b-a12b`, 2 `thinkingmachines/inkling-2-small`, 3 Workers AI.
5. Submit a 250-word Task 2 essay. Note whether "Examiner's working" shows live text (thinking streams)
   and which grader marked it (shown on the result). Then switch Nemotron off, grade again, and confirm Inkling marks it.
6. Switch both NVIDIA models off and grade once to confirm Workers AI works, then switch them back on.

## Local dev

`cp .dev.vars.example .dev.vars`, `npm run build`, `npx wrangler pages dev dist --d1 DB=bandmate`.
Turnstile's test keys always pass on localhost. /admin cannot work locally (no Access token).
