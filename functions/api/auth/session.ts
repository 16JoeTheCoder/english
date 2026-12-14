import { json, fail, human, user, now, type Env } from '../../_lib';

// Called after every sign-in (email or Google) with a fresh Turnstile token.
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const u = await user(request, env);
  if (!u) return fail(401, 'Sign in again.');
  const b = await request.json<any>().catch(() => ({}));
  if (!(await human(b.turnstile, request, env))) return fail(403, 'The bot check failed. Try again.');
  const t = now();
  await env.DB.prepare(`INSERT INTO users (uid,email,provider,human,created_at,last_seen) VALUES (?,?,?,1,?,?)
    ON CONFLICT(uid) DO UPDATE SET human=1, last_seen=excluded.last_seen, email=excluded.email`).bind(u.uid, u.email, u.provider, t, t).run();
  return json({ ok: true });
};
