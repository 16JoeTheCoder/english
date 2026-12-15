import { useEffect, useState } from 'preact/hooks';
import '../styles/modules.css';
import { api, apiDelete, apiPatch, fmtBand, fmtDate, type Attempt } from '../lib/api';
import { nav, query } from '../lib/router';
import { useTitle, toast } from '../components/ui';
import { contentName } from './Desk';
import { task1, task2 } from '../../shared/content';
import { writingBand } from '../../shared/grade';

type Sk = { id: string; skill: string; mode: string; content_id: string; raw_score: number | null; max_score: number | null; band: number; self_reported: number; created_at: number };
type Row = { id: string; skill: string; label: string; detail: string; score: string; band: number; at: number; href: string | null };
type V = { id: string; source_skill: string; original: string; upgrade: string; note: string; mastered: number; created_at: number };
const FILTERS: [string, string][] = [['all', 'All'], ['reading', 'Reading'], ['listening', 'Listening'], ['writing', 'Writing'], ['speaking', 'Speaking']];

export function History() {
  const tab = query().get('tab') === 'vocab' || location.pathname === '/vocab' ? 'vocab' : 'history';
  useTitle(tab === 'vocab' ? 'Vocabulary bank' : 'History');
  return <div class="wrap page">
    <header class="pagehead"><div><p class="eyebrow">Your record</p><h1>{tab === 'vocab' ? 'Vocabulary bank' : 'History'}</h1></div></header>
    <div class="tabsline" role="tablist">
      <button role="tab" aria-selected={tab === 'history'} onClick={() => nav('/history')}>All attempts</button>
      <button role="tab" aria-selected={tab === 'vocab'} onClick={() => nav('/history?tab=vocab')}>Vocabulary bank</button>
    </div>
    {tab === 'vocab' ? <Vocab /> : <Attempts />}
  </div>;
}

function Attempts() {
  const [rows, setRows] = useState<Row[] | null>(null), [f, setF] = useState('all'), [w, setW] = useState<{ t1?: number; t2?: number }>({});
  useEffect(() => {
    Promise.all([api<Attempt[]>('/api/attempts').catch(() => []), api<Sk[]>('/api/skills').catch(() => [])]).then(([wr, sk]) => {
      setW({ t1: wr.find(a => a.task === 'T1')?.band, t2: wr.find(a => a.task === 'T2')?.band });
      const a: Row[] = wr.map(x => ({ id: x.id, skill: 'writing', label: contentName('writing', x.prompt_id, x.task) + (x.parent_id ? ' · revised' : ''),
        detail: x.task === 'T1' ? task1.find(t => t.id === x.prompt_id)?.title || '' : task2.find(t => t.id === x.prompt_id)?.text || '', score: '–', band: x.band, at: x.created_at, href: `/result/${x.id}` }));
      const b: Row[] = sk.map(x => ({ id: x.id, skill: x.skill, label: contentName(x.skill, x.content_id, x.mode), detail: x.mode === 'full' ? 'Exam conditions' : x.mode === 'drill' ? 'Drill' : x.self_reported ? 'Self-reported' : x.mode,
        score: x.raw_score != null ? `${x.raw_score}/${x.max_score}` : '–', band: x.band, at: x.created_at,
        href: (x.skill === 'reading' || x.skill === 'listening') && !x.content_id.startsWith('drill') ? `/${x.skill}/${x.content_id}` : null }));
      setRows([...a, ...b].sort((p, q) => q.at - p.at));
    });
  }, []);
  if (!rows) return <div aria-busy="true" class="muted">Loading…</div>;
  const list = rows.filter(r => f === 'all' || r.skill === f);
  return <>
    <div class="row" style="margin-bottom:16px;justify-content:space-between;align-items:center">
      <div class="seg" role="group" aria-label="Filter">{FILTERS.map(([k, l]) => <button key={k} aria-pressed={f === k} onClick={() => setF(k)}>{l}</button>)}</div>
      <span class="small muted">Writing band {fmtBand(writingBand(w.t1, w.t2))} from your latest Task 1 ({fmtBand(w.t1)}) and Task 2 ({fmtBand(w.t2)}); Task 2 counts twice.</span>
    </div>
    {list.length === 0 ? <p class="empty">Nothing here yet.</p> :
      <div class="scroll-x"><table class="ledger"><thead><tr><th>Date</th><th>Skill</th><th>Attempt</th><th>Score</th><th>Band</th><th /></tr></thead><tbody>
        {list.map(r => <tr key={r.id}><td class="mono">{fmtDate(r.at)}</td><td style="text-transform:capitalize">{r.skill}</td>
          <td><div>{r.label}</div>{r.detail && <div class="small muted" style="max-width:56ch;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">{r.detail}</div>}</td>
          <td class="mono">{r.score}</td><td class="mono">{fmtBand(r.band)}</td><td>{r.href && <a href={r.href}>Open</a>}</td></tr>)}
      </tbody></table></div>}
  </>;
}

function Vocab() {
  const [list, setList] = useState<V[] | null>(null), [show, setShow] = useState<'todo' | 'all'>('todo');
  const load = () => api<V[]>('/api/vocab').then(setList).catch(() => setList([]));
  useEffect(() => { load(); }, []);
  if (!list) return <div aria-busy="true" class="muted">Loading…</div>;
  const items = list.filter(v => show === 'all' || !v.mastered);
  const flip = (v: V) => { setList(list.map(x => x.id === v.id ? { ...x, mastered: x.mastered ? 0 : 1 } : x)); apiPatch('/api/vocab', { id: v.id, mastered: !v.mastered }).catch(() => load()); };
  const del = (v: V) => { setList(list.filter(x => x.id !== v.id)); apiDelete(`/api/vocab?id=${encodeURIComponent(v.id)}`).then(() => toast('Removed.')).catch(() => load()); };
  return <>
    <div class="row" style="margin-bottom:16px;justify-content:space-between;align-items:center">
      <div class="seg" role="group" aria-label="Show"><button aria-pressed={show === 'todo'} onClick={() => setShow('todo')}>Learning ({list.filter(v => !v.mastered).length})</button>
        <button aria-pressed={show === 'all'} onClick={() => setShow('all')}>All ({list.length})</button></div>
      <span class="small muted">Save upgrades from your marked essays and the speaking coach. Use each one in your next answer, then tick it off.</span>
    </div>
    {items.length === 0 ? <p class="empty">{list.length ? 'Everything here is mastered.' : 'No saved phrases yet. On a marked essay, press “Save” beside a vocabulary note.'}</p> :
      <div class="vocab">{items.map(v => <div class={`vitem ${v.mastered ? 'mastered' : ''}`} key={v.id}>
        <div><span class="eyebrow" style="margin:0">{v.source_skill} · {fmtDate(v.created_at)}</span>{v.original && <div class="orig">{v.original}</div>}</div>
        <div><div class="up">{v.upgrade}</div>{v.note && <div class="small muted">{v.note}</div>}</div>
        <div class="row" style="gap:6px"><button class="btn ghost sm" onClick={() => flip(v)}>{v.mastered ? 'Unmark' : 'Mastered'}</button>
          <button class="link small" onClick={() => del(v)} aria-label={`Delete ${v.upgrade}`}>Delete</button></div>
      </div>)}</div>}
  </>;
}
