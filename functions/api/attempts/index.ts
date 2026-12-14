import { json, fail, user, now, type Env } from '../../_lib';
import { check } from '../../../shared/grade';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const u = await user(request, env);
  if (!u) return fail(401, 'Sign in again.');
  const { results } = await env.DB.prepare('SELECT id,task,prompt_id,band,route,parent_id,created_at FROM attempts WHERE uid=? ORDER BY created_at DESC LIMIT 200').bind(u.uid).all();
  return json(results);
};

// The browser sends the model's raw answer; the server checks it before saving.
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const u = await user(request, env);
  if (!u) return fail(401, 'Sign in again.');
  const b = await request.json<any>().catch(() => ({}));
  const task = b.task === 'T1' ? 'T1' : 'T2', essay = String(b.essay || '');
  const res = check(String(b.raw || ''), task, essay);
  if (!res) return fail(422, 'The examiner returned an unreadable answer.');
  const id = crypto.randomUUID();
  await env.DB.prepare('INSERT INTO attempts (id,uid,task,prompt_id,essay,result,band,route,ms,parent_id,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
    .bind(id, u.uid, task, String(b.promptId || ''), essay, JSON.stringify(res), res.band, String(b.route || '?').slice(0, 120), Number(b.ms) || null, b.parentId || null, now()).run();
  return json({ id });
};
