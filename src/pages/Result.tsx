import { useEffect, useMemo, useState } from 'preact/hooks';
import { api, fmtBand, fmtDate } from '../lib/api';
import { Icon } from '../components/Icon';
import { toast, useTitle } from '../components/ui';
import { mockActive } from './Mock';
import { CRITERIA, type Result as R, type Crit } from '../../shared/grade';
import { task1, task2, t1Prompt } from '../../shared/content';

const NAMES: Record<Crit, [string, string]> = {
  TR: ['Task response', 'Task achievement'], CC: ['Coherence & cohesion', ''], LR: ['Lexical resource', ''], GRA: ['Grammar', ''],
};
const name = (c: Crit, t: 'T1' | 'T2') => (t === 'T1' && NAMES[c][1]) || NAMES[c][0];
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Place each note's quote in the essay; overlapping notes keep their place in the list only.
function segments(essay: string, notes: R['notes']) {
  const spans: { a: number; b: number; i: number }[] = [];
  notes.forEach((n, i) => {
    const m = new RegExp(n.quote.split(' ').map(esc).join('\\s+')).exec(essay);
    if (m && !spans.some(s => m.index < s.b && m.index + m[0].length > s.a)) spans.push({ a: m.index, b: m.index + m[0].length, i });
  });
  spans.sort((x, y) => x.a - y.a);
  const out: (string | { text: string; i: number })[] = []; let at = 0;
  for (const s of spans) { out.push(essay.slice(at, s.a), { text: essay.slice(s.a, s.b), i: s.i }); at = s.b; }
  out.push(essay.slice(at));
  return out;
}

