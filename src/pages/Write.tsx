import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { task1, task2, t1Prompt, T2_TAIL, LEVEL, poolFor } from '../../shared/content';
import { profile } from '../lib/profile';
import { words } from '../../shared/grade';
import { Chart } from '../components/Chart';
import { api, apiPut, apiDelete } from '../lib/api';
import { nav, query } from '../lib/router';
import { markEssay } from '../lib/mark';
import { useTitle } from '../components/ui';

const STEPS: Record<'T1' | 'T2', string[]> = {
  T2: ['Reading your essay', 'Checking your position against the question', 'Following how each paragraph links', 'Weighing your vocabulary', 'Marking grammar, sentence by sentence', 'Choosing the fixes that matter most', 'Rewriting your weakest paragraph'],
  T1: ['Reading your report', 'Looking for your overview', 'Checking every figure against the data', 'Following how your report is organised', 'Marking grammar, sentence by sentence', 'Choosing the fixes that matter most'],
};

export function Write({ task }: { task: 'T1' | 'T2' }) {
  const q = query(), parent = q.get('parent');
  const pool = task === 'T1' ? task1 : task2;
  // A random prompt at the level the admin set (or the writer's band picks, on 'auto').
  const [pid] = useState(() => { if (q.get('p') && pool.some(x => x.id === q.get('p'))) return q.get('p')!; const l = poolFor<{ id: string }>(pool, profile.value?.writing_level ?? 2); return l[Math.floor(Math.random() * l.length)].id; });
  const key = `draft:${task}:${pid}`;
  const [essay, setEssay] = useState(() => localStorage.getItem(key) || '');
  const [tab, setTab] = useState<'prompt' | 'write'>('prompt');
  const mins = task === 'T1' ? 20 : 40, min = task === 'T1' ? 150 : 250;
  const [start] = useState(() => Number(sessionStorage.getItem(key + ':t')) || Date.now());
  const [nowT, setNow] = useState(Date.now());
  const [phase, setPhase] = useState<'write' | 'grading'>('write');
  const [err, setErr] = useState('');

  useEffect(() => { sessionStorage.setItem(key + ':t', String(start)); const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, []);
  useTitle(task === 'T1' ? 'Writing Task 1' : 'Writing Task 2');
  // Drafts save locally at once and to the cloud after a pause, so they follow you between devices.
  const [sync, setSync] = useState<'idle' | 'saving' | 'saved' | 'offline'>('idle');
  const loaded = useRef(false);
  useEffect(() => {
    localStorage.setItem(key, essay); localStorage.setItem(key + ':at', String(Date.now()));
    if (!loaded.current) return;
    setSync('saving');
    const t = setTimeout(() => apiPut('/api/drafts', { task, promptId: pid, essay, updatedAt: Date.now() }).then(() => setSync('saved')).catch(() => setSync('offline')), 1500);
    return () => clearTimeout(t);
  }, [essay]);
  useEffect(() => {
    const local = Number(localStorage.getItem(key + ':at')) || 0;
    api<any>(`/api/drafts?task=${task}&promptId=${pid}`).then(d => {
      if (d?.essay && d.updated_at > local && d.essay !== essay) setEssay(d.essay);
      else if (!essay && parent) api(`/api/attempts/${parent}`).then(a => setEssay(a.essay)).catch(() => {});
    }).catch(() => { if (parent && !essay) api(`/api/attempts/${parent}`).then(a => setEssay(a.essay)).catch(() => {}); })
      .finally(() => { loaded.current = true; });
  }, []);

  const left = mins * 60 - Math.floor((nowT - start) / 1000);
  const clock = `${left < 0 ? '+' : ''}${String(Math.floor(Math.abs(left) / 60)).padStart(2, '0')}:${String(Math.abs(left) % 60).padStart(2, '0')}`;
  const wc = words(essay);
  const d1 = task === 'T1' ? task1.find(x => x.id === pid)! : null;
  const d2 = task === 'T2' ? task2.find(x => x.id === pid)! : null;

  if (phase === 'grading') return <Grading task={task} pid={pid} essay={essay} parent={parent} onFail={m => { setErr(m); setPhase('write'); }} draftKey={key} />;

  return <>
    <div class="writebar"><div class="wrap">
      <span class={`timer ${left < 0 ? 'over' : ''}`} aria-label="Time left" role="timer">{clock}</span>
      {left < 0 && <span class="err small">Time is up. Keep going if you like; the real test would stop here.</span>}
      <span class="small muted" style="margin-left:auto">{sync === 'saving' ? 'Saving…' : sync === 'saved' ? 'Saved to your account' : sync === 'offline' ? 'Saved on this device' : ''}</span>
      <span class="mono small muted" aria-live="polite">{wc} / {min} words</span>
      <button class="btn pen" disabled={wc < 50} onClick={() => { setErr(''); setPhase('grading'); }}>Submit for marking</button>
    </div></div>
    <div class="wrap">
      {err && <p class="err" role="alert" style="margin-top:16px">{err}</p>}
      <div class="tabs" role="group" aria-label="View" style="margin-top:12px">
        <button aria-pressed={tab === 'prompt'} onClick={() => setTab('prompt')}>Task</button>
        <button aria-pressed={tab === 'write'} onClick={() => setTab('write')}>Your answer</button>
      </div>
      <div class="panes">
        <div class={`prompt ${tab === 'write' ? 'hide-m' : ''}`}>
          <p class="kind">{task === 'T1' ? 'Writing Task 1' : `Writing Task 2 · ${d2!.kind}`} · {['', 'Easier', 'Standard', 'Harder'][LEVEL[pid] ?? 2]}</p>
          {d1 ? <><p>{t1Prompt(d1)}</p><Chart d={d1} /></> : <><p><b>{d2!.text}</b></p><p>{T2_TAIL}</p></>}
          {parent && <p class="note-box small">Revising an earlier attempt. Your new mark will show the change.</p>}
          <p class="small muted">Your draft saves as you type and follows you to other devices. <a href={`/write/${task === 'T1' ? 1 : 2}?n=${Date.now()}`} onClick={() => { localStorage.removeItem(key); sessionStorage.removeItem(key + ':t'); apiDelete(`/api/drafts?task=${task}&promptId=${pid}`).catch(() => {}); }}>Try a different question</a> · <a href="/write/mock">Full 60-minute mock</a></p>
        </div>
        <div class={tab === 'prompt' ? 'hide-m' : ''}>
          <label for="essay" class="small muted">Your answer</label>
          <textarea id="essay" class="essay" spellcheck={false} autocapitalize="sentences" value={essay} onInput={e => setEssay(e.currentTarget.value)}
            placeholder={task === 'T1' ? 'Start with what the chart shows, then give an overview…' : 'Introduce the topic and make your position clear…'} />
        </div>
      </div>
    </div>
  </>;
}

function Grading({ task, pid, essay, parent, onFail, draftKey }: { task: 'T1' | 'T2'; pid: string; essay: string; parent: string | null; onFail: (m: string) => void; draftKey: string }) {
  const [step, setStep] = useState(0), [think, setThink] = useState(''), [t0] = useState(Date.now()), [, tick] = useState(0);
  const steps = STEPS[task];
  const stop = useRef<AbortController>(new AbortController());
  useEffect(() => {
    const i = setInterval(() => { setStep(s => Math.min(s + 1, steps.length - 1)); }, 5000);
    const j = setInterval(() => tick(x => x + 1), 500);
    run();
    return () => { clearInterval(i); clearInterval(j); stop.current.abort(); };
  }, []);

  async function run() {
    try {
      const id = await markEssay({ task, promptId: pid, essay, parentId: parent, signal: stop.current.signal, onThink: setThink, onRetry: () => { setStep(0); setThink(''); } });
      localStorage.removeItem(draftKey); sessionStorage.removeItem(draftKey + ':t');
      apiDelete(`/api/drafts?task=${task}&promptId=${pid}`).catch(() => {});
      nav(`/result/${id}`);
    } catch (e: any) {
      if (e?.name !== 'AbortError') onFail(e?.message || 'Marking failed. Your essay is still here.');
    }
  }

  const secs = (Date.now() - t0) / 1000;
  const lines = think.trim().split('\n').filter(Boolean);
  return <div class="wrap"><div class="wait" aria-live="polite">
    <p class="mono small muted">MARKING · {Math.floor(secs)}s</p>
    <p class="step">{steps[step]}…</p>
    <div class="bar" aria-hidden="true"><i style={{ transform: `scaleX(${Math.min(.92, 1 - Math.exp(-secs / 40))})` }} /></div>
    <p class="muted small">Most essays take 20 to 60 seconds. Your draft is safe if you leave.</p>
    {think && <details class="working">
      <summary>Examiner's working</summary>
      <pre>{think}</pre>
    </details>}
    {think && <p class="lastline">{lines[lines.length - 1]}</p>}
    <button class="link" style="margin-top:20px" onClick={() => { stop.current.abort(); onFail('Marking cancelled. Your essay is still here.'); }}>Cancel</button>
  </div></div>;
}
