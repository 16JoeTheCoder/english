import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import '../../styles/modules.css';
import '../../styles/speaking.css';
import { nav, query } from '../../lib/router';
import { api, fmtClock, fmtDate, fmtBand } from '../../lib/api';
import { loadProfile, profile } from '../../lib/profile';
import { say } from '../../lib/audio';
import { Icon } from '../../components/Icon';
import { Seg, toast, useTitle, Meter } from '../../components/ui';
import {
  FRAMEWORKS, CUE_CARDS, CUE_THEMES, WORD_STRESS, MINIMAL_PAIRS, INTONATION, CHUNKING, CONTRASTIVE,
  fillerCount, bundle, examinerPrompt, type CueCard, type Contour,
} from '../../../shared/speaking';
import { speakingBand } from '../../../shared/bands';

type Tab = 'playbook' | 'cue' | 'lab' | 'examiners';
const TABS: [Tab, string][] = [['playbook', 'Playbooks'], ['cue', 'Cue card studio'], ['lab', 'Pronunciation lab'], ['examiners', 'AI examiners']];

export function Speaking() {
  useTitle('Speaking');
  const raw = query().get('tab'), tab: Tab = raw === 'coach' || raw === 'shadow' ? 'examiners' : (raw as Tab) || 'playbook';
  const go = (t: Tab) => nav(`/speaking?tab=${t}`);
  const est = profile.value?.skills.speaking;
  return <div class="wrap page speak">
    <header class="pagehead">
      <div><p class="eyebrow pen">Speaking · Parts 1, 2 and 3</p><h1>Speaking studio</h1>
        <p class="muted">Structure for every part, a timed cue-card simulator, a pronunciation lab, and free AI examiners to talk to. Recordings stay on this device.</p></div>
      <div class="kpi"><span class="eyebrow">Logged band</span><span class="stamp">{fmtBand(est?.band)}</span><span class="small muted">{est?.n ? 'from your self-reports' : 'Log one under AI examiners'}</span></div>
    </header>
    <div class="tabsline" role="tablist" aria-label="Speaking tools">
      {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => go(k)}>{l}</button>)}
    </div>
    {tab === 'playbook' && <Playbooks />}
    {tab === 'cue' && <CueStudio onExaminer={() => go('examiners')} />}
    {tab === 'lab' && <Lab />}
    {tab === 'examiners' && <Examiners />}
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
function CueStudio({ onExaminer }: { onExaminer: () => void }) {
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
          <button class="btn pen" onClick={onExaminer}>Get it marked by an AI examiner</button>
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

// ---------- AI examiners: free outside tools (checked Dec 2026), the examiner script, and the band log ----------
const TOOLS: { name: string; by: string; url: string; free: string; good: string; how: string }[] = [
  { name: 'Speak & Improve', by: 'Cambridge University', url: 'https://speakandimprove.com/', free: 'Free, no account needed',
    good: 'Short spoken tasks with instant level feedback and pronunciation notes, from the people behind Cambridge English.', how: 'Open Speaking practice, answer each question aloud, then read the feedback on fluency and pronunciation. Do 2-3 sessions a week.' },
  { name: 'SmallTalk2Me', by: 'IELTS mock', url: 'https://smalltalk2.me/ielts', free: 'Free mock test',
    good: 'A full three-part speaking mock that ends with an estimated band and a breakdown by criterion.', how: 'Run the free IELTS Speaking mock in a quiet room, then log its four criterion scores below.' },
  { name: 'TalkDrill', by: 'AI speaking partner', url: 'https://www.talkdrill.com/', free: 'Free daily minutes',
    good: 'Open conversation with an AI that corrects grammar and word choice as you go.', how: 'Pick an IELTS topic, talk for 5 minutes, and copy any corrected phrases into your vocab bank.' },
  { name: 'SpeakShark', by: 'AI examiner', url: 'https://speakshark.com', free: '3 free sessions a day',
    good: 'Examiner-style interviews with band estimates per answer.', how: 'Use one session for Part 2 and one for Part 3 each day; keep answers to the timings in the Playbooks.' },
];
const VOICE: [string, string][] = [['Gemini Live', 'https://gemini.google.com/'], ['ChatGPT voice', 'https://chatgpt.com/'], ['Copilot voice', 'https://copilot.microsoft.com/']];

function Examiners() {
  return <div class="coach">
    <section>
      <h2 class="h-sec"><Icon name="globe" size={18} />Free AI examiners <span class="small muted">talk to a real voice; log the band here</span></h2>
      <div class="tools">{TOOLS.map(t => <article class="tool" key={t.name}>
        <div class="tool-h"><div><h3>{t.name}</h3><p class="small muted">{t.by}</p></div><span class="badge ok">{t.free}</span></div>
        <p>{t.good}</p>
        <p class="small"><b>How to use it:</b> {t.how}</p>
        <a class="btn ghost sm" href={t.url} target="_blank" rel="noopener noreferrer">Open {t.name}<Icon name="external" size={14} /></a>
      </article>)}</div>
      <p class="small muted" style="margin-top:12px">Free limits are set by each provider and can change. Bandmate is not linked to any of them.</p>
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
    <p class="small muted">Any voice assistant can play the examiner. Copy this strict script, open one of these in voice mode, paste it, and talk for 11–14 minutes:</p>
    <p class="small">{VOICE.map(([n, u], i) => <>{i ? ' · ' : ''}<a key={n} href={u} target="_blank" rel="noopener noreferrer">{n}</a></>)}</p>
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

