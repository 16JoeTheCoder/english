import { useEffect, useState } from 'preact/hooks';
import '../../styles/modules.css';
import { loadAllListening } from '../../lib/content';
import { api, fmtBand, fmtDate } from '../../lib/api';
import { profile } from '../../lib/profile';
import { Icon } from '../../components/Icon';
import { useTitle } from '../../components/ui';
import { VOICES, type ListeningTest } from '../../../shared/exam';
import { bandTable } from '../../../shared/bands';

type Row = { id: string; mode: string; content_id: string; raw_score: number; max_score: number; band: number; created_at: number };
const PARTS = [
  [1, 'Everyday conversation', 'Forms and notes: names spelled out, numbers corrected mid-sentence.'],
  [2, 'Monologue in a social setting', 'Maps, plans and multiple choice: follow directions and ruled-out options.'],
  [3, 'Academic discussion', 'Two or three speakers agreeing and disagreeing. Track who thinks what.'],
  [4, 'University lecture', 'Ten gaps, one speaker, no break. Note-taking under pressure.'],
] as const;

export function ListeningIndex() {
  useTitle('Listening');
  const [tests, setTests] = useState<ListeningTest[] | null>(null), [hist, setHist] = useState<Row[]>([]);
  useEffect(() => { loadAllListening().then(setTests); api<Row[]>('/api/skills?skill=listening').then(setHist).catch(() => {}); }, []);
  const est = profile.value?.skills.listening;
  const weak = new Map((profile.value?.weak || []).filter(w => w.skill === 'listening').map(w => [w.tag, w]));
  return <div class="wrap page">
    <header class="pagehead">
      <div><p class="eyebrow pen">Academic Listening · 4 parts · 40 questions</p><h1>Listening</h1>
        <p class="muted">Australian, British and American voices. Take a test in exam mode, where the recording plays once, or open it in practice mode to slow down, loop a line and read along.</p></div>
      <div class="kpi"><span class="eyebrow">Estimated band</span><span class="stamp">{fmtBand(est?.band)}</span><span class="small muted">{est?.n ? `from ${est.n} attempt${est.n > 1 ? 's' : ''}` : 'Take a test to get one'}</span></div>
    </header>
    <section class="block0">
      <h2 class="h-sec">Full tests</h2>
      <div class="ledger-list">{(tests || [null, null]).map((t, i) => {
        if (!t) return <div class="lrow skeleton" key={i} />;
        const done = hist.filter(h => h.content_id === t.id), best = done.reduce((a, h) => Math.max(a, h.band), 0);
        const accents = [...new Set(t.parts.flatMap(p => p.speakers.map(s => VOICES[s.voice].accent)))].join(' · ');
        return <a class="lrow" href={`/listening/${t.id}`} key={t.id}>
          <span class="lnum mono">{String(i + 1).padStart(2, '0')}</span>
          <span class="lmain"><b>{t.title}</b><span class="small muted">{t.parts.map(p => p.title).join(' · ')}</span></span>
          <span class="lmeta">{done.length ? <span class="badge ok">Best {best.toFixed(1)}</span> : <span class="badge">{accents}</span>}</span>
          <Icon name="arrow" size={18} />
        </a>;
      })}</div>
    </section>
    <section class="block0">
      <h2 class="h-sec">Drill one part</h2>
      <div class="drillgrid">{PARTS.map(([n, name, d]) => {
        const w = weak.get(`part${n}`);
        return <a class={`drill ${w ? 'weak' : ''}`} href={`/listening/drill/${n}`} key={n}>
          <span class="eyebrow pen" style="margin:0">Part {n}</span><span class="dname">{name}</span><span class="small muted">{d}</span>
          {w && <span class="dweak"><Icon name="target" size={14} />{w.misses} missed · {w.clear_streak}/3 cleared</span>}
        </a>;
      })}</div>
    </section>
    <div class="cols-2">
      <section><h2 class="h-sec">Your attempts</h2>
        {hist.length === 0 ? <p class="empty">No listening attempts yet. Put on headphones and start Practice Test 1.</p> :
          <table class="ledger"><thead><tr><th>Date</th><th>Test</th><th>Mode</th><th>Score</th><th>Band</th></tr></thead><tbody>
            {hist.slice(0, 10).map(h => <tr key={h.id}><td class="mono">{fmtDate(h.created_at)}</td>
              <td>{h.content_id.startsWith('drill:') ? `Part ${h.content_id.slice(6)} drill` : tests?.find(t => t.id === h.content_id)?.title || h.content_id}</td>
              <td class="small">{h.mode === 'full' ? 'Exam' : h.mode === 'drill' ? 'Drill' : 'Practice'}</td>
              <td class="mono">{h.raw_score}/{h.max_score}</td><td class="mono">{fmtBand(h.band)}</td></tr>)}
          </tbody></table>}
      </section>
      <section><h2 class="h-sec">Raw score to band</h2>
        <table class="ledger compact"><thead><tr><th>Correct out of 40</th><th>Band</th></tr></thead><tbody>
          {bandTable('listening').slice(0, 11).map(([f, b], i, a) => <tr key={b}><td class="mono">{i === 0 ? '39–40' : `${f}–${a[i - 1][0] - 1}`}</td><td class="mono">{b.toFixed(1)}</td></tr>)}
        </tbody></table>
        <p class="small muted">Audio streams from studio recordings when they are uploaded, otherwise from synthesised voices.</p>
      </section>
    </div>
  </div>;
}
