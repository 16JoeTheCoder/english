import { touchSession } from '../../lib/sessions';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import '../../styles/exam.css';
import '../../styles/listening.css';
import { loadListening, listeningIds } from '../../lib/content';
import { api, fmtClock } from '../../lib/api';
import { loadProfile } from '../../lib/profile';
import { clip, playClip, wait, type Source } from '../../lib/audio';
import { QuestionGroups, QuestionStrip, jumpTo } from '../../components/exam/Questions';
import { Icon } from '../../components/Icon';
import { Modal, Seg, toast, useTitle } from '../../components/ui';
import { ReportModal } from '../reading/Test';
import { mark, byType, scriptText, VOICES, type ListeningTest as LT, type ListeningPart, type Answers, type Item, type Marked } from '../../../shared/exam';
import { rawToBand } from '../../../shared/bands';
import { mockRecord, mockActive } from '../Mock';

type Mode = 'exam' | 'practice';
type Stage = 'intro' | 'running' | 'check' | 'review';
type Saved = { answers: Answers; flagged: number[]; mode: Mode; stage: Stage; part: number; marked?: Marked[]; band?: number };
const SPEEDS = [0.75, 1, 1.15, 1.25];

export function ListeningTest({ id, drill }: { id: string; drill?: string }) {
  const [t, setT] = useState<LT | null | undefined>(undefined);
  useEffect(() => {
    const day = Math.floor(Date.now() / 864e5);
    const tid = drill ? listeningIds[day % listeningIds.length] : id;
    loadListening(tid).then(x => {
      if (!x || !drill) return setT(x);
      const p = x.parts.find(pp => String(pp.n) === drill);
      setT(p ? { ...x, id: `${x.id}-p${p.n}`, title: `Part ${p.n} drill · ${p.title}`, parts: [p] } : null);
    });
  }, [id, drill]);
  useTitle(t ? t.title : 'Listening');
  if (t === undefined) return <div class="wrap page" aria-busy="true"><p class="muted">Loading the recording…</p></div>;
  if (!t) return <div class="wrap page"><h1>Test not found</h1><p><a href="/listening">Back to Listening</a></p></div>;
  return <Runner t={t} drill={drill} baseId={drill ? t.id.split('-p')[0] : t.id} />;
}

