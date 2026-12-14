import { createRemoteJWKSet, jwtVerify } from 'jose';

export interface Env {
  DB: D1Database; AI: Ai;
  FIREBASE_PROJECT_ID: string; FIREBASE_API_KEY: string; FIREBASE_AUTH_DOMAIN: string; FIREBASE_APP_ID: string;
  TURNSTILE_SITE_KEY: string; TURNSTILE_SECRET: string; MASTER_KEY: string;
  ACCESS_TEAM_DOMAIN: string; ACCESS_AUD: string; ADMIN_EMAIL: string;
}
export type Ctx = EventContext<Env, string, unknown>;

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
export const fail = (status: number, error: string) => json({ error }, status);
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

// ---- Cloudflare Access (admin) ----
let accessKeys: ReturnType<typeof createRemoteJWKSet> | null = null;
export async function admin(req: Request, env: Env): Promise<boolean> {
  const t = req.headers.get('cf-access-jwt-assertion');
  if (!t || !env.ACCESS_AUD || !env.ACCESS_TEAM_DOMAIN || env.ACCESS_AUD.startsWith('REPLACE')) return false;
  accessKeys ??= createRemoteJWKSet(new URL(`https://${env.ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`));
  try {
    const { payload } = await jwtVerify(t, accessKeys, { issuer: `https://${env.ACCESS_TEAM_DOMAIN}`, audience: env.ACCESS_AUD });
    return !!env.ADMIN_EMAIL && String(payload.email || '').toLowerCase() === env.ADMIN_EMAIL.trim().toLowerCase();
  } catch { return false; }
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

export async function saveKey(env: Env, key: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await masterKey(env), new TextEncoder().encode(key)));
  await setSetting(env, 'nvidia_key', { iv: b64(iv), ct: b64(ct), last4: key.slice(-4), at: now() });
}
export async function loadKey(env: Env): Promise<string | null> {
  const s = await getSetting<{ iv: string; ct: string } | null>(env, 'nvidia_key', null);
  if (!s) return null;
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(s.iv) }, await masterKey(env), unb64(s.ct));
  return new TextDecoder().decode(pt);
}

export type Route = { id: string; on: boolean };
export const WORKERS_AI = 'workers-ai/@cf/openai/gpt-oss-120b';
export const DEFAULT_ROUTES: Route[] = [
  { id: 'nvidia/nemotron-3-super-120b-a12b', on: true },
  { id: 'thinkingmachines/inkling-2-small', on: true },
  { id: WORKERS_AI, on: true },
];
export const DEFAULT_LIMITS = { perUser: 5, global: 150 };
