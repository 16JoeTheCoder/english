import { json, fail, account, quota, liveStreak, isoWeek, today, isAdminEmail, type Env } from '../_lib';
import { rolling, overall } from '../../shared/bands';
import { writingBand } from '../../shared/grade';

// Profile, quota, streak, per-skill estimates and weak spots: everything the Desk needs in one call.
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const acc = await account(request, env).catch(() => null);
  if (!acc) return fail(500, 'Profile unavailable.');
  if (acc instanceof Response) {
    // Signed in but not yet through the bot check: still answer so the client can show the right prompt.
    if (acc.status === 403) { const b = await acc.clone().json<any>(); return json({ blocked: b.error }, 200); }
    return acc;
  }
  const { u, row } = acc;
  const q = await quota(env, row);
  const sk = (await env.DB.prepare(`SELECT skill, mode, band, created_at FROM skill_attempts WHERE uid=? AND skill IN ('reading','listening','speaking')
    ORDER BY created_at DESC LIMIT 120`).bind(u.uid).all<any>()).results;
  const wr = (await env.DB.prepare('SELECT task, band, created_at FROM attempts WHERE uid=? ORDER BY created_at DESC LIMIT 12').bind(u.uid).all<any>()).results;
  const est = (skill: string, from = 0) => {
    const full = sk.filter(a => a.skill === skill && a.mode !== 'drill' && a.mode !== 'shadowing' && a.mode !== 'coach');
    const pool = full.length ? full : sk.filter(a => a.skill === skill && a.mode === 'drill');
    return rolling(pool.slice(from).map(a => a.band));
  };
  const wEst = (from: number) => {
    const l = wr.slice(from); const t1 = l.find(a => a.task === 'T1')?.band, t2 = l.find(a => a.task === 'T2')?.band;
    return writingBand(t1, t2) ?? t2 ?? t1 ?? null;
  };
  const skills = {
    reading: { band: est('reading'), prev: est('reading', 1), n: sk.filter(a => a.skill === 'reading').length },
    listening: { band: est('listening'), prev: est('listening', 1), n: sk.filter(a => a.skill === 'listening').length },
    writing: { band: wEst(0), prev: wEst(1), n: wr.length },
    speaking: { band: est('speaking'), prev: est('speaking', 1), n: sk.filter(a => a.skill === 'speaking').length },
  };
  const weak = (await env.DB.prepare(`SELECT skill, tag, misses, clear_streak, retired FROM weak_spots WHERE uid=? AND retired=0 AND misses>0
    ORDER BY misses DESC, updated_at DESC LIMIT 6`).bind(u.uid).all<any>()).results;
  const activity = (await env.DB.prepare(`SELECT id, skill, mode, content_id, band, raw_score, max_score, created_at FROM skill_attempts WHERE uid=?
    UNION ALL SELECT id, 'writing' skill, task mode, prompt_id content_id, band, NULL raw_score, NULL max_score, created_at FROM attempts WHERE uid=?
    ORDER BY created_at DESC LIMIT 12`).bind(u.uid, u.uid).all<any>()).results;
  return json({
    email: u.email, verified: u.verified, human: !!row.human, disabled: !!row.disabled, admin: isAdminEmail(env, u.email),
    used: q.used, limit: q.limit, plan: row.plan ?? 'free',
    target_band: row.target_band ?? 7.5, exam_date: row.exam_date ?? null, theme: row.theme ?? 'paper', onboarded: !!row.onboarded,
    weakest_skill: row.weakest_skill ?? null,
    streak: { days: liveStreak(row), last: row.streak_last_day ?? null, freezeUsed: row.streak_freeze_week === isoWeek(today()), today: row.streak_last_day === today() },
    skills, overall: overall({ reading: skills.reading.band, listening: skills.listening.band, writing: skills.writing.band, speaking: skills.speaking.band }),
    weak, activity,
  });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const acc = await account(request, env);
  if (acc instanceof Response) return acc;
  const b = await request.json<any>().catch(() => ({}));
  const sets: string[] = [], vals: unknown[] = [];
  if (b.target_band !== undefined) {
    const t = Math.round(Number(b.target_band) * 2) / 2;
    if (!(t >= 4 && t <= 9)) return fail(400, 'Target band must be between 4 and 9.');
    sets.push('target_band=?'); vals.push(t);
  }
  if (b.exam_date !== undefined) {
    const d = b.exam_date ? String(b.exam_date) : null;
    if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) return fail(400, 'Exam date must be YYYY-MM-DD.');
    sets.push('exam_date=?'); vals.push(d);
  }
  if (b.theme !== undefined) { sets.push('theme=?'); vals.push(b.theme === 'night' ? 'night' : 'paper'); }
  if (b.onboarded !== undefined) { sets.push('onboarded=?'); vals.push(b.onboarded ? 1 : 0); }
  if (b.weakest_skill !== undefined) {
    const w = ['reading', 'listening', 'writing', 'speaking'].includes(b.weakest_skill) ? b.weakest_skill : null;
    sets.push('weakest_skill=?'); vals.push(w);
  }
  if (!sets.length) return fail(400, 'Nothing to update.');
  await env.DB.prepare(`UPDATE users SET ${sets.join(', ')} WHERE uid=?`).bind(...vals, acc.u.uid).run();
  return json({ ok: true });
};
