import { useEffect, useRef, useState } from 'preact/hooks';
import { task1, task2, t1Prompt, T2_TAIL, LEVEL, poolFor } from '../../shared/content';
import { profile } from '../lib/profile';
import { words } from '../../shared/grade';
import { Chart } from '../components/Chart';
import { api, apiPut, apiDelete } from '../lib/api';
import { nav, query } from '../lib/router';
import { markEssay, type Progress } from '../lib/mark';
import { touchSession, dropSession } from '../lib/sessions';
import { useTitle } from '../components/ui';

/** "nvidia/nemotron-3.5-lightning-30b-a3b" -> "nemotron-3.5-lightning-30b-a3b" */
const short = (id: string) => id.split('/').pop() || id;

export function Write({ task }: { task: 'T1' | 'T2' }) {
  const q = query(), parent = q.get('parent');
  const pool = task === 'T1' ? task1 : task2;
  // A random prompt at the level the admin set (or the writer's band picks, on 'auto').
  const [pid] = useState(() => { if (q.get('p') && pool.some(x => x.id === q.get('p'))) return q.get('p')!; const l = poolFor<{ id: string }>(pool, profile.value?.writing_level ?? 2); return l[Math.floor(Math.random() * l.length)].id; });
  const key = `draft:${task}:${pid}`;
  const [essay, setEssay] = useState(() => localStorage.getItem(key) || '');
  const [showTask, setShowTask] = useState(true);
  // Planning pad: never submitted and never counted, kept with the draft on this device.
  const [plan, setPlan] = useState(() => localStorage.getItem(key + ':plan') || '');
  const [pad, setPad] = useState(() => localStorage.getItem('bm:pad') ? localStorage.getItem('bm:pad') === 'on' : innerWidth > 860);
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
    if (essay.trim()) touchSession({ id: key, title: task === 'T1' ? 'Writing Task 1' : 'Writing Task 2', href: `/write/${task === 'T1' ? 1 : 2}?p=${pid}`, detail: `${words(essay)} words` });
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

  useEffect(() => { plan ? localStorage.setItem(key + ':plan', plan) : localStorage.removeItem(key + ':plan'); }, [plan]);
  const togglePad = () => { localStorage.setItem('bm:pad', pad ? 'off' : 'on'); setPad(!pad); };
  const discard = () => { [key, key + ':at', key + ':plan'].forEach(k => localStorage.removeItem(k)); sessionStorage.removeItem(key + ':t'); dropSession(key); apiDelete(`/api/drafts?task=${task}&promptId=${pid}`).catch(() => {}); };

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
      <button class="btn ghost sm" aria-pressed={pad} onClick={togglePad}>{pad ? 'Hide plan' : 'Plan'}<span class="only-wide">ning pad</span></button>
      <span class="mono small muted" aria-live="polite">{wc} / {min}<span class="only-wide"> words</span></span>
      <button class="btn pen" disabled={wc < 50} onClick={() => { setErr(''); setPhase('grading'); }}>Submit<span class="only-wide"> for marking</span></button>
    </div></div>
    <div class="wrap writepage">
      {err && <p class="err" role="alert" style="margin-top:16px">{err}</p>}
      <section class={`taskcard ${d1 ? 'has-chart' : ''}`} aria-label="Task">
        <div class="taskhead">
          <p class="kind">{task === 'T1' ? 'Writing Task 1' : `Writing Task 2 · ${d2!.kind}`} · {['', 'Easier', 'Standard', 'Harder'][LEVEL[pid] ?? 2]}</p>
          <button class="link small" aria-expanded={showTask} onClick={() => setShowTask(!showTask)}>{showTask ? 'Hide task' : 'Show task'}</button>
        </div>
        {showTask && <div class="taskbody">
          {d1 ? <><p class="prompt">{t1Prompt(d1)}</p><Chart d={d1} /></> : <div class="prompt"><p><b>{d2!.text}</b></p><p>{T2_TAIL}</p></div>}
        </div>}
        {parent && <p class="note-box small">Revising an earlier attempt. Your new mark will show the change.</p>}
      </section>
      <div class={`writegrid ${pad ? 'with-pad' : ''}`}>
        {pad && <aside class="sketch">
          <label for="plan" class="small muted">Planning pad · not marked or counted</label>
          <textarea id="plan" spellcheck={false} value={plan} onInput={e => setPlan(e.currentTarget.value)}
            placeholder={task === 'T1' ? 'Overview: biggest trend?\nKey figures to compare\nGroup: P1 … P2 …' : 'My position:\nIdea 1 + example\nIdea 2 + example\nCounterpoint?'} />
        </aside>}
        <div class="essaybox">
          <label for="essay" class="small muted">Your answer</label>
          <textarea id="essay" class="essay" spellcheck={false} autocapitalize="sentences" value={essay} onInput={e => setEssay(e.currentTarget.value)}
            placeholder={task === 'T1' ? 'Start with what the chart shows, then give an overview…' : 'Introduce the topic and make your position clear…'} />
        </div>
      </div>
      <p class="small muted">Your draft saves as you type and follows you to other devices. <a href={`/write/${task === 'T1' ? 1 : 2}?n=${Date.now()}`} onClick={discard}>Try a different question</a> · <a href="/write/mock">Full 60-minute mock</a></p>
    </div>
  </>;
}