export function Result({ id }: { id: string }) {
  const [a, setA] = useState<any>(null), [err, setErr] = useState('');
  const [filter, setFilter] = useState<Crit | null>(null), [open, setOpen] = useState<number | null>(null);
  useEffect(() => { api(`/api/attempts/${id}`).then(setA).catch(e => setErr(e.message)); }, [id]);
  const segs = useMemo(() => (a ? segments(a.essay, a.result.notes) : []), [a]);
  const [saved, setSaved] = useState<Set<string>>(new Set());
  useTitle(a ? `Band ${fmtBand(a.result.band)} · ${a.task === 'T1' ? 'Task 1' : 'Task 2'}` : 'Marked script');
  const keep = (k: string, original: string, upgrade: string, note: string) => api('/api/vocab', { source_skill: 'writing', original, upgrade, note })
    .then(() => { setSaved(new Set([...saved, k])); toast('Saved to your vocabulary bank.'); }).catch(e => toast(e.message));
  if (err) return <div class="wrap" style="padding:48px 24px"><p class="err">{err}</p></div>;
  if (!a) return <div class="wrap" style="padding:48px 24px" aria-busy="true"><p class="muted">Opening your script…</p></div>;
  const r: R = a.result, t: 'T1' | 'T2' = a.task;
  const prompt = t === 'T1' ? t1Prompt(task1.find(x => x.id === a.prompt_id)!) : task2.find(x => x.id === a.prompt_id)?.text;
  const show = (i: number) => { setOpen(i); document.getElementById(`n${i}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
  const delta = a.parent_band != null ? r.band - a.parent_band : null;

  return <div class="wrap resultpage">
    <div style="padding-top:32px">
      <p class="print-only mono small">Bandmate · examiner report sheet</p>
      <p class="mono small muted" style="margin:0">{t === 'T1' ? 'TASK 1' : 'TASK 2'} · {fmtDate(a.created_at)} · {Math.round((a.ms || 0) / 1000)}s</p>
      <h1 style="display:flex;gap:16px;align-items:baseline;flex-wrap:wrap">Band {fmtBand(r.band)}
        {delta != null && <span class="mono" style={{ fontSize: '1rem', color: delta >= 0 ? 'var(--ok)' : 'var(--pen)' }}>{delta >= 0 ? '+' : ''}{delta.toFixed(1)} on your last try</span>}</h1>
      <p class="muted" style="max-width:70ch">{prompt}</p>
      {r.short && <p class="flag">Under {t === 'T1' ? 150 : 250} words ({r.words}). In the real test this costs you marks in task response.</p>}
    </div>
    <div class="result">
      <article class="script" aria-label="Your marked essay">
        {segs.map((s, k) => typeof s === 'string' ? s : (() => {
          const n = r.notes[s.i], dim = filter && n.criterion !== filter;
          return <u key={k} class={`${dim ? 'dim' : ''} ${open === s.i ? 'on' : ''}`} style={{ '--c': `var(--c-${n.criterion})` } as any}
            tabIndex={0} {...{ role: "button" } as any} aria-label={`Note ${s.i + 1}: ${n.issue}`} onClick={() => show(s.i)} onKeyDown={e => e.key === 'Enter' && show(s.i)}>
            {s.text}<sup>{s.i + 1}</sup></u>;
        })())}
      </article>
      <aside class="side">
        <div class="crit" role="group" aria-label="Filter notes by criterion">
          {CRITERIA.map(c => <button key={c} style={{ '--c': `var(--c-${c})` } as any} aria-pressed={filter === c} onClick={() => setFilter(filter === c ? null : c)}>
            <b>{r.bands[c]}</b><span>{name(c, t)}</span></button>)}
        </div>
        {filter && <div class="note-box" style={{ borderColor: `var(--c-${filter})` }}>
          <p style="margin:0 0 6px"><b>{name(filter, t)}:</b> {r.criteria[filter].verdict}</p>
          <p class="small" style="margin:0"><b>For the next band:</b> {r.criteria[filter].next_band_needs}</p>
        </div>}
        {r.top_fixes.length > 0 && <div class="card">
          <h3>Three fixes that raise your band most</h3>
          <ol style="margin:0;padding-left:20px">{r.top_fixes.map((f, i) => <li key={i} style="margin-bottom:6px">{f}</li>)}</ol>
        </div>}
        <div>
          <h3>Notes ({r.notes.length})</h3>
          <ul class="notes">{r.notes.map((n, i) => (!filter || n.criterion === filter) && <li key={i} id={`n${i}`} class={open === i ? 'on' : ''} style={{ '--c': `var(--c-${n.criterion})` } as any}>
            <span class="pill">{i + 1} · {name(n.criterion, t)}{n.severity === 'major' ? ' · major' : ''}</span>
            <p style="margin:4px 0"><q>{n.quote}</q></p>
            <p style="margin:0 0 4px">{n.issue}</p>
            <p class="fix" style="margin:0">→ {n.fix}</p>
            {(n.criterion === 'LR' || n.criterion === 'GRA') && n.fix && <button class="link small no-print" disabled={saved.has('n' + i)} onClick={() => keep('n' + i, n.quote, n.fix, n.issue)}>
              {saved.has('n' + i) ? 'Saved to vocabulary bank' : 'Save to vocabulary bank'}</button>}
          </li>)}</ul>
        </div>
        {r.strengths.length > 0 && <div class="card">
          <h3>What worked</h3>
          {r.strengths.map((s, i) => <p key={i} class="small"><q style="font-family:var(--serif)">{s.quote}</q>. {s.why}</p>)}
        </div>}
        {r.rewrite.text && <div class="card">
          <h3>Paragraph {r.rewrite.paragraph}, one band higher</h3>
          <p style="font-family:var(--serif);margin:0">{r.rewrite.text}</p>
          <button class="link small no-print" style="margin-top:8px" disabled={saved.has('rw')} onClick={() => keep('rw', '', r.rewrite.text.slice(0, 400), `Paragraph ${r.rewrite.paragraph} rewritten one band higher`)}>
            {saved.has('rw') ? 'Saved to vocabulary bank' : 'Save rewrite to vocabulary bank'}</button>
        </div>}
        <div class="row no-print">
          {mockActive() && <a class="btn pen" href="/write/mock">Back to the writing mock</a>}
          <a class="btn" href={`/write/${t === 'T1' ? 1 : 2}?p=${a.prompt_id}&parent=${a.id}`}>Revise and resubmit</a>
          <button class="btn ghost" onClick={() => print()}><Icon name="print" size={16} />Print or save PDF</button>
          <a class="btn ghost" href={`/write/${t === 'T1' ? 1 : 2}?n=${Date.now()}`}>New question</a>
        </div>
        <p class="small muted">Marked by {a.route.split('/').pop()}. Practice marks are an estimate, not an official score.</p>
      </aside>
    </div>
  </div>;
}