function Runner({ t, drill, baseId }: { t: LT; drill?: string; baseId: string }) {
  const key = `listening:${t.id}`;
  const fresh: Saved = { answers: {}, flagged: [], mode: 'exam', stage: 'intro', part: 0 };
  const [s, setS] = useState<Saved>(() => { try { const x = JSON.parse(localStorage.getItem(key) || '') as Saved; return x.stage === 'running' || x.stage === 'check' ? { ...x, stage: 'intro' } : x; } catch { return fresh; } });
  const sRef = useRef(s); sRef.current = s;
  const save = (x: Partial<Saved>) => { const n = { ...sRef.current, ...x }; sRef.current = n; setS(n); localStorage.setItem(key, JSON.stringify(n)); touchSession({ id: key, title: t.title, href: location.pathname + location.search, detail: `Listening · ${Object.keys(n.answers).length} answered` }); };
  const [phase, setPhase] = useState<'prep' | 'audio' | 'idle'>('idle'), [count, setCount] = useState(0), [line, setLine] = useState(-1);
  const [rate, setRate] = useState(1), [loop, setLoop] = useState(false), [playing, setPlaying] = useState(false), [vol, setVol] = useState(1);
  const [source, setSource] = useState<Source | null>(null), [confirm, setConfirm] = useState(false), [report, setReport] = useState<number | null>(null);
  const [cur, setCur] = useState<number | null>(null), [ev, setEv] = useState<string | null>(null), [view, setView] = useState<'questions' | 'transcript'>('questions');
  const el = useRef<HTMLAudioElement>(new Audio()), ctl = useRef<AbortController | null>(null), started = useRef(Date.now());
  const flagged = useMemo(() => new Set(s.flagged), [s.flagged]);
  const P = t.parts[s.part] || t.parts[0];
  const review = s.stage === 'review', exam = s.mode === 'exam';
  const nums = t.parts.flatMap(p => p.groups.flatMap(g => g.items.map(i => i.n)));
  const partOf = (n: number) => Math.max(0, t.parts.findIndex(p => p.groups.some(g => g.items.some(i => i.n === n))));

  useEffect(() => { el.current.volume = vol; }, [vol]);
  useEffect(() => () => { ctl.current?.abort(); speechSynthesis?.cancel?.(); }, []);
  useEffect(() => {
    if (!exam || s.stage === 'review' || s.stage === 'intro') return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    addEventListener('beforeunload', warn); return () => removeEventListener('beforeunload', warn);
  }, [exam, s.stage]);

  const lineClip = (p: ListeningPart, j: number) => {
    const l = p.script[j], v = p.speakers.find(x => x.id === l.speaker)?.voice || 'pandora';
    return { l, v, c: clip(l.text, v, { testId: baseId, part: p.n, lineId: l.id, firstLineId: p.script[0].id }) };
  };
  /** Queue the next n lines (cached promises, so repeats are free; the audio module caps parallel requests). */
  const prefetch = (p: ListeningPart, j: number, n = 6) => { for (let k = j; k < Math.min(p.script.length, j + n); k++) lineClip(p, k); };
  // Warm the opening lines while the candidate reads the instructions, so the first Play starts at once.
  useEffect(() => { const p = t.parts[s.part]; if (p) prefetch(p, Math.max(0, line), 3); }, [t.id, s.part]);

  /** Play lines of a part from j; in practice, stops at the part's end. */
  async function playFrom(pi: number, j: number, signal: AbortSignal, r = rate) {
    const p = t.parts[pi];
    for (let k = j; k < p.script.length && !signal.aborted; k++) {
      setLine(k); prefetch(p, k + 1);
      const { l, v, c } = lineClip(p, k);
      const cl = await c; setSource(cl.source);
      if (signal.aborted) return;
      await playClip(el.current, cl, l.text, v, r, signal);
      if (signal.aborted) return;
      if (loopRef.current && !exam) { k--; await wait(500, signal); continue; }
      await wait(Math.max(250, (l.pauseAfter ?? 0.35) * 1000), signal);
    }
  }
  const loopRef = useRef(loop); loopRef.current = loop;

  async function runExam(fromPart: number) {
    ctl.current?.abort(); const c = new AbortController(); ctl.current = c;
    save({ stage: 'running' });
    for (let pi = fromPart; pi < t.parts.length && !c.signal.aborted; pi++) {
      save({ part: pi }); setLine(-1); setPhase('prep'); prefetch(t.parts[pi], 0, 999);
      for (let k = t.parts[pi].prepSeconds; k > 0 && !c.signal.aborted; k--) { setCount(k); await wait(1000, c.signal); }
      setPhase('audio'); setPlaying(true);
      await playFrom(pi, 0, c.signal, 1);
      setPlaying(false);
    }
    if (c.signal.aborted) return;
    setPhase('idle'); save({ stage: 'check' });
    for (let k = 120; k > 0 && !c.signal.aborted; k--) { setCount(k); await wait(1000, c.signal); }
    if (!c.signal.aborted) submit();
  }
  function practicePlay(pi = s.part, j = Math.max(0, line)) {
    ctl.current?.abort(); const c = new AbortController(); ctl.current = c;
    if (pi !== s.part) save({ part: pi });
    setPlaying(true); setPhase('audio');
    playFrom(pi, j, c.signal).then(() => { if (ctl.current === c) { setPlaying(false); setPhase('idle'); } });
  }
  const stop = () => { ctl.current?.abort(); el.current.pause(); speechSynthesis?.cancel?.(); setPlaying(false); setPhase('idle'); };

  function submit() {
    stop();
    const marked = mark(t.parts.flatMap(p => p.groups), sRef.current.answers);
    const raw = marked.filter(m => m.correct).length, band = rawToBand('listening', raw, marked.length);
    save({ marked, band, stage: 'review', part: 0 }); setConfirm(false); window.scrollTo(0, 0);
    if (!drill && sRef.current.mode === 'exam') mockRecord('listening', band, t.id);
    api('/api/skills', { skill: 'listening', mode: drill ? 'drill' : s.mode === 'exam' ? 'full' : 'shadowing', contentId: drill ? `drill:${drill}` : t.id, raw, max: marked.length,
      durationMs: Date.now() - started.current, answers: sRef.current.answers, tallies: byType(marked).map(x => ({ ...x, tag: drill ? `part${drill}` : x.tag })) })
      .then(() => loadProfile()).catch(() => toast('Scored on this device. Sign in again to sync it.'));
  }
  const restart = () => { stop(); localStorage.removeItem(key); setS(fresh); sRef.current = fresh; setLine(-1); };
  const showEvidence = (it: Item) => {
    const pi = partOf(it.n); save({ part: pi }); setEv(it.evidenceQuote); setView('transcript');
    setTimeout(() => document.querySelector('.tline.ev')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 80);
  };
  const jump = (n: number) => { const pi = partOf(n); if (pi !== s.part && !(exam && s.stage === 'running')) save({ part: pi }); setCur(n); setView('questions'); setTimeout(() => jumpTo(n), 40); };
  const answered = nums.filter(n => { const v = s.answers[n]; return Array.isArray(v) ? v.length : v; }).length;
  const parts = t.parts.map(p => { const ns = p.groups.flatMap(g => g.items.map(x => x.n)); return { label: `P${p.n}`, from: Math.min(...ns), to: Math.max(...ns) }; });
  const showTranscript = !exam || review;

  if (s.stage === 'intro') return <Intro t={t} s={s} onMode={m => save({ mode: m })} onStart={() => { started.current = Date.now(); if (s.mode === 'exam') runExam(0); else { save({ stage: 'running' }); } }}
    resume={s.part > 0 && Object.keys(s.answers).length > 0 ? () => (s.mode === 'exam' ? runExam(s.part) : save({ stage: 'running' })) : null} />;

  const status = review ? <span class="badge pen">Review</span>
    : s.stage === 'check' ? <span class="clock low" role="timer" aria-label="Checking time left">Check {fmtClock(count)}</span>
    : exam ? (phase === 'prep' ? <span class="clock" role="timer">Read {fmtClock(count)}</span> : <span class="onair"><i />Part {P.n} playing</span>)
    : null;

  return <div class="exam listen">
    <div class="exambar">
      <span class="title">{t.title}</span>
      {(!exam || review) && t.parts.length > 1 && <Seg label="Part" value={String(s.part)} onChange={v => { stop(); setLine(-1); save({ part: +v }); }} options={t.parts.map((p, i) => [String(i), `Part ${p.n}`] as [string, string])} />}
      {exam && !review && <span class="partdots" aria-label={`Part ${P.n} of ${t.parts.length}`}>{t.parts.map((p, i) => <i key={p.n} class={i < s.part ? 'done' : i === s.part ? 'on' : ''}>{p.n}</i>)}</span>}
      <span class="grow" />
      {status}
      <label class="vol" title="Volume"><Icon name="volume" size={16} /><input type="range" min={0} max={1} step={0.05} value={vol} onInput={e => setVol(+e.currentTarget.value)} aria-label="Volume" /></label>
      {review && mockActive() && <a class="btn pen sm" href="/mock">Continue the mock</a>}
      {review ? <button class="btn ghost sm" onClick={restart}><Icon name="refresh" size={16} />Try again</button>
        : <button class="btn pen sm" onClick={() => (exam && s.stage === 'running' ? setConfirm(true) : exam && s.stage === 'check' ? submit() : setConfirm(true))}>Submit</button>}
    </div>
    {!exam && !review && <div class="deck">
      <button class="btn sm" onClick={() => (playing ? stop() : practicePlay())} aria-label={playing ? 'Pause' : 'Play'}><Icon name={playing ? 'pause' : 'play'} size={16} />{playing ? 'Pause' : line > 0 ? 'Resume' : 'Play'}</button>
      <button class="iconbtn" onClick={() => practicePlay(s.part, Math.max(0, line - 1))} aria-label="Previous line"><Icon name="back" size={16} /></button>
      <button class={`iconbtn ${loop ? 'on' : ''}`} aria-pressed={loop} onClick={() => setLoop(!loop)} aria-label="Loop current line" title="Loop this line"><Icon name="repeat" size={16} /></button>
      <Seg label="Speed" value={String(rate)} onChange={v => { setRate(+v); el.current.playbackRate = +v; }} options={SPEEDS.map(x => [String(x), `${x}×`] as [string, string])} />
      <input class="scrub" type="range" min={0} max={P.script.length - 1} value={Math.max(0, line)} aria-label="Position in recording"
        onChange={e => practicePlay(s.part, +e.currentTarget.value)} />
      <span class="mono small muted">{Math.max(0, line + 1)}/{P.script.length}</span>
      {source && <span class="badge" title="Where this audio comes from">{source === 'r2' ? 'Studio audio' : source === 'aura' ? 'Synth voice' : 'Browser voice'}</span>}
    </div>}
    {exam && !review && s.stage === 'running' && <div class="examnote">
      {phase === 'prep' ? <p>You now have <b>{count} seconds</b> to look at Part {P.n}, questions {parts[s.part]?.from}–{parts[s.part]?.to}. The recording plays once.</p>
        : <p class="eq" aria-hidden="true">{Array.from({ length: 24 }, (_, i) => <i key={i} style={{ animationDelay: `${(i * 97) % 900}ms` }} />)}</p>}
      {source === 'browser' && <p class="small muted">Using your browser's voice for this part.</p>}
    </div>}
    {s.stage === 'check' && <div class="examnote check"><p><b>Recording finished.</b> You have two minutes to check your answers. Answers are submitted when the timer ends.</p></div>}
    {showTranscript && <div class="mtabs"><Seg label="View" value={view} onChange={setView} options={[['questions', `Questions ${answered}/${nums.length}`], ['transcript', 'Transcript']]} /></div>}
    <div class={`lgrid ${showTranscript ? 'with-t' : ''}`}>
      <div class={`pane qside ${view === 'transcript' ? 'hide-m' : ''}`}><div class="qpane">
        {review && s.part === 0 && <div class="scorecard"><div><p class="eyebrow">{drill ? 'Part drill estimate' : 'Academic Listening band'}</p><div class="big">{s.band?.toFixed(1)}</div>
          <p class="mono small" style="margin:6px 0 0">{s.marked!.filter(m => m.correct).length} / {s.marked!.length} correct</p></div>
          <p class="small muted" style="margin:0">Open the transcript and press <b>Show evidence</b> under a question to hear where the answer was said. {exam && 'Next time, try Practice mode on the parts you missed to slow the audio down.'}</p></div>}
        {[P].map(p => <div key={p.n}>
          <p class="eyebrow pen">Part {p.n} · {p.context}</p>
          <QuestionGroups groups={p.groups} answers={s.answers} marked={s.marked || null} flagged={flagged} current={cur} onFocusQ={setCur}
            onAnswer={(n, v) => save({ answers: { ...sRef.current.answers, [n]: v } })}
            onFlag={n => save({ flagged: sRef.current.flagged.includes(n) ? sRef.current.flagged.filter(x => x !== n) : [...sRef.current.flagged, n] })}
            onEvidence={showEvidence} onReport={setReport} />
        </div>)}
        {exam && s.stage === 'check' && <div class="row" style="margin-top:24px">{t.parts.map((p, i) => <button key={p.n} class={`btn ${i === s.part ? '' : 'ghost'} sm`} onClick={() => save({ part: i })}>Check Part {p.n}</button>)}</div>}
      </div></div>
      {showTranscript && <aside class={`pane tside ${view === 'questions' ? 'hide-m' : ''}`} aria-label="Transcript">
        <div class="tpad">
          <p class="eyebrow">Transcript · Part {P.n}</p>
          <p class="small muted" style="margin-top:-4px">{P.speakers.map(sp => `${sp.name} (${VOICES[sp.voice].accent})`).join(' · ')}</p>
          {P.script.map((l, j) => {
            const sp = P.speakers.find(x => x.id === l.speaker);
            const isEv = !!ev && l.text.replace(/\s+/g, ' ').includes(ev.replace(/\s+/g, ' ').slice(0, 40));
            return <button key={l.id} class={`tline ${j === line ? 'on' : ''} ${isEv ? 'ev' : ''}`} onClick={() => practicePlay(s.part, j)}>
              <span class="who">{sp?.name}</span><span class="what">{l.text}</span></button>;
          })}
        </div>
      </aside>}
    </div>
    <QuestionStrip nums={nums} answers={s.answers} flagged={flagged} marked={s.marked} current={cur} onJump={jump} parts={parts} />
    {confirm && <Modal label="Submit answers" onClose={() => setConfirm(false)}>
      <div class="mhead"><h2>Submit now?</h2></div>
      <div class="mbody"><p>{answered} of {nums.length} answered. {exam && s.stage === 'running' ? 'The recording will stop and the rest of the test is marked as it stands.' : ''}</p>
        <div class="row"><button class="btn pen" onClick={submit}>Submit and mark</button><button class="btn ghost" onClick={() => setConfirm(false)}>Keep going</button></div></div>
    </Modal>}
    {report != null && <ReportModal n={report} contentId={drill ? `drill:${drill}` : t.id} skill="listening" onClose={() => setReport(null)} />}
  </div>;
}

function Intro({ t, s, onMode, onStart, resume }: { t: LT; s: Saved; onMode: (m: Mode) => void; onStart: () => void; resume: (() => void) | null }) {
  const [checking, setChecking] = useState(false), [src, setSrc] = useState<Source | null>(null);
  const check = async () => {
    setChecking(true);
    const p = t.parts[0], l = p.script[0], v = p.speakers.find(x => x.id === l.speaker)?.voice || 'pandora';
    const c = await clip(l.text, v, { testId: t.id.split('-p')[0], part: p.n, lineId: l.id, firstLineId: l.id }); setSrc(c.source);
    const ctl = new AbortController(); setTimeout(() => ctl.abort(), 6000);
    await playClip(new Audio(), c, l.text, v, 1, ctl.signal); setChecking(false);
  };
  const words = t.parts.reduce((a, p) => a + scriptText(p).split(/\s+/).length, 0);
  return <div class="wrap page intro">
    <p class="eyebrow pen">Academic Listening · {t.parts.length === 4 ? '4 parts · 40 questions · about 30 minutes' : `Part ${t.parts[0].n} · 10 questions`}</p>
    <h1>{t.title}</h1>
    <ol class="partlist">{t.parts.map(p => <li key={p.n}><span class="mono">Part {p.n}</span><b>{p.title}</b><span class="small muted">{p.context}</span></li>)}</ol>
    <div class="modes" role="radiogroup" aria-label="Mode">
      <label class={s.mode === 'exam' ? 'on' : ''}><input type="radio" name="mode" checked={s.mode === 'exam'} onChange={() => onMode('exam')} />
        <b>Exam mode</b><span>The recording plays once, with reading time before each part and two minutes to check at the end. No pausing.</span></label>
      <label class={s.mode === 'practice' ? 'on' : ''}><input type="radio" name="mode" checked={s.mode === 'practice'} onChange={() => onMode('practice')} />
        <b>Practice mode</b><span>Pause, replay any line, loop it, slow it to 0.75×, and read the transcript as it plays. Good for shadowing.</span></label>
    </div>
    <div class="row">
      <button class="btn ghost" onClick={check} disabled={checking}><Icon name="volume" size={16} />{checking ? 'Playing a sample…' : 'Check your sound'}</button>
      {src && <span class="small muted">{src === 'r2' ? 'Studio recordings are ready.' : src === 'aura' ? 'Synthesised voices are ready.' : 'Using your browser voice; quality varies by device.'}</span>}
    </div>
    <div class="row" style="margin-top:20px">
      <button class="btn pen" onClick={onStart}>{s.mode === 'exam' ? 'Start the test' : 'Open in practice mode'}<Icon name="arrow" size={16} /></button>
      {resume && <button class="btn ghost" onClick={resume}>Continue from Part {s.part + 1}</button>}
    </div>
    <p class="small muted" style="margin-top:24px">Use headphones. About {Math.round(words / 150)} minutes of speech; spelling counts in your answers.</p>
  </div>;
}
