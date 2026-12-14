import { json, fail, human, now, type Env } from '../../_lib';

// Email sign-up goes through here so Turnstile is checked before the account exists.
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const b = await request.json<any>().catch(() => ({}));
  const email = String(b.email || '').trim().toLowerCase(), password = String(b.password || '');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || password.length < 8 || password.length > 128) return fail(400, 'Use a real email and a password of at least 8 characters.');
  if (!(await human(b.turnstile, request, env))) return fail(403, 'The bot check failed. Try again.');
  const gi = (path: string, body: object) => fetch(`https://identitytoolkit.googleapis.com/v1/${path}?key=${env.FIREBASE_API_KEY}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  }).then(r => r.json<any>());
  const r = await gi('accounts:signUp', { email, password, returnSecureToken: true });
  if (r.error) return fail(r.error.message === 'EMAIL_EXISTS' ? 409 : 400, r.error.message === 'EMAIL_EXISTS' ? 'That email already has an account. Sign in instead.' : 'Sign-up failed: ' + r.error.message);
  await gi('accounts:sendOobCode', { requestType: 'VERIFY_EMAIL', idToken: r.idToken });
  const t = now();
  await env.DB.prepare('INSERT OR IGNORE INTO users (uid,email,provider,human,created_at,last_seen) VALUES (?,?,?,1,?,?)').bind(r.localId, email, 'password', t, t).run();
  return json({ ok: true });
};
