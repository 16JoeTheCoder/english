import { createRemoteJWKSet, jwtVerify } from 'jose';

export interface Env {
  DB: D1Database; AI: Ai; AUDIO?: R2Bucket;
  FIREBASE_PROJECT_ID: string; FIREBASE_API_KEY: string; FIREBASE_AUTH_DOMAIN: string; FIREBASE_APP_ID: string;
  TURNSTILE_SITE_KEY: string; TURNSTILE_SECRET: string; MASTER_KEY: string;
  ACCESS_TEAM_DOMAIN: string; ACCESS_AUD: string; ADMIN_EMAIL: string;
}
export type Ctx = EventContext<Env, string, unknown>;

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
export const fail = (status: number, error: string, extra?: Record<string, unknown>) => json({ error, ...extra }, status);
export const now = () => Date.now();
export const today = () => new Date().toISOString().slice(0, 10);

// ---- Firebase ID tokens (users) ----
const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));
const MONTH = 30 * 24 * 3600;
export type User = { uid: string; email: string; verified: boolean; provider: string };

export async function user(req: Request, env: Env): Promise<User | null> {
  const t = req.headers.get('authorization')?.replace(/^Bearer /, '');
  if (!t) return null;
  try {
    const { payload: p } = await jwtVerify(t, googleKeys, {
      issuer: `https://securetoken.google.com/${env.FIREBASE_PROJECT_ID}`, audience: env.FIREBASE_PROJECT_ID,
    });
    // 30-day ceiling on a sign-in, whatever the browser kept.
    if (!p.sub || typeof p.auth_time !== 'number' || Date.now() / 1000 - p.auth_time > MONTH) return null;
    const fb = (p as any).firebase || {};
    return { uid: p.sub, email: String(p.email || ''), verified: !!p.email_verified, provider: String(fb.sign_in_provider || 'password') };
  } catch { return null; }
}

// ---- Admin: Cloudflare Access JWT, or a verified Firebase token on the ADMIN_EMAIL list ----
export type AdminCode = 'NO_CREDENTIALS' | 'ACCESS_ENV_PLACEHOLDER' | 'ACCESS_JWT_INVALID' | 'EMAIL_NOT_ALLOWED' | 'FIREBASE_EMAIL_UNVERIFIED' | 'ADMIN_EMAIL_UNSET';
export type AdminResult = { ok: true; email: string; via: 'cf-access' | 'firebase-admin' } | { ok: false; code: AdminCode; hint: string };

