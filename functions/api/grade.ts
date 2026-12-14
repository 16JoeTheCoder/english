import { fail, user, today, now, getSetting, loadKey, DEFAULT_ROUTES, DEFAULT_LIMITS, WORKERS_AI, type Env, type Route } from '../_lib';
import { SYSTEM, buildUser, words } from '../../shared/grade';

const NV = 'https://integrate.api.nvidia.com/v1/chat/completions';
const FIRST_TOKEN_MS = 25_000;
const sse = { 'content-type': 'text/event-stream', 'cache-control': 'no-store' };

// Streams the upstream SSE straight through (little CPU: the browser parses it),
// falling over to the next route on an error or 25 s without a first byte.
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const u = await user(request, env);
  if (!u) return fail(401, 'Sign in again.');
  const row = await env.DB.prepare('SELECT human, disabled FROM users WHERE uid=?').bind(u.uid).first<any>();
  if (!row?.human) return fail(403, 'Finish the bot check by signing in again.');
  if (row.disabled) return fail(403, 'This account is paused.');
  if (!u.verified) return fail(403, 'Verify your email first. The link is in your inbox.');

  const b = await request.json<any>().catch(() => ({}));
  const task = b.task === 'T1' ? 'T1' : 'T2', essay = String(b.essay || '');
  if (words(essay) < 50 || essay.length > 12_000) return fail(400, 'Write at least 50 words (and under 12,000 characters).');
  const prompt = buildUser(task, String(b.promptId || ''), essay);
  if (!prompt) return fail(400, 'Unknown task prompt.');

  const limits = await getSetting(env, 'limits', DEFAULT_LIMITS), day = today();
  const mine = (await env.DB.prepare('SELECT n FROM usage WHERE uid=? AND day=?').bind(u.uid, day).first<any>())?.n || 0;
  if (mine >= limits.perUser) return fail(429, `You've used today's ${limits.perUser} gradings. They reset at 07:00 Jakarta time.`);
  const all = (await env.DB.prepare('SELECT SUM(n) s FROM usage WHERE day=?').bind(day).first<any>())?.s || 0;
  if (all >= limits.global) return fail(429, 'The site has reached its grading limit for today. Try again tomorrow.');
  await env.DB.prepare('INSERT INTO usage (uid,day,n) VALUES (?,?,1) ON CONFLICT(uid,day) DO UPDATE SET n=n+1').bind(u.uid, day).run();

  const messages = [{ role: 'system', content: SYSTEM }, { role: 'user', content: prompt }];
  const routes = (await getSetting<Route[]>(env, 'routes', DEFAULT_ROUTES)).filter(r => r.on);
  const key = await loadKey(env).catch(() => null);
  const log = (route: string, ok: boolean, error?: string) =>
    env.DB.prepare('INSERT INTO grade_log (uid,route,ok,error,created_at) VALUES (?,?,?,?,?)').bind(u.uid, route, ok ? 1 : 0, error || null, now()).run();

  for (const r of routes) {
    try {
      if (r.id === WORKERS_AI) {
        const res: any = await env.AI.run('@cf/openai/gpt-oss-120b' as any, { messages, max_tokens: 6000, temperature: 0.3 } as any);
        const text = res?.response ?? res?.choices?.[0]?.message?.content ?? res?.output_text
          ?? res?.output?.flatMap?.((o: any) => o?.content || []).map((c: any) => c?.text || '').join('') ?? '';
        if (!text) throw new Error('empty answer');
        await log(r.id, true);
        const body = `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\ndata: [DONE]\n\n`;
        return new Response(body, { headers: { ...sse, 'x-route': r.id } });
      }
      if (!key) throw new Error('no NVIDIA key set in /admin');
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), FIRST_TOKEN_MS);
      const up = await fetch(NV, {
        method: 'POST', signal: ctl.signal,
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', accept: 'text/event-stream' },
        body: JSON.stringify({
          model: r.id, messages, stream: true, temperature: 0.3, max_tokens: 8192,
          ...(r.id.includes('nemotron') ? { chat_template_kwargs: { enable_thinking: true } } : {}),
        }),
      });
      if (!up.ok || !up.body) { clearTimeout(timer); throw new Error(`HTTP ${up.status}`); }
      const reader = up.body.getReader();
      const first = await reader.read();
      clearTimeout(timer);
      if (first.done) throw new Error('closed before first token');
      const stream = new ReadableStream({
        start(c) { c.enqueue(first.value); },
        async pull(c) { const x = await reader.read(); x.done ? c.close() : c.enqueue(x.value); },
        cancel() { reader.cancel(); },
      });
      await log(r.id, true);
      return new Response(stream, { headers: { ...sse, 'x-route': r.id } });
    } catch (e: any) {
      await log(r.id, false, String(e?.name === 'AbortError' ? 'no first token in 25 s' : e?.message || e).slice(0, 200));
    }
  }
  await env.DB.prepare('UPDATE usage SET n=MAX(n-1,0) WHERE uid=? AND day=?').bind(u.uid, day).run();
  return fail(503, 'Every grader is down right now. Your essay is saved on this device, so try again in a few minutes.');
};
