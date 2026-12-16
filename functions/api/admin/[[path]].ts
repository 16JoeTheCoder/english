import { json, fail, verifyAdmin, getSetting, setSetting, saveKey, loadKey, today, getLimits, accessConfigured, complete,
  upstream, DEFAULT_ROUTES, WORKERS_AI, NVIDIA_BASE, OPENCODE_BASE, OPENCODE_MODELS, type Env, type Route, type KeyName } from '../../_lib';

const DIFFS = ['auto', 'easy', 'standard', 'hard'];
const p50 = (xs: number[]) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

// Admin: Cloudflare Access JWT (header or cookie), or a verified Firebase sign-in on the ADMIN_EMAIL list.
// A 403 carries a code and a hint so a misconfiguration is visible instead of a blind "Admins only."
export const onRequest: PagesFunction<Env> = async ({ request, env, params }) => {
  const who = await verifyAdmin(request, env);
  if (!who.ok) return fail(403, 'Admins only.', { code: who.code, hint: who.hint });
  const path = ([] as string[]).concat(params.path || []).join('/');
  const m = request.method, url = new URL(request.url);
  const body = m === 'POST' ? await request.json<any>().catch(() => ({})) : {};

  if (path === 'state' && m === 'GET') {
    const k = await getSetting<any>(env, 'nvidia_key', null), ok = await getSetting<any>(env, 'opencode_key', null);
    const users = (await env.DB.prepare(`SELECT u.uid,u.email,u.provider,u.human,u.disabled,u.created_at,u.last_seen,u.plan,u.custom_limit,u.streak_days,u.target_band,
      (SELECT COUNT(*) FROM attempts a WHERE a.uid=u.uid) writing,
      (SELECT COUNT(*) FROM skill_attempts s WHERE s.uid=u.uid AND s.skill='reading') reading,
      (SELECT COUNT(*) FROM skill_attempts s WHERE s.uid=u.uid AND s.skill='listening') listening,
      (SELECT COUNT(*) FROM skill_attempts s WHERE s.uid=u.uid AND s.skill='speaking') speaking,
      (SELECT n FROM usage g WHERE g.uid=u.uid AND g.day=?) used_today
      FROM users u ORDER BY u.last_seen DESC LIMIT 1000`).bind(today()).all()).results;
    const log = (await env.DB.prepare(`SELECT l.route,l.ok,l.error,l.ms,l.created_at,u.email FROM grade_log l LEFT JOIN users u ON u.uid=l.uid ORDER BY l.id DESC LIMIT 60`).all()).results;
    const week = (await env.DB.prepare('SELECT route, ok, ms FROM grade_log WHERE created_at > ?').bind(Date.now() - 7 * 864e5).all<any>()).results;
    const stats: Record<string, { calls: number; errors: number; p50: number | null }> = {};
    for (const r of [...new Set(week.map(w => w.route))]) {
      const rs = week.filter(w => w.route === r);
      stats[r] = { calls: rs.length, errors: rs.filter(w => !w.ok).length, p50: p50(rs.filter(w => w.ok && w.ms).map(w => w.ms)) };
    }
    const used = (await env.DB.prepare('SELECT SUM(n) s FROM usage WHERE day=?').bind(today()).first<any>())?.s || 0;
    const count = async (t: string) => (await env.DB.prepare(`SELECT COUNT(*) c FROM ${t}`).first<any>())?.c ?? 0;
    const reports = (await env.DB.prepare(`SELECT r.*, u.email FROM question_reports r LEFT JOIN users u ON u.uid=r.uid ORDER BY (r.status='open') DESC, r.id DESC LIMIT 200`).all()).results;
    return json({
      me: { email: who.email, via: who.via },
      health: {
        accessConfigured: accessConfigured(env), masterKey: !!env.MASTER_KEY && env.MASTER_KEY.length >= 40, nvidia: k ? k.last4 : null,
        r2: !!env.AUDIO, ai: !!env.AI, adminEmails: String(env.ADMIN_EMAIL || '').split(',').filter(Boolean).length,
        rows: { users: await count('users'), attempts: await count('attempts'), skill_attempts: await count('skill_attempts'), vocab_bank: await count('vocab_bank'), question_reports: await count('question_reports') },
      },
      key: k ? { last4: k.last4, at: k.at } : null, ocKey: ok ? { last4: ok.last4, at: ok.at } : null,
      ocBase: await getSetting(env, 'opencode_base', OPENCODE_BASE), difficulty: await getSetting(env, 'writing_difficulty', 'auto'), routes: await getSetting(env, 'routes', DEFAULT_ROUTES), stats,
      limits: await getLimits(env), users, log, reports, usedToday: used, workersAi: WORKERS_AI,
    });
  }
  // body.provider: 'nvidia' (default) or 'opencode'
  if (path === 'key' && m === 'POST') {
    const key = String(body.key || '').trim(), oc = body.provider === 'opencode';
    if (oc ? !/^[\w-]{16,200}$/.test(key) : !/^nvapi-[\w-]{20,}$/.test(key)) return fail(400, oc ? 'That does not look like an OpenCode API key.' : 'That does not look like an NVIDIA key (nvapi-…).');
    await saveKey(env, key, (oc ? 'opencode_key' : 'nvidia_key') as KeyName);
    return json({ ok: true, last4: key.slice(-4) });
  }
  if (path === 'key/test' && m === 'POST') {
    const id = String(body.model || DEFAULT_ROUTES[0].id), ep = await upstream(env, id);
    if (!ep.key) return fail(400, `No ${ep.label} key saved yet.`);
    const t = Date.now();
    const r = await fetch(ep.url, { method: 'POST', headers: { authorization: `Bearer ${ep.key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: ep.model, messages: [{ role: 'user', content: 'Reply with the word OK.' }], max_tokens: 16 }) });
    return json({ ok: r.ok, status: r.status, ms: Date.now() - t, model: id, detail: r.ok ? '' : (await r.text()).slice(0, 300) });
  }
  if (path === 'opencode' && m === 'POST') {
    const base = String(body.base || OPENCODE_BASE).trim();
    if (!/^https:\/\/[\w.-]+(\/[\w./-]*)?$/.test(base)) return fail(400, 'Base URL must be an https address.');
    await setSetting(env, 'opencode_base', base.replace(/\/$/, ''));
    return json({ ok: true });
  }
  if (path === 'difficulty' && m === 'POST') {
    const d = DIFFS.includes(body.difficulty) ? body.difficulty : 'auto';
    await setSetting(env, 'writing_difficulty', d);
    return json({ ok: true, difficulty: d });
  }
  if (path === 'speaking/test' && m === 'POST') {
    const t = Date.now();
    const r = await complete(env, [{ role: 'system', content: 'Rewrite the answer at Band 8 in one sentence. Reply with JSON {"upgraded":""} only.' },
      { role: 'user', content: 'I like very much the reading because it is make me relax and I learn many things.' }], 400);
    return json({ ok: !!r, route: r?.route || null, ms: Date.now() - t, sample: r?.text.slice(0, 300) || '' });
  }
  if (path === 'models' && m === 'GET') {
    const oc = url.searchParams.get('provider') === 'opencode';
    const key = await loadKey(env, oc ? 'opencode_key' : 'nvidia_key').catch(() => null);
    const r = await fetch(oc ? OPENCODE_MODELS : `${NVIDIA_BASE}/models`, { headers: key ? { authorization: `Bearer ${key}` } : {} });
    if (!r.ok) return fail(502, `${oc ? 'OpenCode' : 'NVIDIA'} returned ${r.status}.`);
    const ids: string[] = ((await r.json<any>()).data || []).map((x: any) => (oc ? 'opencode/' : '') + String(x.id)).sort();
    return json(ids);
  }
  if (path === 'routes' && m === 'POST') {
    const routes: Route[] = (Array.isArray(body.routes) ? body.routes : [])
      .filter((r: any) => typeof r?.id === 'string' && /^[\w.@/-]{3,120}$/.test(r.id)).slice(0, 8)
      .map((r: any) => ({ id: r.id, on: !!r.on }));
    if (!routes.some(r => r.on)) return fail(400, 'Keep at least one grader switched on.');
    await setSetting(env, 'routes', routes);
    return json({ ok: true, routes });
  }
  if (path === 'limits' && m === 'POST') {
    const n = (v: any, max: number) => Math.max(0, Math.min(max, Number(v) | 0));
    const lim = { free: n(body.free, 200), pro: n(body.pro, 500), global: n(body.global, 20000), tts: n(body.tts, 5000) };
    await setSetting(env, 'limits', lim);
    return json({ ok: true, limits: lim });
  }
  if (path === 'user' && m === 'POST') {
    const uid = String(body.uid || '');
    if (body.disabled !== undefined) await env.DB.prepare('UPDATE users SET disabled=? WHERE uid=?').bind(body.disabled ? 1 : 0, uid).run();
    if (body.plan !== undefined) await env.DB.prepare('UPDATE users SET plan=? WHERE uid=?').bind(body.plan === 'pro' ? 'pro' : 'free', uid).run();
    if (body.custom_limit !== undefined) {
      const c = body.custom_limit === null || body.custom_limit === '' ? null : Math.max(0, Math.min(500, Number(body.custom_limit) | 0));
      await env.DB.prepare('UPDATE users SET custom_limit=? WHERE uid=?').bind(c, uid).run();
    }
    return json({ ok: true });
  }
  if (path === 'user/activity' && m === 'GET') {
    const uid = url.searchParams.get('uid') || '';
    const a = (await env.DB.prepare(`SELECT 'writing' skill, task mode, prompt_id content_id, band, created_at FROM attempts WHERE uid=?
      UNION ALL SELECT skill, mode, content_id, band, created_at FROM skill_attempts WHERE uid=? ORDER BY created_at DESC LIMIT 20`).bind(uid, uid).all()).results;
    const weak = (await env.DB.prepare('SELECT skill, tag, misses, clear_streak, retired FROM weak_spots WHERE uid=? ORDER BY misses DESC LIMIT 8').bind(uid).all()).results;
    return json({ attempts: a, weak });
  }
  if (path === 'reports' && m === 'POST') {
    const status = ['open', 'resolved', 'dismissed'].includes(body.status) ? body.status : 'resolved';
    await env.DB.prepare('UPDATE question_reports SET status=? WHERE id=?').bind(status, Number(body.id) | 0).run();
    return json({ ok: true });
  }
  return fail(404, 'Unknown admin action.');
};