function Grading({ task, pid, essay, parent, onFail, draftKey }: { task: 'T1' | 'T2'; pid: string; essay: string; parent: string | null; onFail: (m: string) => void; draftKey: string }) {
  const [think, setThink] = useState(''), [t0] = useState(Date.now()), [, tick] = useState(0);
  const [p, setP] = useState<Progress | null>(null), [moves, setMoves] = useState<string[]>([]);
  const stop = useRef<AbortController>(new AbortController());
  useEffect(() => {
    const j = setInterval(() => tick(x => x + 1), 500);
    run();
    return () => { clearInterval(j); stop.current.abort(); };
  }, []);

  async function run() {
    try {
      const id = await markEssay({ task, promptId: pid, essay, parentId: parent, signal: stop.current.signal, onThink: setThink,
        onProgress: x => { setP(x); if (x.stage === 'switching') { setThink(''); setMoves(m => [...m, `${short(x.route)} ${x.why}, so the next model took over.`]); } } });
      [draftKey, draftKey + ':at', draftKey + ':plan'].forEach(k => localStorage.removeItem(k)); sessionStorage.removeItem(draftKey + ':t'); dropSession(draftKey);
      apiDelete(`/api/drafts?task=${task}&promptId=${pid}`).catch(() => {});
      nav(`/result/${id}`);
    } catch (e: any) {
      if (e?.name !== 'AbortError') onFail(e?.message || 'Marking failed. Your essay is still here.');
    }
  }

  const secs = (Date.now() - t0) / 1000, m = p ? short(p.route) : '';
  const stage = !p ? 'Sending your essay' : p.stage === 'switching' ? 'Handing over to the next model' : p.stage === 'waiting' ? `Waiting for ${m}` : p.stage === 'thinking' ? `${m} is reading your ${task === 'T1' ? 'report' : 'essay'}`
    : p.stage === 'writing' ? `${m} is writing your feedback` : 'Checking the marks';
  const lines = think.trim().split('\n').filter(Boolean);
  return <div class="wrap"><div class="wait" aria-live="polite">
    <p class="mono small muted">MARKING · {Math.floor(secs)}s{p ? ` · MODEL ${p.tried + 1}` : ''}</p>
    <p class="step">{stage}…</p>
    <div class="bar" aria-hidden="true"><i style={{ transform: `scaleX(${p?.stage === 'checking' ? 0.97 : Math.min(.92, p?.stage === 'writing' ? 0.35 + p.chars / 9000 : 1 - Math.exp(-secs / 40))})` }} /></div>
    <p class="muted small">Most essays take 20 to 60 seconds. If a model stalls, the next one takes over without using another marking. Your draft is safe if you leave.</p>
    {moves.map(x => <p class="small note-box" key={x}>{x}</p>)}
    {think && <details class="working">
      <summary>Examiner's working</summary>
      <pre>{think}</pre>
    </details>}
    {think && <p class="lastline">{lines[lines.length - 1]}</p>}
    <button class="link" style="margin-top:20px" onClick={() => { stop.current.abort(); onFail('Marking cancelled. Your essay is still here.'); }}>Cancel</button>
  </div></div>;
}
