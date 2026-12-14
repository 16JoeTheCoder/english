import { json, fail, user, type Env } from '../../_lib';

export const onRequestGet: PagesFunction<Env> = async ({ request, env, params }) => {
  const u = await user(request, env);
  if (!u) return fail(401, 'Sign in again.');
  const a = await env.DB.prepare('SELECT * FROM attempts WHERE id=? AND uid=?').bind(params.id, u.uid).first<any>();
  if (!a) return fail(404, 'Not found.');
  const parent = a.parent_id ? await env.DB.prepare('SELECT band FROM attempts WHERE id=? AND uid=?').bind(a.parent_id, u.uid).first<any>() : null;
  return json({ ...a, result: JSON.parse(a.result), parent_band: parent?.band ?? null });
};
