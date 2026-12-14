import { json, fail, user, today, getSetting, DEFAULT_LIMITS, type Env } from '../_lib';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const u = await user(request, env);
  if (!u) return fail(401, 'Sign in again.');
  const row = await env.DB.prepare('SELECT human, disabled FROM users WHERE uid=?').bind(u.uid).first<any>();
  const used = (await env.DB.prepare('SELECT n FROM usage WHERE uid=? AND day=?').bind(u.uid, today()).first<any>())?.n || 0;
  const limits = await getSetting(env, 'limits', DEFAULT_LIMITS);
  return json({ email: u.email, verified: u.verified, human: !!row?.human, disabled: !!row?.disabled, used, limit: limits.perUser });
};
