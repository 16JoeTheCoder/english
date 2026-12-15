import { json, fail, account, consume, refund, complete, firstJson, bumpStreak, type Env } from '../../_lib';
import { UPGRADE_SYSTEM } from '../../../shared/speaking';

// Rewrites a typed or dictated speaking answer at Band 8+. Shares the daily marking quota with Writing.
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const acc = await account(request, env, { verified: true });
  if (acc instanceof Response) return acc;
  const b = await request.json<any>().catch(() => ({}));
  const part = [1, 2, 3].includes(Number(b.part)) ? Number(b.part) : 1;
  const question = String(b.question || '').slice(0, 400), answer = String(b.answer || '').trim();
  const wc = (answer.match(/\S+/g) || []).length;
  if (wc < 12 || answer.length > 4000) return fail(400, 'Give an answer of at least 12 words (and under 4,000 characters).');
  const over = await consume(env, acc.row);
  if (over) return over;
  const r = await complete(env, [
    { role: 'system', content: UPGRADE_SYSTEM },
    { role: 'user', content: `Part ${part}\nQuestion: ${question || '(not given)'}\nCandidate's answer (${wc} words, transcribed speech):\n${answer}` },
  ], 2500);
  const j = r && firstJson(r.text);
  if (!j || typeof j.upgraded !== 'string') { await refund(env, acc.u.uid); return fail(503, 'The coach could not answer just now. Try again in a minute; this did not use a marking.'); }
  const str = (x: any) => (typeof x === 'string' ? x : '');
  const clip = (n: any) => { const v = Math.round(Number(n)); return Number.isFinite(v) ? Math.max(0, Math.min(9, v)) : null; };
  await bumpStreak(env, acc.u.uid);
  return json({
    part, route: r!.route,
    estimate: { FC: clip(j.estimate?.FC), LR: clip(j.estimate?.LR), GRA: clip(j.estimate?.GRA), P: null },
    upgraded: str(j.upgraded),
    phrases: (Array.isArray(j.phrases) ? j.phrases : []).slice(0, 8).map((p: any) => ({ original: str(p?.original), upgrade: str(p?.upgrade), note: str(p?.note) })).filter((p: any) => p.upgrade),
    grammar: (Array.isArray(j.grammar) ? j.grammar : []).slice(0, 5).map((p: any) => ({ original: str(p?.original), fix: str(p?.fix), note: str(p?.note) })).filter((p: any) => p.fix),
    signposts: (Array.isArray(j.signposts) ? j.signposts : []).map(str).filter(Boolean).slice(0, 5),
    tip: str(j.tip),
  });
};
