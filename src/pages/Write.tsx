import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { task1, task2, t1Prompt, T2_TAIL } from '../../shared/content';
import { words } from '../../shared/grade';
import { Chart } from '../components/Chart';
import { api } from '../lib/api';
import { token } from '../lib/auth';
import { nav, query } from '../lib/router';

const STEPS: Record<'T1' | 'T2', string[]> = {
  T2: ['Reading your essay', 'Checking your position against the question', 'Following how each paragraph links', 'Weighing your vocabulary', 'Marking grammar, sentence by sentence', 'Choosing the fixes that matter most', 'Rewriting your weakest paragraph'],
  T1: ['Reading your report', 'Looking for your overview', 'Checking every figure against the data', 'Following how your report is organised', 'Marking grammar, sentence by sentence', 'Choosing the fixes that matter most'],
};

export function Write({ task }: { task: 'T1' | 'T2' }) {
  const q = query(), parent = q.get('parent');
  const pool = task === 'T1' ? task1 : task2;
  const [pid] = useState(() => q.get('p') && pool.some(x => x.id === q.get('p')) ? q.get('p')! : pool[Math.floor(Math.random() * pool.length)].id);
  const key = `draft:${task}:${pid}`;
  const [essay, setEssay] = useState(() => localStorage.getItem(key) || '');
  const [tab, setTab] = useState<'prompt' | 'write'>('prompt');
  const mins = task === 'T1' ? 20 : 40, min = task === 'T1' ? 150 : 250;
  const [start] = useState(() => Number(sessionStorage.getItem(key + ':t')) || Date.now());
  const [nowT, setNow] = useState(Date.now());
  const [phase, setPhase] = useState<'write' | 'grading'>('write');
  const [err, setErr] = useState('');

  useEffect(() => { sessionStorage.setItem(key + ':t', String(start)); const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, []);
  useEffect(() => { localStorage.setItem(key, essay); }, [essay]);
  useEffect(() => {
    if (parent && !essay) api(`/api/attempts/${parent}`).then(a => setEssay(a.essay)).catch(() => {});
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
      <span class="mono small muted" style="margin-left:auto" aria-live="polite">{wc} / {min} words</span>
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
          <p class="kind">{task === 'T1' ? 'Writing Task 1' : `Writing Task 2 · ${d2!.kind}`}</p>
          {d1 ? <><p>{t1Prompt(d1)}</p><Chart d={d1} /></> : <><p><b>{d2!.text}</b></p><p>{T2_TAIL}</p></>}
          {parent && <p class="note-box small">Revising an earlier attempt. Your new mark will show the change.</p>}
          <p class="small muted">Your draft saves on this device as you type. <a href={`/write/${task === 'T1' ? 1 : 2}?n=${Date.now()}`} onClick={() => { localStorage.removeItem(key); sessionStorage.removeItem(key + ':t'); }}>Try a different question</a></p>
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

  async function grade(): Promise<{ raw: string; route: string }> {
    const r = await fetch('/api/grade', {
      method: 'POST', signal: stop.current.signal,
      headers: { authorization: `Bearer ${await token()}`, 'content-type': 'application/json' },
      body: JSON.stringify({ task, promptId: pid, essay }),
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
        } catch { /* ignore keep-alives */ }
      }
      const m = raw.match(/^\s*<think>([\s\S]*?)(<\/think>|$)/);
      setThink(th + (m ? m[1] : ''));
    }
    return { raw, route };
  }

  async function run() {
    try {
      for (let attempt = 0; attempt < 2; attempt++) {
        const { raw, route } = await grade();
        try {
          const { id } = await api('/api/attempts', { task, promptId: pid, essay, raw, route, ms: Date.now() - t0, parentId: parent });
          localStorage.removeItem(draftKey); sessionStorage.removeItem(draftKey + ':t');
          return nav(`/result/${id}`);
        } catch (e: any) { if (e.status !== 422 || attempt === 1) throw e; setStep(0); setThink(''); }
      }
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