const HINTS: Record<AdminCode, string> = {
  NO_CREDENTIALS: 'No Cloudflare Access token and no signed-in account reached the server. Sign in with an admin account, or add english.josefyang.com/api/admin to the Access application.',
  ACCESS_ENV_PLACEHOLDER: 'ACCESS_AUD or ACCESS_TEAM_DOMAIN is unset or still a placeholder, and no admin Firebase sign-in was sent.',
  ACCESS_JWT_INVALID: 'The Cloudflare Access token did not verify. Check ACCESS_AUD matches the Access app AUD tag and ACCESS_TEAM_DOMAIN is <team>.cloudflareaccess.com.',
  EMAIL_NOT_ALLOWED: 'You are signed in, but this email is not on the ADMIN_EMAIL list.',
  FIREBASE_EMAIL_UNVERIFIED: 'Verify this email address first. Unverified accounts cannot open admin.',
  ADMIN_EMAIL_UNSET: 'The ADMIN_EMAIL secret is not set on the Pages project.',
};
const deny = (code: AdminCode): AdminResult => ({ ok: false, code, hint: HINTS[code] });
export const adminEmails = (env: Env) => String(env.ADMIN_EMAIL || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
export const isAdminEmail = (env: Env, email: string) => !!email && adminEmails(env).includes(email.trim().toLowerCase());
const placeholder = (v?: string) => !v || /^REPLACE/i.test(v.trim());
export const teamDomain = (v: string) => String(v || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
export const accessConfigured = (env: Env) => !placeholder(env.ACCESS_AUD) && !placeholder(env.ACCESS_TEAM_DOMAIN);

const accessKeys = new Map<string, ReturnType<typeof createRemoteJWKSet>>();
function cookie(req: Request, name: string) {
  const m = (req.headers.get('cookie') || '').match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : null;
}

export async function verifyAdmin(req: Request, env: Env): Promise<AdminResult> {
  if (!adminEmails(env).length) return deny('ADMIN_EMAIL_UNSET');
  const cfTok = req.headers.get('cf-access-jwt-assertion') || cookie(req, 'CF_Authorization');
  let accessFail: AdminCode | null = null;
  // Path A: Cloudflare Access.
  if (cfTok && accessConfigured(env)) {
    const dom = teamDomain(env.ACCESS_TEAM_DOMAIN);
    let keys = accessKeys.get(dom);
    if (!keys) { keys = createRemoteJWKSet(new URL(`https://${dom}/cdn-cgi/access/certs`)); accessKeys.set(dom, keys); }
    try {
      const { payload } = await jwtVerify(cfTok, keys, { issuer: `https://${dom}`, audience: env.ACCESS_AUD.trim() });
      const email = String(payload.email || '');
      if (isAdminEmail(env, email)) return { ok: true, email, via: 'cf-access' };
      accessFail = 'EMAIL_NOT_ALLOWED';
    } catch { accessFail = 'ACCESS_JWT_INVALID'; }
  } else if (cfTok) accessFail = 'ACCESS_ENV_PLACEHOLDER';
  // Path B: verified Firebase account on the admin list.
  if (req.headers.get('authorization')) {
    const u = await user(req, env);
    if (u) {
      if (!isAdminEmail(env, u.email)) return deny('EMAIL_NOT_ALLOWED');
      if (!u.verified) return deny('FIREBASE_EMAIL_UNVERIFIED');
      return { ok: true, email: u.email, via: 'firebase-admin' };
    }
  }
  if (accessFail) return deny(accessFail);
  if (req.headers.get('authorization')) return { ok: false, code: 'NO_CREDENTIALS', hint: 'Your Bandmate sign-in was sent but rejected (expired or from another project). Sign out and sign in again.' };
  return deny(accessConfigured(env) ? 'NO_CREDENTIALS' : 'ACCESS_ENV_PLACEHOLDER');
}

// ---- Turnstile ----
export async function human(token: unknown, req: Request, env: Env) {
  if (typeof token !== 'string' || !token) return false;
  const body = new FormData();
  body.append('secret', env.TURNSTILE_SECRET); body.append('response', token);
  const ip = req.headers.get('cf-connecting-ip'); if (ip) body.append('remoteip', ip);
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
  return ((await r.json()) as any).success === true;
}

// ---- Settings + encrypted NVIDIA key ----
export async function getSetting<T>(env: Env, k: string, dflt: T): Promise<T> {
  const r = await env.DB.prepare('SELECT v FROM settings WHERE k=?').bind(k).first<{ v: string }>();
  return r ? JSON.parse(r.v) : dflt;
}
export const setSetting = (env: Env, k: string, v: unknown) =>
  env.DB.prepare('INSERT INTO settings (k,v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').bind(k, JSON.stringify(v)).run();

const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const masterKey = (env: Env) => crypto.subtle.importKey('raw', unb64(env.MASTER_KEY), 'AES-GCM', false, ['encrypt', 'decrypt']);

export type KeyName = 'nvidia_key' | 'opencode_key';
export async function saveKey(env: Env, key: string, name: KeyName = 'nvidia_key') {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await masterKey(env), new TextEncoder().encode(key)));
  await setSetting(env, name, { iv: b64(iv), ct: b64(ct), last4: key.slice(-4), at: now() });
}
export async function loadKey(env: Env, name: KeyName = 'nvidia_key'): Promise<string | null> {
  const s = await getSetting<{ iv: string; ct: string } | null>(env, name, null);
  if (!s) return null;
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(s.iv) }, await masterKey(env), unb64(s.ct));
  return new TextDecoder().decode(pt);
}

