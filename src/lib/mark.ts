// Streams an essay through /api/grade, then saves the checked result. Retries once on an unreadable answer.
import { api } from './api';
import { token } from './auth';

export async function markEssay(o: { task: 'T1' | 'T2'; promptId: string; essay: string; parentId?: string | null; signal: AbortSignal; onThink?: (t: string) => void; onRetry?: () => void }) {
  const t0 = Date.now();
  async function grade() {
    const r = await fetch('/api/grade', {
      method: 'POST', signal: o.signal,
      headers: { authorization: `Bearer ${await token()}`, 'content-type': 'application/json' },
      body: JSON.stringify({ task: o.task, promptId: o.promptId, essay: o.essay }),
    });
    if (!r.ok || !r.body) throw new Error(((await r.json().catch(() => ({}))) as any).error || 'Marking failed.');
    const route = r.headers.get('x-route') || '?';
    const rd = r.body.pipeThrough(new TextDecoderStream()).getReader();
    let buf = '', raw = '', th = '';
    for (;;) {
      const { value, done } = await rd.read();
      if (done) break;
      buf += value;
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
      const m = raw.match(/^\s*<think>([\s\S]*?)(<\/think>|$)/);
      o.onThink?.(th + (m ? m[1] : ''));
    }
    return { raw, route };
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    const { raw, route } = await grade();
    try {
      const { id } = await api<{ id: string }>('/api/attempts', { task: o.task, promptId: o.promptId, essay: o.essay, raw, route, ms: Date.now() - t0, parentId: o.parentId || null });
      return id;
    } catch (e: any) { if (e.status !== 422 || attempt === 1) throw e; o.onRetry?.(); }
  }
  throw new Error('Marking failed.');
}
