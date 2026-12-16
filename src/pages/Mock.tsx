import { touchSession } from '../lib/sessions';
import { useEffect, useState } from 'preact/hooks';
import '../styles/modules.css';
import { api, fmtBand, fmtDate } from '../lib/api';
import { profile, loadProfile } from '../lib/profile';
import { readingIds, listeningIds } from '../lib/content';
import { Icon } from '../components/Icon';
import { useTitle, toast } from '../components/ui';
import { overall } from '../../shared/bands';

type M = { started: number; listening: string; reading: string; bands: { listening?: number; reading?: number; writing?: number }; saved?: boolean };
const KEY = 'mock';
const read = (): M | null => { try { return JSON.parse(localStorage.getItem(KEY) || ''); } catch { return null; } };

/** Called by Listening, Reading and the Writing mock when they finish: records the band if a mock is running and the test is the mock's. */
export function mockRecord(skill: 'listening' | 'reading' | 'writing', band: number, testId?: string) {
  const m = read();
  if (!m || m.saved || m.bands[skill] != null) return;
  if (testId && skill !== 'writing' && m[skill] !== testId) return;
  m.bands[skill] = band; localStorage.setItem(KEY, JSON.stringify(m));
}
export const mockActive = () => { const m = read(); return !!m && !m.saved; };

const STAGES = [
  { k: 'listening' as const, label: 'Listening', mins: 30, href: (m: M) => `/listening/${m.listening}`, note: 'Exam mode: the recording plays once.' },
  { k: 'reading' as const, label: 'Reading', mins: 60, href: (m: M) => `/reading/${m.reading}`, note: 'Three passages, 40 questions.' },
  { k: 'writing' as const, label: 'Writing', mins: 60, href: () => '/write/mock', note: 'Task 1 and Task 2 under one clock.' },
];

export function Mock(_: { run: boolean }) {
  useTitle('Full mock');
  const [m, setM] = useState<M | null>(read), [hist, setHist] = useState<any[]>([]);
  useEffect(() => { api<any[]>('/api/skills?skill=mock').then(setHist).catch(() => {}); }, []);
  const start = () => {
    const pickL = listeningIds[Math.floor(Math.random() * listeningIds.length)], pickR = readingIds[Math.floor(Math.random() * readingIds.length)];
    ['reading:' + pickR, 'listening:' + pickL, 'writemock'].forEach(k => { localStorage.removeItem(k); sessionStorage.removeItem(k + ':t'); });
    const x: M = { started: Date.now(), listening: pickL, reading: pickR, bands: {} };
    localStorage.setItem(KEY, JSON.stringify(x)); setM(x);
    touchSession({ id: KEY, title: 'Full mock', href: '/mock', detail: 'Listening, reading and writing' });
  };
  const speaking = profile.value?.skills.speaking.band ?? null;
  const all = m && STAGES.every(s => m.bands[s.k] != null);
  const ov = m ? overall({ ...m.bands, speaking }) : null;
  useEffect(() => {
    if (!m || !all || m.saved || !ov?.band) return;
    api('/api/skills', { skill: 'mock', mode: 'full', contentId: `${m.listening}+${m.reading}`, band: ov.band, answers: { bands: m.bands, speaking } })
      .then(() => { const x = { ...m, saved: true }; localStorage.setItem(KEY, JSON.stringify(x)); setM(x); loadProfile(); toast('Mock report saved.'); }).catch(() => {});
  }, [all]);
  const next = m && STAGES.find(s => m.bands[s.k] == null);

  return <div class="wrap page">
    <header class="pagehead"><div><p class="eyebrow pen">Full mock · about 2 hours 30 minutes</p><h1>Full mock exam</h1>
      <p class="muted">Listening, Reading and Writing in the real order and timings, then one report card. Speaking comes from your latest logged band, as it is usually taken on a different day.</p></div></header>
    {!m ? <div class="cols-2"><section>
      <ol class="steps mock-steps">{STAGES.map((s, i) => <li key={s.k}><span class="mono">{i + 1}</span><div><b>{s.label} · {s.mins} minutes</b><span>{s.note}</span></div></li>)}</ol>
      <div class="row" style="margin-top:20px"><button class="btn pen" onClick={start}>Start the mock<Icon name="arrow" size={16} /></button></div>
      <p class="small muted">You can take a break between sections. Writing uses two of today's markings.</p>
    </section><MockHistory hist={hist} /></div> : <div class="cols-2"><section>
      <div class="ledger-list">{STAGES.map((s, i) => {
        const b = m.bands[s.k], isNext = next?.k === s.k;
        return <div class="lrow" key={s.k} style={isNext ? 'box-shadow: inset 3px 0 var(--pen)' : ''}>
          <span class="lnum mono">{i + 1}</span>
          <span class="lmain"><b>{s.label}</b><span class="small muted">{s.mins} min · {s.note}</span></span>
          <span class="lmeta">{b != null ? <span class="badge ok">Band {fmtBand(b)}</span> : isNext ? <a class="btn sm pen" href={s.href(m)}>Begin</a> : <span class="badge">Waiting</span>}</span><span />
        </div>;
      })}</div>
      {all && ov && <div class="scorecard" style="margin-top:24px"><div><p class="eyebrow">{ov.label}</p><div class="big">{fmtBand(ov.band)}</div></div>
        <div class="typebars">{(['listening', 'reading', 'writing'] as const).map(k => <div class="tb" key={k}><span style="text-transform:capitalize">{k}</span><span /><span>{fmtBand(m.bands[k])}</span></div>)}
          <div class="tb"><span>Speaking {speaking == null ? '(not logged)' : '(latest logged)'}</span><span /><span>{fmtBand(speaking)}</span></div></div></div>}
      <div class="row" style="margin-top:20px">{all ? <button class="btn" onClick={() => { localStorage.removeItem(KEY); setM(null); }}>Start another mock</button>
        : <button class="link small" onClick={() => { if (confirm('Abandon this mock? Finished sections stay in your history.')) { localStorage.removeItem(KEY); setM(null); } }}>Abandon this mock</button>}</div>
    </section><MockHistory hist={hist} /></div>}
  </div>;
}

const MockHistory = ({ hist }: { hist: any[] }) => <section><h2 class="h-sec">Past mocks</h2>
  {hist.length === 0 ? <p class="empty">No full mocks yet. Two weeks before your exam, do one a week.</p> :
    <table class="ledger"><tbody>{hist.map(h => <tr key={h.id}><td class="mono">{fmtDate(h.created_at)}</td><td>Full mock</td><td class="mono">{fmtBand(h.band)}</td></tr>)}</tbody></table>}</section>;
