import { json, fail, account, now, bumpStreak, touchWeak, type Env } from '../../_lib';
import { rawToBand, speakingBand } from '../../../shared/bands';

const SKILLS = ['reading', 'listening', 'speaking', 'mock'];
const MODES = ['full', 'drill', 'shadowing', 'self_report', 'coach'];

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const acc = await account(request, env);
  if (acc instanceof Response) return acc;
  const skill = new URL(request.url).searchParams.get('skill');
  const q = skill && SKILLS.includes(skill)
    ? env.DB.prepare('SELECT id,skill,mode,content_id,raw_score,max_score,band,self_reported,duration_ms,weak_tags_json,created_at FROM skill_attempts WHERE uid=? AND skill=? ORDER BY created_at DESC LIMIT 200').bind(acc.u.uid, skill)
    : env.DB.prepare('SELECT id,skill,mode,content_id,raw_score,max_score,band,self_reported,duration_ms,weak_tags_json,created_at FROM skill_attempts WHERE uid=? ORDER BY created_at DESC LIMIT 300').bind(acc.u.uid);
  return json((await q.all()).results);
};

// Body: { skill, mode, contentId, raw?, max?, band? (speaking/mock), criteria? {FC,LR,GRA,P}, durationMs?, answers, tallies?: [{tag,right,total}] }
// Reading/Listening bands are recomputed here from raw/max; speaking self-reports from the four criteria.
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const acc = await account(request, env);
  if (acc instanceof Response) return acc;
  const b = await request.json<any>().catch(() => ({}));
  const skill = String(b.skill), mode = String(b.mode);
  if (!SKILLS.includes(skill) || !MODES.includes(mode)) return fail(400, 'Unknown skill or mode.');
  const contentId = String(b.contentId || '').slice(0, 80);
  if (!contentId) return fail(400, 'Missing content id.');
  let band: number, raw: number | null = null, max: number | null = null, self = 0;
  if (skill === 'reading' || skill === 'listening') {
    raw = Math.max(0, Number(b.raw) | 0); max = Math.max(1, Math.min(40, Number(b.max) | 0));
    if (raw > max) return fail(400, 'Score is higher than the maximum.');
    band = rawToBand(skill, raw, max);
  } else if (skill === 'speaking' && mode === 'self_report') {
    const c = b.criteria || {}; const v = ['FC', 'LR', 'GRA', 'P'].map(k => Math.round(Number(c[k]) * 2) / 2);
    if (v.some(x => !(x >= 0 && x <= 9))) return fail(400, 'Each speaking criterion must be 0 to 9.');
    band = speakingBand(v[0], v[1], v[2], v[3]); self = 1;
  } else {
    band = Math.round(Number(b.band) * 2) / 2;
    if (!(band >= 0 && band <= 9)) return fail(400, 'Band must be 0 to 9.');
  }
  const answers = JSON.stringify(b.answers ?? {}).slice(0, 60_000);
  const tallies = (Array.isArray(b.tallies) ? b.tallies : []).map((x: any) => ({ tag: String(x?.tag || ''), right: Number(x?.right) | 0, total: Number(x?.total) | 0 }));
  const weakTags = tallies.filter((x: any) => x.total && x.right / x.total < 0.75).map((x: any) => x.tag).slice(0, 12);
  const id = crypto.randomUUID();
  await env.DB.prepare(`INSERT INTO skill_attempts (id,uid,skill,mode,content_id,raw_score,max_score,band,self_reported,duration_ms,answers_json,weak_tags_json,created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id, acc.u.uid, skill, mode, contentId, raw, max, band, self, Number(b.durationMs) || null, answers, JSON.stringify(weakTags), now()).run();
  if ((skill === 'reading' || skill === 'listening') && tallies.length) await touchWeak(env, acc.u.uid, skill, tallies, mode === 'drill');
  await bumpStreak(env, acc.u.uid);
  return json({ id, band });
};
