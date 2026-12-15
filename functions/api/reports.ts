import { json, fail, account, now, type Env } from '../_lib';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const acc = await account(request, env);
  if (acc instanceof Response) return acc;
  const b = await request.json<any>().catch(() => ({}));
  const skill = b.skill === 'listening' ? 'listening' : 'reading';
  const contentId = String(b.contentId || '').slice(0, 80), n = Number(b.questionNo) | 0, reason = String(b.reason || '').trim().slice(0, 1000);
  if (!contentId || n < 1 || n > 40 || reason.length < 4) return fail(400, 'Say which question and what is wrong with it.');
  const recent = (await env.DB.prepare('SELECT COUNT(*) c FROM question_reports WHERE uid=? AND created_at>?').bind(acc.u.uid, now() - 864e5).first<any>())?.c || 0;
  if (recent >= 20) return fail(429, 'Thanks. You have sent a lot of reports today; we will read these first.');
  await env.DB.prepare('INSERT INTO question_reports (uid,skill,content_id,question_no,reason,status,created_at) VALUES (?,?,?,?,?,?,?)')
    .bind(acc.u.uid, skill, contentId, n, reason, 'open', now()).run();
  return json({ ok: true });
};
