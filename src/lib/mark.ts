// Streams an essay through /api/grade and saves the checked result. Each model gets a time budget in the
// browser: a stall, a reasoning loop or unreadable JSON moves the grading to the next model in the admin's
// order (the resume ticket means it costs no extra marking) instead of restarting.
import { api } from './api';
import { token } from './auth';
import { looseJson } from '../../shared/grade';

const STALL_MS = 25_000, MODEL_MS = 100_000, THINK_CAP = 9_000;
export type Progress = { route: string; stage: 'waiting' | 'thinking' | 'writing' | 'checking' | 'switching'; chars: number; tried: number; why?: string };
type Opts = { task: 'T1' | 'T2'; promptId: string; essay: string; parentId?: string | null; signal: AbortSignal;
  onThink?: (t: string) => void; onProgress?: (p: Progress) => void };

export async function markEssay(o: Opts) {
  const t0 = Date.now(), skip: string[] = [];
  let resume = '', failed: { route: string; why: string; ms: number } | null = null;
  for (;;) {
    const r: Response = await fetch('/api/grade', {
      method: 'POST', signal: o.signal,
      headers: { authorization: `Bearer ${await token()}`, 'content-type': 'application/json' },
      body: JSON.stringify({ task: o.task, promptId: o.promptId, essay: o.essay, skip, resume, failed }),
    });
    if (!r.ok || !r.body) throw new Error(((await r.json().catch(() => ({}))) as any).error || 'Marking failed.');
    const route: string = r.headers.get('x-route') || '?', left = Number(r.headers.get('x-left') || 0), m0 = Date.now();
    resume = r.headers.get('x-resume') || resume;
    const why = await read(r.body, route, skip.length, o).catch((e: any) => { if (o.signal.aborted) throw e; return { raw: '', why: 'lost the connection' }; });
    let reason = why.why;
    if (!reason) {
      o.onProgress?.({ route, stage: 'checking', chars: why.raw.length, tried: skip.length });
      if (!looseJson(why.raw)?.bands) reason = 'gave an unreadable answer';
      else try {
        const { id } = await api<{ id: string }>('/api/attempts', { task: o.task, promptId: o.promptId, essay: o.essay, raw: why.raw, route, ms: Date.now() - t0, parentId: o.parentId || null });
        return id;
      } catch (e: any) { if (e.status !== 422) throw e; reason = 'gave an unreadable answer'; }
    }
    skip.push(route); failed = { route, why: reason, ms: Date.now() - m0 };
    if (left <= 0) throw new Error('Every model stalled or answered badly this time. Your essay is saved, so try again in a minute.');
    o.onProgress?.({ route, stage: 'switching', chars: 0, tried: skip.length, why: reason });
  }
}

/** Read one model's stream until it finishes or breaks its budget. Returns the answer text, or why it was abandoned. */
async function read(body: ReadableStream<any>, route: string, tried: number, o: Opts): Promise<{ raw: string; why?: string }> {
  const rd = body.pipeThrough(new TextDecoderStream()).getReader();
  const start = Date.now();
  let buf = '', raw = '', th = '', last = start, why = '';
  const kill = (w: string) => { why = w; rd.cancel().catch(() => {}); };
  const tick = setInterval(() => {
    if (Date.now() - last > STALL_MS) kill('stalled for 25 s');
    else if (Date.now() - start > MODEL_MS) kill('went over its 100 s budget');
  }, 1000);
  try {
    o.onProgress?.({ route, stage: 'waiting', chars: 0, tried });
    for (;;) {
      const { value, done } = await rd.read();
      if (done || why) break;
      last = Date.now(); buf += value;
      const parts = buf.split('\n'); buf = parts.pop()!;
      for (const line of parts) {
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (!data || data === '[DONE]') continue;
        try {
          const d = JSON.parse(data).choices?.[0]?.delta || {};
          const r1 = d.reasoning_content ?? d.reasoning;
          if (r1) th += r1;
          if (d.content) raw += d.content;
        } catch { /* keep-alives */ }
      }
      const m = raw.match(/^\s*<think>([\s\S]*?)(<\/think>|$)/), thinking = th + (m ? m[1] : '');
      const answer = m ? raw.slice(m[0].length) : raw;
      o.onThink?.(thinking);
      o.onProgress?.({ route, stage: answer.trim() ? 'writing' : 'thinking', chars: answer.length, tried });
      if (!answer.trim() && thinking.length > THINK_CAP) { kill('kept reasoning without answering'); break; }
    }
  } finally { clearInterval(tick); }
  return why ? { raw: '', why } : { raw };
}
