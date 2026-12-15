import { json, fail, account, type Env } from '../../_lib';

export const onRequestGet: PagesFunction<Env> = async ({ request, env, params }) => {
  const acc = await account(request, env);
  if (acc instanceof Response) return acc;
  const a = await env.DB.prepare('SELECT * FROM skill_attempts WHERE id=? AND uid=?').bind(String(params.id), acc.u.uid).first<any>();
  if (!a) return fail(404, 'Not found.');
  return json({ ...a, answers: JSON.parse(a.answers_json), weak_tags: JSON.parse(a.weak_tags_json) });
};
