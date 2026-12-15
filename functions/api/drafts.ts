import { json, fail, account, now, type Env } from '../_lib';

const key = (b: any) => ({ task: String(b.task || '').slice(0, 12), pid: String(b.promptId || b.prompt_id || '').slice(0, 40) });

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const acc = await account(request, env);
  if (acc instanceof Response) return acc;
  const sp = new URL(request.url).searchParams, { task, pid } = key({ task: sp.get('task'), promptId: sp.get('promptId') });
  if (task && pid) return json(await env.DB.prepare('SELECT task,prompt_id,essay,updated_at FROM drafts WHERE uid=? AND task=? AND prompt_id=?').bind(acc.u.uid, task, pid).first() ?? null);
  return json((await env.DB.prepare('SELECT task,prompt_id,substr(essay,1,160) preview,updated_at FROM drafts WHERE uid=? ORDER BY updated_at DESC LIMIT 20').bind(acc.u.uid).all()).results);
};

const save: PagesFunction<Env> = async ({ request, env }) => {
  const acc = await account(request, env);
  if (acc instanceof Response) return acc;
  const b = await request.json<any>().catch(() => ({}));
  const { task, pid } = key(b), essay = String(b.essay ?? '');
  if (!task || !pid) return fail(400, 'Missing task or prompt.');
  if (essay.length > 12_000) return fail(400, 'Draft is too long.');
  const t = Number(b.updatedAt) || now();
  // Last write wins, but never let an older device overwrite a newer draft.
  await env.DB.prepare(`INSERT INTO drafts (uid,task,prompt_id,essay,updated_at) VALUES (?,?,?,?,?)
    ON CONFLICT(uid,task,prompt_id) DO UPDATE SET essay=excluded.essay, updated_at=excluded.updated_at WHERE excluded.updated_at >= drafts.updated_at`)
    .bind(acc.u.uid, task, pid, essay, t).run();
  return json({ ok: true, updatedAt: t });
};
export const onRequestPut = save;
export const onRequestPost = save;

export const onRequestDelete: PagesFunction<Env> = async ({ request, env }) => {
  const acc = await account(request, env);
  if (acc instanceof Response) return acc;
  const sp = new URL(request.url).searchParams, { task, pid } = key({ task: sp.get('task'), promptId: sp.get('promptId') });
  await env.DB.prepare('DELETE FROM drafts WHERE uid=? AND task=? AND prompt_id=?').bind(acc.u.uid, task, pid).run();
  return json({ ok: true });
};
