import { useEffect, useState } from 'preact/hooks';
import { adminApi, fmtBand, fmtDate } from '../lib/api';
import { task1, task2 } from '../../shared/content';
import { words } from '../../shared/grade';
import { Modal, Seg, toast } from '../components/ui';

type Sample = { id: number; task: 'T1' | 'T2'; prompt_id: string; expected: number; label: string | null; essay: string; created_at: number };
type Run = { id?: number; sample_id: number; route: string; expected: number; band: number | null; bands: string | null; ok: number; ms: number; error: string | null; raw?: string; created_at?: number };
const short = (id: string) => id.split('/').pop() || id;
const BANDS = [9, 8, 7, 6, 5, 4, 3];

/** Band benchmark: paste essays that should earn a known band, send them straight to one model or every enabled one, compare. */
export function Bench({ routes, onErr }: { routes: { id: string; on: boolean }[]; onErr: (m: string) => void }) {
  const [data, setData] = useState<{ samples: Sample[]; runs: Run[] } | null>(null);
  const [task, setTask] = useState<'T1' | 'T2'>('T2'), [pid, setPid] = useState(task2[0].id), [expected, setExpected] = useState(7);
  const [label, setLabel] = useState(''), [essay, setEssay] = useState('');
  const [model, setModel] = useState('all'), [busy, setBusy] = useState(''), [raw, setRaw] = useState<{ title: string; text: string } | null>(null);
  const load = () => adminApi('bench').then(setData).catch(e => onErr(e.message));
  useEffect(() => { load(); }, []);
  const enabled = routes.filter(r => r.on).map(r => r.id);
  const targets = model === 'all' ? enabled : [model];

  async function runAll(samples: Sample[]) {
    const jobs = samples.flatMap(s => targets.map(r => [s, r] as const));
    let done = 0;
    const next = async (): Promise<void> => {
      const j = jobs.shift(); if (!j) return;
      setBusy(`Running ${++done} of ${done + jobs.length}: ${short(j[1])} on ${j[0].label || '#' + j[0].id}`);
      try { await adminApi('bench/run', { sampleId: j[0].id, route: j[1] }); } catch (e: any) { onErr(e.message); }
      await load(); return next();
    };
    await Promise.all([next(), next()]); // two at a time keeps it quick without tripping rate limits
    setBusy(''); toast('Benchmark finished.');
  }
  async function add() {
    try { await adminApi('bench/sample', { task, promptId: pid, expected, label, essay }); setEssay(''); setLabel(''); toast('Sample saved.'); load(); }
    catch (e: any) { onErr(e.message); }
  }
  if (!data) return <p class="muted" aria-busy="true">Loading the benchmark…</p>;

  // Summary per model: mean absolute error against the expected band, average time, failures.
  const by = new Map<string, Run[]>();
  for (const r of data.runs) by.set(r.route, [...(by.get(r.route) || []), r]);
  const latest = new Map<string, Run>(); // newest run per sample+model
  for (const r of data.runs) if (!latest.has(`${r.sample_id}|${r.route}`)) latest.set(`${r.sample_id}|${r.route}`, r);
  const pool = task === 'T1' ? task1.map(t => ({ id: t.id, text: t.title })) : task2.map(t => ({ id: t.id, text: t.text }));

  return <div class="bench">
    <section class="card">
      <h2>Add a sample essay</h2>
      <p class="muted small">Paste an answer you know the band of. It goes to the model with exactly the prompt and instructions real users get.</p>
      <div class="row" style="align-items:center">
        <Seg label="Task" value={task} options={[['T1', 'Task 1'], ['T2', 'Task 2']]} onChange={t => { setTask(t); setPid((t === 'T1' ? task1 : task2)[0].id); }} />
        <div class="field" style="margin:0;flex:1;min-width:220px"><label for="bp">Prompt</label>
          <select id="bp" value={pid} onChange={e => setPid(e.currentTarget.value)}>{pool.map(p => <option key={p.id} value={p.id}>{p.text.slice(0, 90)}</option>)}</select></div>
      </div>
      <div class="row" style="margin-top:10px;align-items:end">
        <div class="field" style="margin:0"><label>Expected band</label>
          <div class="seg" role="radiogroup" aria-label="Expected band">{BANDS.map(b => <button key={b} role="radio" aria-checked={expected === b} onClick={() => setExpected(b)}>{b}</button>)}</div></div>
        <div class="field" style="margin:0;width:110px"><label for="bx">Or exact</label><input id="bx" type="number" min={0} max={9} step={0.5} value={expected} onInput={e => setExpected(+e.currentTarget.value)} /></div>
        <div class="field" style="margin:0;flex:1;min-width:180px"><label for="bl">Label (optional)</label><input id="bl" type="text" value={label} placeholder="e.g. Cambridge 7 sample" onInput={e => setLabel(e.currentTarget.value)} /></div>
      </div>
      <div class="field" style="margin-top:10px"><label for="be">Essay <span class="muted">· {words(essay)} words</span></label>
        <textarea id="be" class="input" rows={8} value={essay} onInput={e => setEssay(e.currentTarget.value)} placeholder="Paste the sample answer. Keep blank lines between paragraphs." /></div>
      <button class="btn" disabled={words(essay) < 20} onClick={add}>Save sample</button>
    </section>

    <section class="card">
      <div class="row" style="align-items:end;justify-content:space-between">
        <h2 style="margin:0">Samples ({data.samples.length})</h2>
        <div class="row" style="align-items:end">
          <div class="field" style="margin:0;min-width:240px"><label for="bm">Send to</label>
            <select id="bm" value={model} onChange={e => setModel(e.currentTarget.value)}>
              <option value="all">Every enabled model ({enabled.length})</option>
              {routes.map(r => <option key={r.id} value={r.id}>{short(r.id)}{r.on ? '' : ' (off)'}</option>)}</select></div>
          <button class="btn" disabled={!!busy || !data.samples.length} onClick={() => runAll(data.samples)}>Run every sample</button>
        </div>
      </div>
      {busy && <p class="small note-box" aria-live="polite">{busy}</p>}
      {data.samples.length === 0 ? <p class="empty">No samples yet. Add a few essays above, ideally one per band.</p> :
        <div class="scroll-x"><table><thead><tr><th>Sample</th><th>Task</th><th>Expected</th>{targets.map(r => <th key={r} title={r}>{short(r)}</th>)}<th /></tr></thead><tbody>
          {data.samples.map(s => <tr key={s.id}>
            <td><b>{s.label || `Sample ${s.id}`}</b><span class="small muted"> · {words(s.essay)} words · {fmtDate(s.created_at)}</span></td>
            <td class="mono small">{s.task}</td><td class="mono"><b>{fmtBand(s.expected)}</b></td>
            {targets.map(r => { const x = latest.get(`${s.id}|${r}`); if (!x) return <td key={r} class="muted small">–</td>;
              const d = x.band == null ? null : x.band - s.expected;
              return <td key={r}><button class="link mono" title={x.bands ? `TR/CC/LR/GRA ${Object.values(JSON.parse(x.bands)).join(' / ')}` : x.error || ''}
                onClick={() => adminApi(`bench/raw?id=${x.id}`).then(v => setRaw({ title: `${short(r)} on ${s.label || 'sample ' + s.id}`, text: v.raw || x.error || '(empty)' }))}>
                {x.band == null ? <span style="color:var(--bad)">fail</span> : <>{fmtBand(x.band)} <span class={`diff ${d === 0 ? 'ok' : Math.abs(d!) >= 1 ? 'bad' : ''}`}>{d! > 0 ? '+' : ''}{d!.toFixed(1)}</span></>}</button>
                <span class="rstat">{(x.ms / 1000).toFixed(1)}s</span></td>; })}
            <td class="row" style="gap:6px;flex-wrap:nowrap">
              <button class="btn ghost sm" disabled={!!busy} onClick={() => runAll([s])}>Run</button>
              <button class="link small" onClick={() => confirm('Delete this sample and its runs?') && adminApi('bench/delete', { id: s.id }).then(load)}>Delete</button></td>
          </tr>)}
        </tbody></table></div>}
    </section>

    <section class="card">
      <div class="row" style="align-items:center;justify-content:space-between"><h2 style="margin:0">Model scorecard</h2>
        {data.runs.length > 0 && <button class="link small" onClick={() => confirm('Clear every benchmark run? Samples stay.') && adminApi('bench/clear', {}).then(load)}>Clear runs</button>}</div>
      <p class="muted small">Off by is the average distance from the expected band (lower is better). Bias shows whether a model marks high (+) or low (−).</p>
      {by.size === 0 ? <p class="empty">Run the samples to see how each model marks.</p> :
        <div class="scroll-x"><table><thead><tr><th>Model</th><th>Runs</th><th>Off by</th><th>Bias</th><th>Exact</th><th>Avg time</th><th>Failed</th></tr></thead><tbody>
          {[...by.entries()].map(([r, rs]) => { const ok = rs.filter(x => x.band != null), dd = ok.map(x => x.band! - x.expected);
            const mae = dd.length ? dd.reduce((a, b) => a + Math.abs(b), 0) / dd.length : null, bias = dd.length ? dd.reduce((a, b) => a + b, 0) / dd.length : null;
            return [r, rs, ok, mae, bias, dd] as const; }).sort((a, b) => (a[3] ?? 99) - (b[3] ?? 99)).map(([r, rs, ok, mae, bias, dd]) =>
            <tr key={r}><td class="mono small" title={r}>{short(r)}</td><td class="mono">{rs.length}</td>
              <td class="mono"><b>{mae == null ? '–' : mae.toFixed(2)}</b></td><td class="mono">{bias == null ? '–' : (bias > 0 ? '+' : '') + bias.toFixed(2)}</td>
              <td class="mono">{dd.filter(d => d === 0).length}/{ok.length}</td><td class="mono">{(rs.reduce((a, x) => a + x.ms, 0) / rs.length / 1000).toFixed(1)}s</td>
              <td class="mono" style={{ color: rs.length - ok.length ? 'var(--bad)' : '' }}>{rs.length - ok.length}</td></tr>)}
        </tbody></table></div>}
    </section>

    {raw && <Modal label="Raw model answer" onClose={() => setRaw(null)} class="wide"><div class="mhead"><h2 style="margin:0">{raw.title}</h2></div>
      <div class="mbody"><pre class="rawpre">{raw.text}</pre><button class="btn ghost sm" onClick={() => setRaw(null)}>Close</button></div></Modal>}
  </div>;
}