export type Route = { id: string; on: boolean };
export const WORKERS_AI = 'workers-ai/@cf/openai/gpt-oss-120b';
export const DEFAULT_ROUTES: Route[] = [
  { id: 'thinkingmachines/inkling-2-small', on: true },
  { id: 'nvidia/nemotron-3.5-lightning-30b-a3b', on: true },
  { id: 'qwen/qwen4-35b-a3b', on: true },
  { id: 'nvidia/nemotron-3.5-super-vl-120b-a12b', on: true },
  { id: 'minimaxai/minimax-m3.1-flash', on: true },
  { id: WORKERS_AI, on: true },
];
/** Models NVIDIA has retired, mapped to their successor so an old saved chain keeps working. */
const RETIRED: Record<string, string> = { 'nvidia/nemotron-3-super-120b-a12b': 'nvidia/nemotron-3.5-super-vl-120b-a12b' };
export async function getRoutes(env: Env) {
  const seen = new Set<string>();
  return (await getSetting<Route[]>(env, 'routes', DEFAULT_ROUTES))
    .map(r => ({ ...r, id: RETIRED[r.id] || r.id })).filter(r => !seen.has(r.id) && !!seen.add(r.id));
}
// ---- Upstream providers: route ids starting "opencode/" go to OpenCode Go, everything else (except Workers AI) to NVIDIA ----
export const NVIDIA_BASE = 'https://integrate.api.nvidia.com/v1';
export const OPENCODE_BASE = 'https://opencode.ai/zen/go/v1';
export const isOpenCode = (id: string) => id.startsWith('opencode/');
/** The saved OpenCode base, ignoring the old Zen address from phase 2. */
export const opencodeBase = async (env: Env) => {
  const b = await getSetting<string>(env, 'opencode_base', OPENCODE_BASE);
  return (/\/inference\//.test(b) ? OPENCODE_BASE : b).replace(/\/$/, '');
};
/** Resolve a route to its chat endpoint, key and model name. Keys are cached per call site via the passed map. */
export async function upstream(env: Env, id: string, cache: Map<string, string | null> = new Map()) {
  const oc = isOpenCode(id), name: KeyName = oc ? 'opencode_key' : 'nvidia_key';
  if (!cache.has(name)) cache.set(name, await loadKey(env, name).catch(() => null));
  const base = oc ? await opencodeBase(env) : NVIDIA_BASE;
  return { url: `${base}/chat/completions`, key: cache.get(name)!, model: oc ? id.slice(9) : id, label: oc ? 'OpenCode' : 'NVIDIA' };
}
/** Chat request body for grading-style calls: thinking off or low, JSON mode where the model has it.
 * plain=true drops the extras, for a model that rejects them with a 400. */
export function chatBody(id: string, model: string, messages: unknown[], o: { stream?: boolean; plain?: boolean; maxTokens?: number } = {}) {
  const b: Record<string, unknown> = { model, messages, stream: !!o.stream, temperature: 0.2, max_tokens: o.maxTokens ?? 4096 };
  if (o.plain) return b;
  if (isOpenCode(id)) b.reasoning_effort = 'low';
  else if (/nemotron|qwen/i.test(id)) { b.chat_template_kwargs = { enable_thinking: false }; b.response_format = { type: 'json_object' }; }
  else if (/inkling/i.test(id)) { b.reasoning_effort = 'none'; b.response_format = { type: 'json_object' }; }
  else b.reasoning_effort = 'low';
  return b;
}
/** POST a chat body; on 400/422 (a model that rejects an extra field) retry once with the plain body. */
export async function chatFetch(ep: { url: string; key: string }, id: string, model: string, messages: unknown[], o: { stream?: boolean; maxTokens?: number; signal?: AbortSignal } = {}) {
  const go = (plain: boolean) => fetch(ep.url, { method: 'POST', signal: o.signal,
    headers: { authorization: `Bearer ${ep.key}`, 'content-type': 'application/json', ...(o.stream ? { accept: 'text/event-stream' } : {}) },
    body: JSON.stringify(chatBody(id, model, messages, { ...o, plain })) });
  const r = await go(false);
  return r.status === 400 || r.status === 422 ? go(true) : r;
}

// ---- Resume ticket: lets the browser move a grading to the next model without spending another marking ----
const hmacKey = (env: Env) => crypto.subtle.importKey('raw', unb64(env.MASTER_KEY), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
const sig = async (env: Env, msg: string) => b64(new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey(env), new TextEncoder().encode(msg)))).replace(/[+/=]/g, '');
export async function ticket(env: Env, uid: string) { const exp = now() + 15 * 60_000; return `${exp}.${await sig(env, `${uid}.${exp}`)}`; }
export async function ticketOk(env: Env, uid: string, t: unknown) {
  const [exp, s] = String(t || '').split('.');
  return Number(exp) > now() && !!s && s === await sig(env, `${uid}.${exp}`);
}
export type Limits = { free: number; pro: number; global: number; tts: number };
export const DEFAULT_LIMITS: Limits = { free: 5, pro: 25, global: 150, tts: 400 };
/** Older settings stored { perUser, global }; read either shape. */
export async function getLimits(env: Env): Promise<Limits> {
  const s = await getSetting<any>(env, 'limits', DEFAULT_LIMITS);
  return { free: s.free ?? s.perUser ?? DEFAULT_LIMITS.free, pro: s.pro ?? DEFAULT_LIMITS.pro, global: s.global ?? DEFAULT_LIMITS.global, tts: s.tts ?? DEFAULT_LIMITS.tts };
}

