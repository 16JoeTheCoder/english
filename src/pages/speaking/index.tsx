import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import '../../styles/modules.css';
import '../../styles/speaking.css';
import { nav, query } from '../../lib/router';
import { api, fmtClock, fmtDate, fmtBand } from '../../lib/api';
import { loadProfile, profile } from '../../lib/profile';
import { loadAllListening } from '../../lib/content';
import { clip, playClip, say } from '../../lib/audio';
import { Icon } from '../../components/Icon';
import { Seg, toast, useTitle, Meter } from '../../components/ui';
import {
  FRAMEWORKS, CUE_CARDS, CUE_THEMES, WORD_STRESS, MINIMAL_PAIRS, INTONATION, CHUNKING, CONTRASTIVE,
  fillerCount, bundle, examinerPrompt, type CueCard, type Contour,
} from '../../../shared/speaking';
import { speakingBand } from '../../../shared/bands';
import type { ListeningPart } from '../../../shared/exam';

type Tab = 'playbook' | 'cue' | 'lab' | 'shadow' | 'coach';
const TABS: [Tab, string][] = [['playbook', 'Playbooks'], ['cue', 'Cue card studio'], ['lab', 'Pronunciation lab'], ['shadow', 'Shadowing'], ['coach', 'Coach & examiner']];

export function Speaking() {
  useTitle('Speaking');
  const tab = (query().get('tab') as Tab) || 'playbook';
  const [handoff, setHandoff] = useState<{ part: number; question: string; answer: string } | null>(null);
  const go = (t: Tab) => nav(`/speaking?tab=${t}`);
  const est = profile.value?.skills.speaking;
  return <div class="wrap page speak">
    <header class="pagehead">
      <div><p class="eyebrow pen">Speaking · Parts 1, 2 and 3</p><h1>Speaking studio</h1>
        <p class="muted">Structure for every part, a timed cue-card simulator, a pronunciation lab and a coach that rewrites your answer at Band 8. Recordings stay on this device.</p></div>
      <div class="kpi"><span class="eyebrow">Logged band</span><span class="stamp">{fmtBand(est?.band)}</span><span class="small muted">{est?.n ? 'from your self-reports' : 'Log one in Coach & examiner'}</span></div>
    </header>
    <div class="tabsline" role="tablist" aria-label="Speaking tools">
      {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => go(k)}>{l}</button>)}
    </div>
    {tab === 'playbook' && <Playbooks />}
    {tab === 'cue' && <CueStudio onUpgrade={h => { setHandoff(h); go('coach'); }} />}
    {tab === 'lab' && <Lab />}
    {tab === 'shadow' && <Shadow />}
    {tab === 'coach' && <Coach handoff={handoff} />}
  </div>;
}

// ---------- Playbooks ----------
function Playbooks() {
  const [p, setP] = useState(0);
  const f = FRAMEWORKS[p];
  return <div>
    <Seg label="Part" value={String(p)} onChange={v => setP(+v)} options={FRAMEWORKS.map((x, i) => [String(i), `Part ${x.part}`] as [string, string])} />
    <div class="pb">
      <div class="pbhead"><h2>{f.name}</h2><span class="badge">{f.time}</span></div>
      <ol class="spine">{f.steps.map((s, i) => <li key={i}><span class="mono">{i + 1}</span><b>{s.k}</b><span>{s.what}</span></li>)}</ol>
      <p class="eyebrow" style="margin-top:28px">Same question, two bands</p>
      <p class="q-ex">“{f.question}”</p>
      <div class="vs">
        <figure><figcaption><span class="badge">Band 6</span><button class="iconbtn" aria-label="Listen to the Band 6 answer" onClick={() => say(f.b6, 'asteria')}><Icon name="volume" /></button></figcaption><blockquote>{f.b6}</blockquote></figure>
        <figure class="good"><figcaption><span class="badge ok">Band 8</span><button class="iconbtn" aria-label="Listen to the Band 8 answer" onClick={() => say(f.b8, 'pandora')}><Icon name="volume" /></button></figcaption><blockquote>{f.b8}</blockquote></figure>
      </div>
      <h3 style="margin-top:20px">What moves it up</h3>
      <ul class="whys">{f.why.map((w, i) => <li key={i}><Icon name="check" size={16} />{w}</li>)}</ul>
    </div>
  </div>;
}

