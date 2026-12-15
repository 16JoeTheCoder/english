import { json, fail, account, now, type Env } from '../_lib';

const clip = (s: unknown, n: number) => String(s ?? '').trim().slice(0, n);

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const acc = await account(request, env);
  if (acc instanceof Response) return acc;
  return json((await env.DB.prepare('SELECT * FROM vocab_bank WHERE uid=? ORDER BY mastered ASC, created_at DESC LIMIT 500').bind(acc.u.uid).all()).results);
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const acc = await account(request, env);
  if (acc instanceof Response) return acc;
  const b = await request.json<any>().catch(() => ({}));
  const original = clip(b.original, 400), upgrade = clip(b.upgrade, 400), note = clip(b.note, 600);
  const src = b.source_skill === 'speaking' ? 'speaking' : 'writing';
  if (!upgrade) return fail(400, 'Nothing to save.');
  const dup = await env.DB.prepare('SELECT id FROM vocab_bank WHERE uid=? AND upgrade=? AND original=?').bind(acc.u.uid, upgrade, original).first<any>();
  if (dup) return json({ id: dup.id, duplicate: true });
  const n = (await env.DB.prepare('SELECT COUNT(*) c FROM vocab_bank WHERE uid=?').bind(acc.u.uid).first<any>())?.c || 0;
  if (n >= 2000) return fail(400, 'Your vocabulary bank is full (2,000 entries). Remove a few mastered ones first.');
  const id = crypto.randomUUID();
  await env.DB.prepare('INSERT INTO vocab_bank (id,uid,source_skill,original,upgrade,note,mastered,created_at) VALUES (?,?,?,?,?,?,0,?)')
    .bind(id, acc.u.uid, src, original, upgrade, note, now()).run();
  return json({ id });
};

export const onRequestPatch: PagesFunction<Env> = async ({ request, env }) => {
  const acc = await account(request, env);
  if (acc instanceof Response) return acc;
  const b = await request.json<any>().catch(() => ({}));
  await env.DB.prepare('UPDATE vocab_bank SET mastered=? WHERE id=? AND uid=?').bind(b.mastered ? 1 : 0, String(b.id || ''), acc.u.uid).run();
  return json({ ok: true });
};

export const onRequestDelete: PagesFunction<Env> = async ({ request, env }) => {
  const acc = await account(request, env);
  if (acc instanceof Response) return acc;
  const id = new URL(request.url).searchParams.get('id') || '';
  await env.DB.prepare('DELETE FROM vocab_bank WHERE id=? AND uid=?').bind(id, acc.u.uid).run();
  return json({ ok: true });
};
