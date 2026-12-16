import { fail, account, consume, refund, now, getSetting, upstream, DEFAULT_ROUTES, WORKERS_AI, type Env, type Route } from '../_lib';
import { SYSTEM, buildUser, words, levelNote } from '../../shared/grade';
import { LEVEL } from '../../shared/content';
const FIRST_TOKEN_MS = 25_000;
const sse = { 'content-type': 'text/event-stream', 'cache-control': 'no-store' };

// Streams the upstream SSE straight through (little CPU: the browser parses it),
// falling over to the next route on an error or 25 s without a first byte.
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const acc = await account(request, env, { verified: true });
  if (acc instanceof Response) return acc;
  const { u, row } = acc;

  const b = await request.json<any>().catch(() => ({}));
  const task = b.task === 'T1' ? 'T1' : 'T2', essay = String(b.essay || '');
  if (words(essay) < 50 || essay.length > 12_000) return fail(400, 'Write at least 50 words (and under 12,000 characters).');
  const prompt = buildUser(task, String(b.promptId || ''), essay);
  if (!prompt) return fail(400, 'Unknown task prompt.');

  const over = await consume(env, row);
  if (over) return over;

  const messages = [{ role: 'system', content: SYSTEM + levelNote(LEVEL[String(b.promptId || '')] ?? 2) }, { role: 'user', content: prompt }];
  const routes = (await getSetting<Route[]>(env, 'routes', DEFAULT_ROUTES)).filter(r => r.on);
  const keys = new Map<string, string | null>();
  let t0 = now();
  const log = (route: string, ok: boolean, error?: string) =>
    env.DB.prepare('INSERT INTO grade_log (uid,route,ok,error,created_at,ms) VALUES (?,?,?,?,?,?)').bind(u.uid, route, ok ? 1 : 0, error || null, now(), now() - t0).run();

  for (const r of routes) {
    t0 = now();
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
      const ep = await upstream(env, r.id, keys);
      if (!ep.key) throw new Error(`no ${ep.label} key set in /admin`);
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), FIRST_TOKEN_MS);
      const up = await fetch(ep.url, {
        method: 'POST', signal: ctl.signal,
        headers: { authorization: `Bearer ${ep.key}`, 'content-type': 'application/json', accept: 'text/event-stream' },
        body: JSON.stringify({
          model: ep.model, messages, stream: true, temperature: 0.3, max_tokens: 8192,
          ...(ep.label === 'NVIDIA' && r.id.includes('nemotron') ? { chat_template_kwargs: { enable_thinking: true } } : {}),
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
  await refund(env, u.uid);
  return fail(503, 'Every grader is down right now. Your essay is saved on this device, so try again in a few minutes.');
};