// ---------- Recording + live transcript helpers ----------
function useRecorder() {
  const [url, setUrl] = useState<string | null>(null), [on, setOn] = useState(false), [err, setErr] = useState('');
  const rec = useRef<MediaRecorder | null>(null), chunks = useRef<Blob[]>([]), stream = useRef<MediaStream | null>(null);
  const start = async () => {
    setErr('');
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream.current); chunks.current = [];
      r.ondataavailable = e => chunks.current.push(e.data);
      r.onstop = () => { setUrl(old => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(new Blob(chunks.current, { type: r.mimeType })); }); stream.current?.getTracks().forEach(t => t.stop()); };
      r.start(); rec.current = r; setOn(true);
    } catch { setErr('Microphone blocked. Allow it in the address bar to record; the timer still works without it.'); }
  };
  const stop = () => { if (rec.current?.state === 'recording') rec.current.stop(); setOn(false); };
  useEffect(() => () => { stop(); stream.current?.getTracks().forEach(t => t.stop()); }, []);
  return { url, on, err, start, stop, clear: () => setUrl(null) };
}

const SR: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
function useDictation() {
  const [text, setText] = useState(''), [interim, setInterim] = useState(''), [on, setOn] = useState(false);
  const r = useRef<any>(null), keep = useRef(false);
  const start = (lang = 'en-GB') => {
    if (!SR) return false;
    const x = new SR(); x.lang = lang; x.continuous = true; x.interimResults = true;
    x.onresult = (e: any) => {
      let fin = '', mid = '';
      for (let i = e.resultIndex; i < e.results.length; i++) (e.results[i].isFinal ? (fin += e.results[i][0].transcript + ' ') : (mid += e.results[i][0].transcript));
      if (fin) setText(t => (t + ' ' + fin).replace(/\s+/g, ' ').trim()); setInterim(mid);
    };
    x.onend = () => { if (keep.current) { try { x.start(); } catch { /* restart races */ } } else setOn(false); };
    x.onerror = (e: any) => { if (e.error === 'not-allowed') { keep.current = false; setOn(false); } };
    keep.current = true; x.start(); r.current = x; setOn(true); return true;
  };
  const stop = () => { keep.current = false; r.current?.stop(); setOn(false); setInterim(''); };
  useEffect(() => () => { keep.current = false; r.current?.abort?.(); }, []);
  return { supported: !!SR, text, interim, on, start, stop, setText };
}
const wordCount = (s: string) => (s.match(/\S+/g) || []).length;