// ---- Account gate shared by every signed-in endpoint ----
export type Row = { uid: string; email: string; human: number; disabled: number; plan: string; custom_limit: number | null;
  target_band: number; exam_date: string | null; streak_days: number; streak_last_day: string | null; streak_freeze_week: string | null;
  theme: string; onboarded: number; weakest_skill: string | null };
export async function account(req: Request, env: Env, opts: { verified?: boolean } = {}): Promise<{ u: User; row: Row } | Response> {
  const u = await user(req, env);
  if (!u) return fail(401, 'Sign in again.');
  const row = await env.DB.prepare('SELECT * FROM users WHERE uid=?').bind(u.uid).first<Row>();
  if (!row?.human) return fail(403, 'Finish the bot check by signing in again.');
  if (row.disabled) return fail(403, 'This account is paused.');
  if (opts.verified && !u.verified) return fail(403, 'Verify your email first. The link is in your inbox.');
  return { u, row };
}

/** Daily marking quota (writing grades and speaking upgrades share it). Returns an error Response or null after counting one use. */
export async function consume(env: Env, row: Row): Promise<Response | null> {
  const limits = await getLimits(env), day = today();
  const cap = row.custom_limit ?? (row.plan === 'pro' ? limits.pro : limits.free);
  const mine = (await env.DB.prepare('SELECT n FROM usage WHERE uid=? AND day=?').bind(row.uid, day).first<any>())?.n || 0;
  if (mine >= cap) return fail(429, `You've used today's ${cap} markings. They reset at 07:00 Jakarta time.`);
  const all = (await env.DB.prepare('SELECT SUM(n) s FROM usage WHERE day=?').bind(day).first<any>())?.s || 0;
  if (all >= limits.global) return fail(429, 'The site has reached its marking limit for today. Try again tomorrow.');
  await env.DB.prepare('INSERT INTO usage (uid,day,n) VALUES (?,?,1) ON CONFLICT(uid,day) DO UPDATE SET n=n+1').bind(row.uid, day).run();
  return null;
}
export const refund = (env: Env, uid: string) => env.DB.prepare('UPDATE usage SET n=MAX(n-1,0) WHERE uid=? AND day=?').bind(uid, today()).run();
export async function quota(env: Env, row: Row) {
  const limits = await getLimits(env);
  const used = (await env.DB.prepare('SELECT n FROM usage WHERE uid=? AND day=?').bind(row.uid, today()).first<any>())?.n || 0;
  return { used, limit: row.custom_limit ?? (row.plan === 'pro' ? limits.pro : limits.free) };
}

// ---- Streak: one practice a day keeps it; one missed day a week is forgiven ----
const dayOff = (d: string, n: number) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export function isoWeek(d: string) {
  const t = new Date(d + 'T00:00:00Z'); const day = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - day + 3);
  const y = t.getUTCFullYear(), w = 1 + Math.round((t.getTime() - Date.UTC(y, 0, 4)) / 6048e5 - (((new Date(Date.UTC(y, 0, 4)).getUTCDay() + 6) % 7) - 3) / 7);
  return `${y}-W${String(w).padStart(2, '0')}`;
}
export async function bumpStreak(env: Env, uid: string) {
  const r = await env.DB.prepare('SELECT streak_days,streak_last_day,streak_freeze_week FROM users WHERE uid=?').bind(uid).first<any>();
  if (!r) return;
  const d = today(), last = r.streak_last_day as string | null;
  if (last === d) return;
  let days = 1, freeze = r.streak_freeze_week;
  if (last === dayOff(d, -1)) days = r.streak_days + 1;
  else if (last === dayOff(d, -2) && freeze !== isoWeek(d)) { days = r.streak_days + 1; freeze = isoWeek(d); }
  await env.DB.prepare('UPDATE users SET streak_days=?, streak_last_day=?, streak_freeze_week=? WHERE uid=?').bind(days, d, freeze, uid).run();
}
/** Streak as the user sees it today: broken streaks read 0 until the next practice. */
export function liveStreak(row: Pick<Row, 'streak_days' | 'streak_last_day' | 'streak_freeze_week'>) {
  const d = today(), last = row.streak_last_day;
  if (!last) return 0;
  if (last === d || last === dayOff(d, -1)) return row.streak_days;
  if (last === dayOff(d, -2) && row.streak_freeze_week !== isoWeek(d)) return row.streak_days;
  return 0;
}

