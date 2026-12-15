import { useEffect, useState } from 'preact/hooks';
import '../../styles/modules.css';
import { loadAllReading } from '../../lib/content';
import { api, fmtBand, fmtDate } from '../../lib/api';
import { profile } from '../../lib/profile';
import { Icon } from '../../components/Icon';
import { useTitle } from '../../components/ui';
import { QTYPE_NAMES, questionCount, type ReadingTest, type QType } from '../../../shared/exam';
import { bandTable } from '../../../shared/bands';

const DRILLS: QType[] = ['tfng', 'ynng', 'matching_headings', 'matching_info', 'matching_features', 'sentence_endings', 'mcq', 'mcq_multi', 'summary_completion', 'sentence_completion', 'diagram_label', 'short_answer'];
type Row = { id: string; mode: string; content_id: string; raw_score: number; max_score: number; band: number; created_at: number };

export function ReadingIndex() {
  useTitle('Reading');
  const [tests, setTests] = useState<ReadingTest[] | null>(null), [hist, setHist] = useState<Row[]>([]);
  useEffect(() => { loadAllReading().then(setTests); api<Row[]>('/api/skills?skill=reading').then(setHist).catch(() => {}); }, []);
  const weak = new Map((profile.value?.weak || []).filter(w => w.skill === 'reading').map(w => [w.tag, w]));
  const counts: Record<string, number> = {};
  tests?.forEach(t => t.passages.forEach(p => p.groups.forEach(g => (counts[g.type] = (counts[g.type] || 0) + g.items.length))));
  const est = profile.value?.skills.reading;

  return <div class="wrap page">
    <header class="pagehead">
      <div><p class="eyebrow pen">Academic Reading · 60 minutes · 40 questions</p><h1>Reading</h1>
        <p class="muted">Three passages on a split screen, the way the computer test looks. Highlight as you read, flag what you want to revisit, and see the exact sentence behind every answer when you finish.</p></div>
      <div class="kpi"><span class="eyebrow">Estimated band</span><span class="stamp">{fmtBand(est?.band)}</span><span class="small muted">{est?.n ? `from ${est.n} attempt${est.n > 1 ? 's' : ''}` : 'Take a test to get one'}</span></div>
    </header>

    <section class="block0" aria-labelledby="full">
      <h2 id="full" class="h-sec">Full tests</h2>
      <div class="ledger-list">
        {(tests || [null, null, null]).map((t, i) => {
          if (!t) return <div class="lrow skeleton" key={i} />;
          const done = hist.filter(h => h.content_id === t.id), best = done.reduce((a, h) => Math.max(a, h.band), 0);
          const inProgress = !!localStorage.getItem(`reading:${t.id}`) && !JSON.parse(localStorage.getItem(`reading:${t.id}`) || '{}').marked;
          return <a class="lrow" href={`/reading/${t.id}`} key={t.id}>
            <span class="lnum mono">{String(i + 1).padStart(2, '0')}</span>
            <span class="lmain"><b>{t.title}</b><span class="small muted">{t.passages.map(p => p.title).join(' · ')}</span></span>
            <span class="lmeta">{inProgress ? <span class="badge link">In progress</span> : done.length ? <span class="badge ok">Best {best.toFixed(1)}</span> : <span class="badge">{questionCount(t.passages.flatMap(p => p.groups))} questions</span>}</span>
            <Icon name="arrow" size={18} />
          </a>;
        })}
      </div>
    </section>

    <section class="block0" aria-labelledby="drills">
      <h2 id="drills" class="h-sec">10-minute drills by question type</h2>
      <p class="muted small" style="max-width:60ch">Each drill pulls one question type from all three tests. Score 90% or more three times in a row and that weak spot retires.</p>
      <div class="drillgrid">{DRILLS.filter(d => counts[d] || !tests).map(d => {
        const w = weak.get(d);
        return <a class={`drill ${w ? 'weak' : ''}`} href={`/reading/drill/${d}`} key={d}>
          <span class="dname">{QTYPE_NAMES[d]}</span>
          <span class="small muted">{counts[d] || '…'} questions in the bank</span>
          {w && <span class="dweak"><Icon name="target" size={14} />{w.misses} missed · {w.clear_streak}/3 cleared</span>}
        </a>;
      })}</div>
    </section>

    <div class="cols-2">
      <section aria-labelledby="past">
        <h2 id="past" class="h-sec">Your attempts</h2>
        {hist.length === 0 ? <p class="empty">No reading attempts yet. Start with Practice Test 1; it takes an hour.</p> :
          <table class="ledger"><thead><tr><th>Date</th><th>Test</th><th>Score</th><th>Band</th></tr></thead><tbody>
            {hist.slice(0, 10).map(h => <tr key={h.id}><td class="mono">{fmtDate(h.created_at)}</td>
              <td>{h.content_id.startsWith('drill:') ? `Drill · ${QTYPE_NAMES[h.content_id.slice(6) as QType] || h.content_id.slice(6)}` : tests?.find(t => t.id === h.content_id)?.title || h.content_id}</td>
              <td class="mono">{h.raw_score}/{h.max_score}</td><td class="mono">{fmtBand(h.band)}</td></tr>)}
          </tbody></table>}
      </section>
      <section aria-labelledby="conv">
        <h2 id="conv" class="h-sec">How raw scores become bands</h2>
        <table class="ledger compact"><thead><tr><th>Correct out of 40</th><th>Band</th></tr></thead><tbody>
          {bandTable('reading').slice(0, 11).map(([f, b], i, a) => <tr key={b}><td class="mono">{i === 0 ? '39–40' : `${f}–${a[i - 1][0] - 1}`}</td><td class="mono">{b.toFixed(1)}</td></tr>)}
        </tbody></table>
        <p class="small muted">Typical Academic conversion. Answers are marked strictly: spelling counts, word limits count, US and UK spellings both accepted.</p>
      </section>
    </div>
  </div>;
}