// ---------- Cue card studio ----------
function CueStudio({ onUpgrade }: { onUpgrade: (h: { part: number; question: string; answer: string }) => void }) {
  const q = query();
  const [theme, setTheme] = useState('All');
  const pool = CUE_CARDS.filter(c => theme === 'All' || c.theme === theme);
  const [card, setCard] = useState<CueCard>(() => q.get('card') === 'random' ? CUE_CARDS[Math.floor(Math.random() * CUE_CARDS.length)] : CUE_CARDS[0]);
  const [stage, setStage] = useState<'pick' | 'prep' | 'talk' | 'done'>(q.get('card') === 'random' ? 'prep' : 'pick');
  const [notes, setNotes] = useState(['', '', '', '']), [t0, setT0] = useState(() => Date.now()), [now, setNow] = useState(Date.now()), [talkSecs, setTalkSecs] = useState(0);
  const [record, setRecord] = useState(true), [live, setLive] = useState(true);
  const rec = useRecorder(), dict = useDictation();
  useEffect(() => { if (stage !== 'prep' && stage !== 'talk') return; const i = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(i); }, [stage]);
  const el = Math.floor((now - t0) / 1000);
  const startPrep = (c = card) => { setCard(c); setNotes(['', '', '', '']); setT0(Date.now()); setNow(Date.now()); setStage('prep'); dict.setText(''); rec.clear(); };
  const startTalk = () => { setT0(Date.now()); setNow(Date.now()); setStage('talk'); if (record) rec.start(); if (live && dict.supported) dict.start(); };
  const finish = () => { setTalkSecs(Math.min(150, Math.floor((Date.now() - t0) / 1000))); rec.stop(); dict.stop(); setStage('done'); };
  useEffect(() => { if (stage === 'prep' && el >= 60) startTalk(); if (stage === 'talk' && el >= 120) finish(); }, [el, stage]);

  const transcript = (dict.text + ' ' + dict.interim).trim();
  const wpm = stage === 'talk' && el > 5 ? Math.round(wordCount(transcript) / (el / 60)) : talkSecs ? Math.round(wordCount(dict.text) / (talkSecs / 60)) : 0;
  const fillers = fillerCount(transcript), fillerTotal = Object.values(fillers).reduce((a, b) => a + b, 0);
  const Card = () => <div class="cuecard"><p class="eyebrow">Part 2 · Cue card</p><h2>{card.topic}</h2><p class="small muted" style="margin:0 0 6px">You should say:</p>
    <ul>{card.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul></div>;

  if (stage === 'pick') return <div>
    <div class="row" style="margin-bottom:16px"><Seg label="Theme" value={theme} onChange={setTheme} options={[['All', 'All'], ...CUE_THEMES.map(t => [t, t] as [string, string])]} />
      <button class="btn pen" onClick={() => startPrep(pool[Math.floor(Math.random() * pool.length)])}><Icon name="spark" size={16} />Random card</button></div>
    <div class="cuegrid">{pool.map(c => <button key={c.id} class="cuepick" onClick={() => startPrep(c)}><span class="eyebrow" style="margin:0">{c.theme}</span><b>{c.topic}</b></button>)}</div>
  </div>;

  const prepLeft = 60 - el, talkEl = stage === 'talk' ? el : talkSecs;
  return <div class="studio">
    <div class="studio-l">
      <Card />
      {stage === 'prep' && <><p class="eyebrow" style="margin-top:20px">Your notes: keywords only, one box per point</p>
        <div class="quad">{card.bullets.map((b, i) => <label key={i}><span class="small muted">{b.replace(/^and explain /, 'Explain ')}</span>
          <textarea rows={3} value={notes[i]} onInput={e => { const n = [...notes]; n[i] = e.currentTarget.value; setNotes(n); }} placeholder="3–5 words" /></label>)}</div></>}
      {stage !== 'prep' && notes.some(Boolean) && <div class="quad ro">{notes.map((n, i) => n && <div key={i}><span class="small muted">{card.bullets[i]}</span><p>{n}</p></div>)}</div>}
    </div>
    <div class="studio-r">
      {stage === 'prep' && <div class="timerbox">
        <p class="eyebrow">Preparation</p><div class="bigclock">{fmtClock(Math.max(0, prepLeft))}</div>
        <Meter value={el / 60} label="Preparation time used" />
        <label class="check"><input type="checkbox" checked={record} onChange={e => setRecord(e.currentTarget.checked)} />Record my answer (stays on this device)</label>
        {dict.supported ? <label class="check"><input type="checkbox" checked={live} onChange={e => setLive(e.currentTarget.checked)} />Live transcript, words per minute and filler count</label>
          : <p class="small muted">Live transcript needs Chrome or Edge.</p>}
        <button class="btn pen" onClick={startTalk}>Start speaking now</button>
      </div>}
      {stage === 'talk' && <div class="timerbox">
        <p class="eyebrow pen"><span class="recdot" />Speaking {rec.on ? '· recording' : ''}</p><div class="bigclock">{fmtClock(talkEl)}</div>
        <div class="pace" role="meter" aria-label="Speaking time" aria-valuemin={0} aria-valuemax={120} aria-valuenow={talkEl}>
          <i class="zone" /><i class="fill" style={{ transform: `scaleX(${Math.min(1, talkEl / 120)})` }} />
          <span style="left:0">0:00</span><span style="left:75%">1:30</span><span style="right:0">2:00</span></div>
        <p class="small muted">{talkEl < 90 ? 'Keep going: aim for the green zone.' : 'In the zone. Finish your reflection.'}</p>
        {dict.on && <div class="livestats"><div><b class="mono">{wpm || '–'}</b><span>words / min</span></div><div><b class="mono">{fillerTotal}</b><span>fillers</span></div></div>}
        {dict.on && <p class="livetext">{dict.text}<span class="muted"> {dict.interim}</span></p>}
        {rec.err && <p class="small err">{rec.err}</p>}
        <button class="btn" onClick={finish}><Icon name="stop" size={16} />Finish</button>
      </div>}
      {stage === 'done' && <div class="timerbox">
        <p class="eyebrow">Your long turn</p>
        <div class="livestats">
          <div><b class="mono">{fmtClock(talkSecs)}</b><span>{talkSecs >= 90 ? 'in the zone' : 'under 1:30'}</span></div>
          {dict.text && <div><b class="mono">{wpm}</b><span>words / min {wpm < 110 ? '(slow)' : wpm > 170 ? '(rushed)' : '(natural)'}</span></div>}
          {dict.text && <div><b class="mono">{fillerTotal}</b><span>fillers</span></div>}
        </div>
        {rec.url && <audio controls src={rec.url} style="width:100%;margin:8px 0" />}
        {Object.keys(fillers).length > 0 && <p class="small">Fillers: {Object.entries(fillers).map(([k, v]) => `“${k}” ×${v}`).join(', ')}. Replace them with a short pause: silence sounds more fluent than “um”.</p>}
        {dict.text && <details><summary>Transcript ({wordCount(dict.text)} words)</summary><p class="livetext">{dict.text}</p></details>}
        <div class="row" style="margin-top:12px">
          {dict.text && <button class="btn pen" onClick={() => onUpgrade({ part: 2, question: card.topic, answer: dict.text })}>Upgrade this answer</button>}
          <button class="btn ghost" onClick={() => startPrep()}>Same card again</button>
          <button class="btn ghost" onClick={() => setStage('pick')}>Another card</button>
        </div>
        <p class="eyebrow" style="margin-top:20px">Part 3 follow-ups</p>
        <ol class="p3">{card.part3.map((x, i) => <li key={i}>{x}</li>)}</ol>
      </div>}
    </div>
  </div>;
}

// ---------- Pronunciation lab ----------
const CURVES: Record<Contour, string> = {
  fall: 'M10 20 C 120 18, 200 22, 250 30 S 330 70, 390 74',
  rise: 'M10 60 C 120 62, 220 58, 280 52 S 350 20, 390 14',
  'fall-rise': 'M10 24 C 100 26, 170 64, 230 66 S 340 30, 390 18',
  'rise-fall': 'M10 56 C 100 54, 170 14, 240 12 S 340 60, 390 70',
};
function Lab() {
  const [sec, setSec] = useState<'stress' | 'contrast' | 'tone' | 'chunk' | 'pairs'>('stress');
  return <div>
    <Seg label="Lab section" value={sec} onChange={setSec} options={[['stress', 'Word stress'], ['contrast', 'Sentence stress'], ['tone', 'Intonation'], ['chunk', 'Chunking'], ['pairs', 'Minimal pairs']]} />
    <div style="margin-top:24px">
      {sec === 'stress' && <StressQuiz />}
      {sec === 'contrast' && <div class="labgrid">{CONTRASTIVE.map((c, i) => <div class="labcard" key={i}>
        <p class="sent">{c.sentence.split(' ').map((w, j) => <span key={j} class={w.replace(/[^\w']/g, '').toLowerCase() === c.stress.toLowerCase() ? 'stressed' : ''}>{w} </span>)}</p>
        <p class="small muted">{c.meaning}</p>
        <button class="btn ghost sm" onClick={() => say(c.sentence.replace(new RegExp(`\\b${c.stress}\\b`), c.stress.toUpperCase()), 'pandora')}><Icon name="volume" size={14} />Listen</button></div>)}
        <p class="small muted" style="grid-column:1/-1">Same words, four meanings. In Part 3, stressing the contrast word (“<i>some</i> people think…, but <i>I</i> think…”) makes your argument easier to follow.</p></div>}
      {sec === 'tone' && <div class="labgrid">{INTONATION.map((x, i) => <div class="labcard" key={i}>
        <p class="eyebrow" style="margin:0">{x.kind}</p>
        <svg viewBox="0 0 400 84" class="contour" role="img" aria-label={`${x.contour} intonation`}><line x1="0" y1="42" x2="400" y2="42" class="base" /><path d={CURVES[x.contour]} /></svg>
        <p class="sent">{x.example}</p><p class="small muted">{x.note}</p>
        <button class="btn ghost sm" onClick={() => say(x.example, 'draco')}><Icon name="volume" size={14} />Listen</button></div>)}</div>}
      {sec === 'chunk' && <div class="labgrid one">{CHUNKING.map((x, i) => <div class="labcard" key={i}>
        <p class="sent chunk">{x.chunked.split(' / ').map((c, j, a) => <span key={j}>{c}{j < a.length - 1 && <b class="slash">/</b>}</span>)}</p>
        <div class="row"><button class="btn ghost sm" onClick={() => say(x.chunked.replace(/ \/ /g, ', '), 'pandora', 0.92)}><Icon name="volume" size={14} />Hear it chunked</button></div></div>)}
        <p class="small muted">Pause at each slash, never inside a chunk. One stressed word per chunk. This is what examiners hear as “natural rhythm”.</p></div>}
      {sec === 'pairs' && <Pairs />}
    </div>
  </div>;
}
function StressQuiz() {
  const [i, setI] = useState(0), [pick, setPick] = useState<number | null>(null), [score, setScore] = useState(0);
  const w = WORD_STRESS[i % WORD_STRESS.length];
  return <div class="labcard big">
    <p class="eyebrow" style="margin:0">Word {i % WORD_STRESS.length + 1} of {WORD_STRESS.length} · tap the stressed syllable · {score} right</p>
    <div class="syls">{w.syl.map((s, j) => <button key={j} class={pick == null ? '' : j === w.stress ? 'right' : j === pick ? 'wrong' : ''} disabled={pick != null}
      onClick={() => { setPick(j); if (j === w.stress) setScore(score + 1); say(w.word.replace(/ \(.*\)/, ''), 'pandora'); }}>{s.toLowerCase()}</button>)}</div>
    {pick != null && <p>{pick === w.stress ? 'Right. ' : `It's ${w.syl[w.stress]}. `}<span class="muted">{w.note}</span></p>}
    <div class="row"><button class="btn ghost sm" onClick={() => say(w.word.replace(/ \(.*\)/, ''), 'pandora')}><Icon name="volume" size={14} />Listen</button>
      <button class="btn sm" onClick={() => { setI(i + 1); setPick(null); }}>Next word<Icon name="arrow" size={14} /></button></div>
  </div>;
}
function Pairs() {
  const [k, setK] = useState(0), [target, setTarget] = useState<string | null>(null), [res, setRes] = useState<string>('');
  const set = MINIMAL_PAIRS[k];
  const quiz = () => { const p = set.pairs[Math.floor(Math.random() * set.pairs.length)]; const w = p[Math.random() < .5 ? 0 : 1]; setTarget(w); setRes(''); say(w, 'draco'); };
  return <div>
    <Seg label="Sound" value={String(k)} onChange={v => { setK(+v); setTarget(null); setRes(''); }} options={MINIMAL_PAIRS.map((m, i) => [String(i), m.sound] as [string, string])} />
    <p class="small muted" style="margin-top:12px">{set.tip}</p>
    <div class="pairs">{set.pairs.map(([a, b]) => <div key={a} class="pair">
      {[a, b].map(w => <button key={w} class={target ? (res && w === target ? 'right' : res === w && w !== target ? 'wrong' : '') : ''}
        onClick={() => { if (target && !res) setRes(w); else say(w, 'draco'); }}>{w}</button>)}</div>)}</div>
    <div class="row"><button class="btn pen sm" onClick={quiz}><Icon name="volume" size={14} />Quiz me: which word?</button>
      {target && !res && <span class="small muted">Tap the word you heard.</span>}
      {res && <span class={res === target ? 'small' : 'small err'}>{res === target ? 'Correct.' : `It was “${target}”.`}</span>}
      {target && <button class="link small" onClick={() => say(target, 'draco')}>Replay</button>}</div>
  </div>;
}

// ---------- Shadowing ----------
function Shadow() {
  const [parts, setParts] = useState<{ id: string; label: string; p: ListeningPart }[]>([]), [sel, setSel] = useState(0), [i, setI] = useState(0), [rate, setRate] = useState(0.9);
  const [busy, setBusy] = useState(false);
  const rec = useRecorder(), el = useRef(new Audio()), ctl = useRef<AbortController | null>(null);
  useEffect(() => { loadAllListening().then(ts => setParts(ts.flatMap(t => t.parts.filter(p => p.n === 2 || p.n === 4).map(p => ({ id: t.id, label: `${t.title} · Part ${p.n}: ${p.title}`, p }))))); }, []);
  useEffect(() => () => ctl.current?.abort(), []);
  if (!parts.length) return <p class="muted" aria-busy="true">Loading monologues…</p>;
  const cur = parts[sel], line = cur.p.script[Math.min(i, cur.p.script.length - 1)];
  const voice = cur.p.speakers.find(s => s.id === line.speaker)?.voice || 'pandora';
  const play = async () => {
    ctl.current?.abort(); const c = new AbortController(); ctl.current = c; setBusy(true);
    const cl = await clip(line.text, voice, { testId: cur.id, part: cur.p.n, lineId: line.id, firstLineId: cur.p.script[0].id });
    await playClip(el.current, cl, line.text, voice, rate, c.signal); setBusy(false);
  };
  return <div class="studio">
    <div class="studio-l">
      <label class="field"><span class="small muted">Monologue</span>
        <select value={sel} onChange={e => { setSel(+e.currentTarget.value); setI(0); rec.clear(); }}>{parts.map((x, k) => <option key={k} value={k}>{x.label}</option>)}</select></label>
      <div class="shadowline"><p class="eyebrow">Chunk {i + 1} of {cur.p.script.length}</p><p class="sent">{line.text}</p></div>
      <div class="row">
        <button class="btn" onClick={play} disabled={busy}><Icon name="play" size={16} />{busy ? 'Playing…' : 'Play model'}</button>
        <Seg label="Speed" value={String(rate)} onChange={v => setRate(+v)} options={[['0.8', '0.8×'], ['0.9', '0.9×'], ['1', '1×'], ['1.1', '1.1×']]} />
        <button class="iconbtn" onClick={() => { setI(Math.max(0, i - 1)); rec.clear(); }} aria-label="Previous chunk"><Icon name="back" /></button>
        <button class="iconbtn" onClick={() => { setI(Math.min(cur.p.script.length - 1, i + 1)); rec.clear(); }} aria-label="Next chunk"><Icon name="arrow" /></button>
      </div>
    </div>
    <div class="studio-r"><div class="timerbox">
      <p class="eyebrow">Your turn</p>
      <ol class="steps-sm"><li>Play the model twice, reading along.</li><li>Record yourself saying it at the same speed, copying stress and pauses.</li><li>Play both back and compare.</li></ol>
      <div class="row">{rec.on ? <button class="btn pen" onClick={rec.stop}><Icon name="stop" size={16} />Stop</button> : <button class="btn pen" onClick={rec.start}><Icon name="record" size={16} />Record</button>}</div>
      {rec.err && <p class="small err">{rec.err}</p>}
      {rec.url && <><p class="small muted" style="margin:12px 0 4px">You</p><audio controls src={rec.url} style="width:100%" /></>}
    </div></div>
  </div>;
}

// ---------- Coach: upgrader, external examiner, band log ----------
type Upg = { estimate: Record<string, number | null>; upgraded: string; phrases: { original: string; upgrade: string; note: string }[]; grammar: { original: string; fix: string; note: string }[]; signposts: string[]; tip: string; route: string };
function Coach({ handoff }: { handoff: { part: number; question: string; answer: string } | null }) {
  const [part, setPart] = useState(String(handoff?.part || 1)), [question, setQuestion] = useState(handoff?.question || ''), [answer, setAnswer] = useState(handoff?.answer || '');
  const [res, setRes] = useState<Upg | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const dict = useDictation();
  useEffect(() => { if (dict.text) setAnswer(dict.text); }, [dict.text]);
  const run = () => { setBusy(true); setErr(''); setRes(null); api<Upg>('/api/speaking/upgrade', { part: +part, question, answer }).then(r => { setRes(r); loadProfile(); }).catch(e => setErr(e.message)).finally(() => setBusy(false)); };
  const saveVocab = (original: string, upgrade: string, note: string) => api('/api/vocab', { source_skill: 'speaking', original, upgrade, note }).then(() => toast('Saved to your vocabulary bank.')).catch(e => toast(e.message));
  return <div class="coach">
    <section class="coach-up">
      <h2 class="h-sec">Upgrade my answer</h2>
      <div class="row" style="align-items:center"><Seg label="Part" value={part} onChange={setPart} options={[['1', 'Part 1'], ['2', 'Part 2'], ['3', 'Part 3']]} /></div>
      <label class="field" style="margin-top:12px"><span class="small muted">Question (optional)</span><input type="text" value={question} onInput={e => setQuestion(e.currentTarget.value)} placeholder="e.g. Do you prefer mornings or evenings?" /></label>
      <label class="field"><span class="small muted">Your answer, as you would say it</span>
        <textarea class="input" rows={6} value={answer + (dict.on && dict.interim ? ' ' + dict.interim : '')} onInput={e => setAnswer(e.currentTarget.value)} placeholder="Type it, or press Dictate and speak." /></label>
      <div class="row">
        <button class="btn pen" disabled={busy || wordCount(answer) < 12} onClick={run}>{busy ? 'Coaching…' : 'Upgrade to Band 8'}</button>
        {dict.supported && <button class="btn ghost" onClick={() => (dict.on ? dict.stop() : (dict.setText(''), dict.start()))}><Icon name={dict.on ? 'stop' : 'speaking'} size={16} />{dict.on ? 'Stop dictation' : 'Dictate'}</button>}
        <span class="small muted">Uses one of today's markings.</span>
      </div>
      {err && <p class="err" role="alert">{err}</p>}
      {res && <div class="upg">
        <div class="estrow">{(['FC', 'LR', 'GRA'] as const).map(k => <div key={k}><b>{res.estimate[k] ?? '–'}</b><span>{k === 'FC' ? 'Fluency' : k === 'LR' ? 'Vocabulary' : 'Grammar'}</span></div>)}
          <div><b>–</b><span>Pronunciation (not judged from text)</span></div></div>
        <p class="eyebrow">Band 8 version</p>
        <blockquote class="upgraded">{res.upgraded}<button class="iconbtn" aria-label="Listen" onClick={() => say(res.upgraded, 'pandora')}><Icon name="volume" /></button></blockquote>
        {res.tip && <p class="note-box"><b>Biggest win:</b> {res.tip}</p>}
        {res.phrases.length > 0 && <><p class="eyebrow">Phrase upgrades</p><ul class="phr">{res.phrases.map((p, i) => <li key={i}>
          <span class="orig">{p.original}</span><Icon name="arrow" size={14} /><span class="up">{p.upgrade}</span>
          <span class="small muted">{p.note}</span><button class="btn ghost sm" onClick={() => saveVocab(p.original, p.upgrade, p.note)}><Icon name="plus" size={14} />Vocab bank</button></li>)}</ul></>}
        {res.grammar.length > 0 && <><p class="eyebrow">Grammar</p><ul class="phr">{res.grammar.map((g, i) => <li key={i}><span class="orig">{g.original}</span><Icon name="arrow" size={14} /><span class="up">{g.fix}</span><span class="small muted">{g.note}</span></li>)}</ul></>}
        {res.signposts.length > 0 && <p><span class="eyebrow">Signposts to borrow </span>{res.signposts.map((s, i) => <span class="badge" key={i} style="margin:2px">{s}</span>)}</p>}
      </div>}
    </section>
    <aside class="coach-side">
      <Examiner />
      <BandLog />
    </aside>
  </div>;
}

function Examiner() {
  const [seed, setSeed] = useState(Date.now());
  const b = useMemo(() => bundle(seed), [seed]);
  const prompt = examinerPrompt(b);
  const copy = () => navigator.clipboard.writeText(prompt).then(() => toast('Examiner prompt copied. Paste it into a voice chat.'));
  return <section class="card">
    <h3>Full mock with a voice examiner</h3>
    <p class="small muted">Copy a strict examiner script into Gemini Live or ChatGPT voice mode for an 11–14 minute test, then log the bands it gives you below.</p>
    <p class="small"><b>Part 1:</b> {b.p1.map(t => t.topic).join(', ')}<br /><b>Part 2:</b> {b.card.topic}</p>
    <div class="row"><button class="btn" onClick={copy}><Icon name="copy" size={16} />Copy examiner prompt</button><button class="btn ghost sm" onClick={() => setSeed(Date.now())}><Icon name="refresh" size={14} />New topics</button></div>
    <details style="margin-top:10px"><summary class="small">Preview the prompt</summary><pre class="pre">{prompt}</pre></details>
  </section>;
}

function BandLog() {
  const [v, setV] = useState({ FC: 6, LR: 6, GRA: 6, P: 6 }), [busy, setBusy] = useState(false), [hist, setHist] = useState<any[]>([]);
  const load = () => api<any[]>('/api/skills?skill=speaking').then(setHist).catch(() => {});
  useEffect(() => { load(); }, []);
  const band = speakingBand(v.FC, v.LR, v.GRA, v.P);
  const save = () => { setBusy(true); api('/api/skills', { skill: 'speaking', mode: 'self_report', contentId: 'external-examiner', criteria: v }).then(() => { toast(`Logged Speaking ${band.toFixed(1)}.`); load(); loadProfile(); }).catch(e => toast(e.message)).finally(() => setBusy(false)); };
  const names: Record<string, string> = { FC: 'Fluency & coherence', LR: 'Lexical resource', GRA: 'Grammar range & accuracy', P: 'Pronunciation' };
  return <section class="card" style="margin-top:16px">
    <h3>Log a speaking band</h3>
    {(Object.keys(v) as (keyof typeof v)[]).map(k => <label key={k} class="slider"><span>{names[k]}</span>
      <input type="range" min={3} max={9} step={0.5} value={v[k]} onInput={e => setV({ ...v, [k]: +e.currentTarget.value })} /><b class="mono">{v[k].toFixed(1)}</b></label>)}
    <div class="row" style="align-items:center;justify-content:space-between"><span>Speaking band <b class="stamp" style="font-size:1.8rem;margin-left:6px">{band.toFixed(1)}</b></span>
      <button class="btn" disabled={busy} onClick={save}>Log it</button></div>
    {hist.length > 0 && <table class="ledger compact" style="margin-top:12px"><tbody>{hist.slice(0, 5).map(h => <tr key={h.id}><td class="mono">{fmtDate(h.created_at)}</td><td>{h.self_reported ? 'Self-report' : h.mode}</td><td class="mono">{fmtBand(h.band)}</td></tr>)}</tbody></table>}
    <p class="small muted" style="margin:10px 0 0">Self-reported bands count toward your four-skill estimate and are labelled as such.</p>
  </section>;
}

