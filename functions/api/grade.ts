import { fail, account, consume, refund, now, getRoutes, upstream, chatFetch, ticket, ticketOk, WORKERS_AI, type Env } from '../_lib';
import { SYSTEM, buildUser, words, levelNote } from '../../shared/grade';
import { LEVEL } from '../../shared/content';
const FIRST_TOKEN_MS = 20_000;
const sse = { 'content-type': 'text/event-stream', 'cache-control': 'no-store' };

// Streams one model's SSE straight through (little CPU: the browser parses it), falling over to the next
// route on an error or 20 s without a first byte. The browser enforces each model's time budget and comes
// back with `skip` (models already tried) and the `resume` ticket, so a slow or garbled model costs no extra marking.
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const acc = await account(request, env, { verified: true });
  if (acc instanceof Response) return acc;
  const { u, row } = acc;

  const b = await request.json<any>().catch(() => ({}));
  const task = b.task === 'T1' ? 'T1' : 'T2', essay = String(b.essay || '');
  if (words(essay) < 50 || essay.length > 12_000) return fail(400, 'Write at least 50 words (and under 12,000 characters).');
  const prompt = buildUser(task, String(b.promptId || ''), essay);
  if (!prompt) return fail(400, 'Unknown task prompt.');

  const resumed = await ticketOk(env, u.uid, b.resume);
  if (!resumed) { const over = await consume(env, row); if (over) return over; }
  const tk = resumed ? String(b.resume) : await ticket(env, u.uid);
  // The browser reports why it left the last model (stalled, looping, unreadable) so /admin sees it.
  if (resumed && b.failed?.route) await env.DB.prepare('INSERT INTO grade_log (uid,route,ok,error,created_at,ms) VALUES (?,?,0,?,?,?)')
    .bind(u.uid, String(b.failed.route).slice(0, 120), String(b.failed.why || 'left by browser').slice(0, 200), now(), Number(b.failed.ms) || null).run();

  const messages = [{ role: 'system', content: SYSTEM + levelNote(LEVEL[String(b.promptId || '')] ?? 2) }, { role: 'user', content: prompt }];
  const skip = new Set<string>(Array.isArray(b.skip) ? b.skip.map(String) : []);
  const routes = (await getRoutes(env)).filter(r => r.on && !skip.has(r.id));
  const keys = new Map<string, string | null>();
  let t0 = now();
  const log = (route: string, ok: boolean, error?: string) =>
    env.DB.prepare('INSERT INTO grade_log (uid,route,ok,error,created_at,ms) VALUES (?,?,?,?,?,?)').bind(u.uid, route, ok ? 1 : 0, error || null, now(), now() - t0).run();
  const head = (id: string, i: number) => ({ ...sse, 'x-route': id, 'x-resume': tk, 'x-left': String(routes.length - i - 1) });

  for (const [i, r] of routes.entries()) {
    t0 = now();
    try {
      if (r.id === WORKERS_AI) {
        const res: any = await env.AI.run('@cf/openai/gpt-oss-120b' as any, { messages, max_tokens: 6000, temperature: 0.2 } as any);
        const text = res?.response ?? res?.choices?.[0]?.message?.content ?? res?.output_text
          ?? res?.output?.flatMap?.((o: any) => o?.content || []).map((c: any) => c?.text || '').join('') ?? '';
        if (!text) throw new Error('empty answer');
        await log(r.id, true);
        const body = `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\ndata: [DONE]\n\n`;
        return new Response(body, { headers: head(r.id, i) });
      }
      const ep = await upstream(env, r.id, keys);
      if (!ep.key) throw new Error(`no ${ep.label} key set in /admin`);
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), FIRST_TOKEN_MS);
      const up = await chatFetch({ url: ep.url, key: ep.key }, r.id, ep.model, messages, { stream: true, signal: ctl.signal });
      if (!up.ok || !up.body) { clearTimeout(timer); throw new Error(`HTTP ${up.status} ${(await up.text().catch(() => '')).slice(0, 120)}`); }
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
      return new Response(stream, { headers: head(r.id, i) });
    } catch (e: any) {
      await log(r.id, false, String(e?.name === 'AbortError' ? 'no first token in 20 s' : e?.message || e).slice(0, 200));
    }
  }
  if (!resumed) await refund(env, u.uid);
  return fail(503, 'Every grader is down right now. Your essay is saved on this device, so try again in a few minutes.');
};
