import { touchSession } from '../lib/sessions';
import { useEffect, useRef, useState } from 'preact/hooks';
import { task1, task2, t1Prompt, T2_TAIL, poolFor } from '../../shared/content';
import { profile } from '../lib/profile';
import { words, writingBand } from '../../shared/grade';
import { Chart } from '../components/Chart';
import { Icon } from '../components/Icon';
import { Seg, useCountdown, useTitle, Modal } from '../components/ui';
import { api, fmtBand, fmtClock } from '../lib/api';
import { markEssay } from '../lib/mark';
import { loadProfile } from '../lib/profile';
import { mockRecord } from './Mock';

type S = { t1: string; t2: string; e1: string; e2: string; ids?: { t1?: string; t2?: string }; bands?: { t1?: number; t2?: number } };
const KEY = 'writemock';
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/** Task 1 and Task 2 under one 60-minute clock; marked together; combined (T1 + 2×T2) / 3. */
export function WriteMock() {
  useTitle('Writing mock');
  const [s, setS] = useState<S>(() => { try { return JSON.parse(localStorage.getItem(KEY) || ''); } catch { return { t1: pick(poolFor(task1, profile.value?.writing_level ?? 2)).id, t2: pick(poolFor(task2, profile.value?.writing_level ?? 2)).id, e1: '', e2: '' }; } });
  const save = (x: S) => { setS(x); localStorage.setItem(KEY, JSON.stringify(x)); touchSession({ id: KEY, title: 'Writing mock', href: '/write/mock', detail: `${words(x.e1) + words(x.e2)} words so far` }); };
  const done = !!s.bands?.t1 && !!s.bands?.t2;
  const { left, reset } = useCountdown(KEY + ':t', 3600, !done);
  const [tab, setTab] = useState<'t1' | 't2'>('t1'), [view, setView] = useState<'prompt' | 'write'>('prompt');
  const [phase, setPhase] = useState<'write' | 'marking'>('write'), [step, setStep] = useState(''), [err, setErr] = useState(''), [confirm, setConfirm] = useState(false);
  const stop = useRef(new AbortController());
  const d1 = task1.find(x => x.id === s.t1)!, d2 = task2.find(x => x.id === s.t2)!;
  const w1 = words(s.e1), w2 = words(s.e2);
  useEffect(() => () => stop.current.abort(), []);

  async function submit() {
    setConfirm(false); setErr(''); setPhase('marking');
    try {
      const ids = { ...s.ids }, bands = { ...s.bands };
      if (!ids.t1) { setStep('Marking Task 1…'); ids.t1 = await markEssay({ task: 'T1', promptId: s.t1, essay: s.e1, signal: stop.current.signal }); bands.t1 = (await api(`/api/attempts/${ids.t1}`)).band; save({ ...s, ids, bands }); }
      if (!ids.t2) { setStep('Marking Task 2…'); ids.t2 = await markEssay({ task: 'T2', promptId: s.t2, essay: s.e2, signal: stop.current.signal }); bands.t2 = (await api(`/api/attempts/${ids.t2}`)).band; save({ ...s, ids, bands }); }
      mockRecord('writing', writingBand(bands.t1, bands.t2)!);
      loadProfile(); setPhase('write');
    } catch (e: any) { if (e?.name !== 'AbortError') setErr(e?.message || 'Marking failed. Your essays are saved.'); setPhase('write'); }
  }
  const restart = () => { localStorage.removeItem(KEY); reset(); location.reload(); };

  if (done) {
    const comb = writingBand(s.bands!.t1, s.bands!.t2);
    return <div class="wrap page" style="max-width:820px">
      <p class="eyebrow pen">Writing mock · report</p>
      <h1>Writing band {fmtBand(comb)}</h1>
      <p class="muted">Task 2 counts twice: ({fmtBand(s.bands!.t1)} + 2 × {fmtBand(s.bands!.t2)}) ÷ 3, rounded to the nearest half band.</p>
      <div class="ledger-list" style="margin:24px 0">
        <a class="lrow" href={`/result/${s.ids!.t1}`}><span class="lnum mono">T1</span><span class="lmain"><b>Task 1 · {fmtBand(s.bands!.t1)}</b><span class="small muted">{d1.title}</span></span><span /><Icon name="arrow" size={18} /></a>
        <a class="lrow" href={`/result/${s.ids!.t2}`}><span class="lnum mono">T2</span><span class="lmain"><b>Task 2 · {fmtBand(s.bands!.t2)}</b><span class="small muted">{d2.text}</span></span><span /><Icon name="arrow" size={18} /></a>
      </div>
      <div class="row"><button class="btn" onClick={restart}>New writing mock</button><a class="btn ghost" href="/">Back to your desk</a></div>
    </div>;
  }
  if (phase === 'marking') return <div class="wrap"><div class="wait" aria-live="polite"><p class="mono small muted">WRITING MOCK</p><p class="step">{step}</p>
    <div class="bar" aria-hidden="true"><i style={{ transform: `scaleX(${s.ids?.t1 ? .6 : .25})` }} /></div><p class="muted small">Two essays take one to two minutes. They are saved if you leave.</p></div></div>;

  const t = tab === 't1';
  return <>
    <div class="writebar"><div class="wrap">
      <span class={`timer ${left < 0 ? 'over' : ''}`} role="timer" aria-label="Time left">{fmtClock(left)}</span>
      <Seg label="Task" value={tab} onChange={setTab} options={[['t1', `Task 1 · ${w1}w`], ['t2', `Task 2 · ${w2}w`]]} />
      <span class="small muted" style="margin-left:auto">Suggested: 20 min on Task 1, 40 on Task 2</span>
      <button class="btn pen" disabled={w1 < 50 || w2 < 50} onClick={() => setConfirm(true)}>Submit both</button>
    </div></div>
    <div class="wrap">
      {err && <p class="err" role="alert" style="margin-top:16px">{err}</p>}
      <div class="tabs" role="group" aria-label="View" style="margin-top:12px">
        <button aria-pressed={view === 'prompt'} onClick={() => setView('prompt')}>Task</button><button aria-pressed={view === 'write'} onClick={() => setView('write')}>Your answer</button>
      </div>
      <div class="panes">
        <div class={`prompt ${view === 'write' ? 'hide-m' : ''}`}>
          <p class="kind">{t ? 'Writing Task 1 · 150+ words' : `Writing Task 2 · ${d2.kind} · 250+ words`}</p>
          {t ? <><p>{t1Prompt(d1)}</p><Chart d={d1} /></> : <><p><b>{d2.text}</b></p><p>{T2_TAIL}</p></>}
        </div>
        <div class={view === 'prompt' ? 'hide-m' : ''}>
          <label for="essay" class="small muted">{t ? 'Task 1 answer' : 'Task 2 answer'} · {t ? w1 : w2} / {t ? 150 : 250} words</label>
          <textarea id="essay" key={tab} class="essay" spellcheck={false} value={t ? s.e1 : s.e2} onInput={e => save({ ...s, [t ? 'e1' : 'e2']: e.currentTarget.value })} />
        </div>
      </div>
    </div>
    {confirm && <Modal label="Submit writing mock" onClose={() => setConfirm(false)}><div class="mhead"><h2>Submit both tasks?</h2></div>
      <div class="mbody"><p>Task 1: {w1} words{w1 < 150 && ' (under 150)'}. Task 2: {w2} words{w2 < 250 && ' (under 250)'}. This uses two of today's markings.</p>
        <div class="row"><button class="btn pen" onClick={submit}>Mark both</button><button class="btn ghost" onClick={() => setConfirm(false)}>Keep writing</button></div></div></Modal>}
  </>;
}
