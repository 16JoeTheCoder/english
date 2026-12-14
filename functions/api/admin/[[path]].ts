import { json, fail, admin, getSetting, setSetting, saveKey, loadKey, today,
  DEFAULT_ROUTES, DEFAULT_LIMITS, WORKERS_AI, type Env, type Route } from '../../_lib';

const NV = 'https://integrate.api.nvidia.com/v1';

// Every admin call is behind Cloudflare Access; the Worker checks the Access token too.
export const onRequest: PagesFunction<Env> = async ({ request, env, params }) => {
  if (!(await admin(request, env))) return fail(403, 'Admins only.');
  const path = ([] as string[]).concat(params.path || []).join('/');
  const m = request.method;
  const body = m === 'POST' ? await request.json<any>().catch(() => ({})) : {};

  if (path === 'state' && m === 'GET') {
    const k = await getSetting<any>(env, 'nvidia_key', null);
    const users = (await env.DB.prepare(`SELECT u.uid,u.email,u.provider,u.human,u.disabled,u.created_at,u.last_seen,
      (SELECT COUNT(*) FROM attempts a WHERE a.uid=u.uid) gradings FROM users u ORDER BY u.created_at DESC LIMIT 500`).all()).results;
    const log = (await env.DB.prepare(`SELECT l.route,l.ok,l.error,l.created_at,u.email FROM grade_log l LEFT JOIN users u ON u.uid=l.uid
      ORDER BY l.id DESC LIMIT 50`).all()).results;
    const used = (await env.DB.prepare('SELECT SUM(n) s FROM usage WHERE day=?').bind(today()).first<any>())?.s || 0;
    return json({ key: k ? { last4: k.last4, at: k.at } : null, routes: await getSetting(env, 'routes', DEFAULT_ROUTES),
      limits: await getSetting(env, 'limits', DEFAULT_LIMITS), users, log, usedToday: used, workersAi: WORKERS_AI });
  }
  if (path === 'key' && m === 'POST') {
    const key = String(body.key || '').trim();
    if (!/^nvapi-[\w-]{20,}$/.test(key)) return fail(400, 'That does not look like an NVIDIA key (nvapi-…).');
    await saveKey(env, key);
    return json({ ok: true, last4: key.slice(-4) });
  }
  if (path === 'key/test' && m === 'POST') {
    const key = await loadKey(env).catch(() => null);
    if (!key) return fail(400, 'No key saved yet.');
    const model = String(body.model || DEFAULT_ROUTES[0].id);
    const t = Date.now();
    const r = await fetch(`${NV}/chat/completions`, { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model, messages: [{ role: 'user', content: 'Reply with the word OK.' }], max_tokens: 16 }) });
    return json({ ok: r.ok, status: r.status, ms: Date.now() - t, model, detail: r.ok ? '' : (await r.text()).slice(0, 300) });
  }
  if (path === 'models' && m === 'GET') {
    const key = await loadKey(env).catch(() => null);
    const r = await fetch(`${NV}/models`, { headers: key ? { authorization: `Bearer ${key}` } : {} });
    if (!r.ok) return fail(502, `NVIDIA returned ${r.status}.`);
    const ids: string[] = ((await r.json<any>()).data || []).map((x: any) => String(x.id)).sort();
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
    const lim = { perUser: Math.max(0, Math.min(100, Number(body.perUser) | 0)), global: Math.max(0, Math.min(5000, Number(body.global) | 0)) };
    await setSetting(env, 'limits', lim);
    return json({ ok: true, limits: lim });
  }
  if (path === 'user' && m === 'POST') {
    await env.DB.prepare('UPDATE users SET disabled=? WHERE uid=?').bind(body.disabled ? 1 : 0, String(body.uid || '')).run();
    return json({ ok: true });
  }
  return fail(404, 'Unknown admin action.');
};