// ---- Weak spots: a miss resets the clear streak; three drills at 90%+ retire the tag ----
export async function touchWeak(env: Env, uid: string, skill: string, tallies: { tag: string; right: number; total: number }[], drill: boolean) {
  const t = now();
  for (const x of tallies.slice(0, 12)) {
    if (!/^[\w-]{1,40}$/.test(x.tag) || !(x.total > 0)) continue;
    const rate = x.right / x.total, miss = x.total - x.right;
    const cleared = drill && rate >= 0.9;
    await env.DB.prepare(`INSERT INTO weak_spots (uid,skill,tag,misses,clear_streak,retired,updated_at) VALUES (?,?,?,?,?,0,?)
      ON CONFLICT(uid,skill,tag) DO UPDATE SET misses=misses+excluded.misses,
        clear_streak=CASE WHEN ? THEN clear_streak+1 WHEN ? THEN 0 ELSE clear_streak END,
        retired=CASE WHEN ? AND clear_streak+1>=3 THEN 1 WHEN ? THEN 0 ELSE retired END, updated_at=excluded.updated_at`)
      .bind(uid, skill, x.tag, miss, cleared ? 1 : 0, t, cleared ? 1 : 0, rate < 0.9 ? 1 : 0, cleared ? 1 : 0, rate < 0.75 ? 1 : 0).run();
  }
}

// ---- Non-streaming call through the grader chain (speaking upgrades, admin tests) ----
/** only: try just these route ids. A grading-style call (bench) passes a longer timeout and gets the raw text back too. */
export async function complete(env: Env, messages: { role: string; content: string }[], maxTokens = 3000, only?: string[], timeoutMs = 60_000, uncut = false): Promise<{ text: string; route: string; raw: string } | null> {
  const routes = only ? only.map(id => ({ id, on: true })) : (await getRoutes(env)).filter(r => r.on);
  const keys = new Map<string, string | null>();
  for (const r of routes) {
    const t0 = now();
    try {
      let text = '';
      if (r.id === WORKERS_AI) {
        const res: any = await env.AI.run('@cf/openai/gpt-oss-120b' as any, { messages, max_tokens: maxTokens, temperature: 0.2 } as any);
        text = res?.response ?? res?.choices?.[0]?.message?.content ?? res?.output?.flatMap?.((o: any) => o?.content || []).map((c: any) => c?.text || '').join('') ?? '';
      } else {
        const u = await upstream(env, r.id, keys);
        if (!u.key) throw new Error(`no ${u.label} key set in /admin`);
        const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), timeoutMs);
        const up = await chatFetch({ url: u.url, key: u.key }, r.id, u.model, messages, { maxTokens, signal: ctl.signal });
        clearTimeout(timer);
        if (!up.ok) throw new Error(`HTTP ${up.status} ${(await up.text().catch(() => '')).slice(0, 120)}`);
        text = (await up.json<any>())?.choices?.[0]?.message?.content || '';
      }
      const raw = String(text);
      text = raw.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
      if (!text && !uncut) throw new Error('empty answer');
      await logRoute(env, 'system', r.id, true, undefined, now() - t0);
      return { text, route: r.id, raw };
    } catch (e: any) {
      await logRoute(env, 'system', r.id, false, String(e?.name === 'AbortError' ? 'timeout' : e?.message || e).slice(0, 200), now() - t0);
    }
  }
  return null;
}
export const logRoute = (env: Env, uid: string, route: string, ok: boolean, error?: string, ms?: number) =>
  env.DB.prepare('INSERT INTO grade_log (uid,route,ok,error,created_at,ms) VALUES (?,?,?,?,?,?)').bind(uid, route, ok ? 1 : 0, error || null, now(), ms ?? null).run();

/** Pull the first JSON object out of a model reply. */
export function firstJson(raw: string): any {
  const a = raw.indexOf('{'), b = raw.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(raw.slice(a, b + 1)); } catch { return null; }
}
