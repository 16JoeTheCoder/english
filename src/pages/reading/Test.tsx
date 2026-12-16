import { touchSession } from '../../lib/sessions';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import '../../styles/exam.css';
import { loadReading, loadAllReading } from '../../lib/content';
import { api, fmtClock } from '../../lib/api';
import { loadProfile } from '../../lib/profile';
import { nav } from '../../lib/router';
import { QuestionGroups, QuestionStrip, jumpTo } from '../../components/exam/Questions';
import { Icon } from '../../components/Icon';
import { Modal, Seg, toast, useCountdown, useTitle, Meter } from '../../components/ui';
import { mark, byType, QTYPE_NAMES, type ReadingTest as RT, type Passage, type Answers, type Item, type Marked, type QType } from '../../../shared/exam';
import { rawToBand } from '../../../shared/bands';
import { mockRecord, mockActive } from '../Mock';

type HL = { p: number; para: number; a: number; b: number; color: 'yellow' | 'mint'; note?: string };
type Saved = { answers: Answers; flagged: number[]; hls: HL[]; marked?: Marked[] | null; band?: number; savedId?: string };

/** A drill: groups of one type, drawn from passages across all tests, 8+ questions, 10 minutes. */
async function buildDrill(type: string): Promise<RT | null> {
  const all = await loadAllReading();
  const pool: { t: RT; p: Passage }[] = [];
  for (const t of all) for (const p of t.passages) if (p.groups.some(g => g.type === type)) pool.push({ t, p });
  if (!pool.length) return null;
  const seed = Math.floor(Date.now() / 864e5); // rotate daily
  pool.sort((x, y) => ((x.p.id.length * 7 + seed) % 5) - ((y.p.id.length * 7 + seed) % 5));
  const passages: Passage[] = []; let n = 0, q = 1;
  for (const { t, p } of pool) {
    if (n >= 8) break;
    const groups = p.groups.filter(g => g.type === type).map(g => {
      // Renumber so a drill reads 1..N.
      const map = new Map(g.items.map(it => [it.n, q++]));
      const re = (s?: string) => s?.replace(/\[\[(\d+)\]\]/g, (_, d) => `[[${map.get(+d) ?? d}]]`);
      return { ...g, id: `${t.id}-${g.id}`, template: re(g.template), table: g.table && { head: g.table.head, rows: g.table.rows.map(r => r.map(c => re(c)!)) },
        itemOptions: g.itemOptions && Object.fromEntries(Object.entries(g.itemOptions).map(([k, v]) => [String(map.get(+k) ?? k), v])),
        diagram: g.diagram && { ...g.diagram, labels: g.diagram.labels.map(l => (l.n != null ? { ...l, n: map.get(l.n) ?? l.n } : l)) },
        items: g.items.map(it => ({ ...it, n: map.get(it.n)! })) };
    });
    n += groups.reduce((a, g) => a + g.items.length, 0);
    passages.push({ ...p, id: `${t.id}-${p.id}`, groups });
  }
  return { id: `drill-${type}-${seed}`, title: `${QTYPE_NAMES[type as QType] || type} drill`, blurb: '', passages };
}

export function ReadingTest({ id, drill }: { id: string; drill?: string }) {
  const [t, setT] = useState<RT | null | undefined>(undefined);
  useEffect(() => { (drill ? buildDrill(drill) : loadReading(id)).then(setT); }, [id, drill]);
  useTitle(t ? t.title : 'Reading');
  if (t === undefined) return <div class="wrap page" aria-busy="true"><p class="muted">Opening the test…</p></div>;
  if (!t) return <div class="wrap page"><h1>Test not found</h1><p><a href="/reading">Back to Reading</a></p></div>;
  return <Workspace t={t} drill={drill} />;
}

function Workspace({ t, drill }: { t: RT; drill?: string }) {
  const key = `reading:${t.id}`;
  const secs = drill ? 10 * 60 : 60 * 60;
  const [s, setS] = useState<Saved>(() => { try { return JSON.parse(localStorage.getItem(key) || '') as Saved; } catch { return { answers: {}, flagged: [], hls: [] }; } });
  const sRef = useRef(s); sRef.current = s;
  const save = (x: Saved) => { sRef.current = x; setS(x); localStorage.setItem(key, JSON.stringify(x)); touchSession({ id: key, title: t.title, href: location.pathname + location.search, detail: `Reading · ${Object.keys(x.answers).length} answered` }); };
  const patch = (f: (o: Saved) => Partial<Saved>) => save({ ...sRef.current, ...f(sRef.current) });
  const [pi, setPi] = useState(0), [mtab, setMtab] = useState<'passage' | 'questions'>('passage');
  const [cur, setCur] = useState<number | null>(null), [confirm, setConfirm] = useState(false), [report, setReport] = useState<number | null>(null);
  const [ev, setEv] = useState<{ p: number; quote: string } | null>(null);
  const review = !!s.marked;
  const { left, reset } = useCountdown(key + ':t', secs, !review);
  const flagged = useMemo(() => new Set(s.flagged), [s.flagged]);
  const nums = t.passages.flatMap(p => p.groups.flatMap(g => g.items.map(i => i.n))).sort((a, b) => a - b);
  const passageOf = (n: number) => Math.max(0, t.passages.findIndex(p => p.groups.some(g => g.items.some(i => i.n === n))));
  const started = useRef(Date.now());

  useEffect(() => { if (left <= 0 && !review) { toast('Time is up. Your answers have been submitted.'); submit(); } }, [left <= 0]);
  useEffect(() => { if (cur != null && passageOf(cur) !== pi) setPi(passageOf(cur)); }, [cur]);

  function submit() {
    const groups = t.passages.flatMap(p => p.groups);
    const s = sRef.current;
    const marked = mark(groups, s.answers), raw = marked.filter(m => m.correct).length, max = marked.length;
    const band = rawToBand('reading', raw, max);
    const next = { ...s, marked, band };
    save(next); setConfirm(false); window.scrollTo(0, 0);
    if (!drill) mockRecord('reading', band, t.id);
    api<{ id: string }>('/api/skills', { skill: 'reading', mode: drill ? 'drill' : 'full', contentId: drill ? `drill:${drill}` : t.id, raw, max,
      durationMs: Date.now() - started.current, answers: s.answers, tallies: byType(marked) })
      .then(r => { save({ ...next, savedId: r.id }); loadProfile(); }).catch(() => toast('Saved on this device. Sign in again to sync your score.'));
  }
  const restart = () => { localStorage.removeItem(key); reset(); location.reload(); };
  const showEvidence = (it: Item) => {
    const p = passageOf(it.n); setPi(p); setMtab('passage'); setEv({ p, quote: it.evidenceQuote });
    requestAnimationFrame(() => setTimeout(() => document.querySelector('.passage mark.ev')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 60));
  };
  const jump = (n: number) => { setPi(passageOf(n)); setMtab('questions'); setCur(n); setTimeout(() => jumpTo(n), 30); };
  const answered = nums.filter(n => { const v = s.answers[n]; return Array.isArray(v) ? v.length : v; }).length;
  const P = t.passages[pi];
  const parts = t.passages.map((p, i) => { const ns = p.groups.flatMap(g => g.items.map(x => x.n)); return { label: `P${i + 1}`, from: Math.min(...ns), to: Math.max(...ns) }; });

  return <div class="exam">
    <div class="exambar">
      <span class="title">{t.title}</span>
      {t.passages.length > 1 && <Seg label="Passage" value={String(pi)} onChange={v => setPi(+v)} options={t.passages.map((_, i) => [String(i), drill ? `Text ${i + 1}` : `Passage ${i + 1}`] as [string, string])} />}
      <span class="grow" />
      {review ? <><span class="badge pen">Review</span><button class="btn ghost sm" onClick={restart}><Icon name="refresh" size={16} />Try again</button></>
        : <><span class={`clock ${left < 300 ? 'low' : ''}`} role="timer" aria-label="Time left">{fmtClock(left)}</span>
          <button class="btn pen sm" onClick={() => setConfirm(true)}>Submit</button></>}
    </div>
    <div class="mtabs"><Seg label="View" value={mtab} onChange={setMtab} options={[['passage', 'Passage'], ['questions', `Questions ${answered}/${nums.length}`]]} /></div>
    <Split>
      <div class={`pane ${mtab === 'questions' ? 'hide-m' : ''}`}>
        <PassageView key={P.id} p={P} hls={s.hls.filter(h => h.p === pi)} evidence={ev?.p === pi ? ev.quote : null}
          onHls={hs => patch(o => ({ hls: [...o.hls.filter(h => h.p !== pi), ...hs.map(h => ({ ...h, p: pi }))] }))} />
      </div>
      <div class={`pane ${mtab === 'passage' ? 'hide-m' : ''}`}>
        <div class="qpane">
          {review && pi === 0 && <ScoreCard marked={s.marked!} band={s.band!} drill={drill} />}
          <QuestionGroups groups={P.groups} answers={s.answers} marked={s.marked} flagged={flagged} current={cur} onFocusQ={setCur}
            paragraphLabels={P.paragraphs.map(x => x.label!).filter(Boolean)}
            onAnswer={(n, v) => patch(o => ({ answers: { ...o.answers, [n]: v } }))}
            onFlag={n => patch(o => ({ flagged: o.flagged.includes(n) ? o.flagged.filter(x => x !== n) : [...o.flagged, n] }))}
            onEvidence={showEvidence} onReport={setReport} />
          {pi < t.passages.length - 1 && <button class="btn ghost" style="margin-top:28px" onClick={() => { setPi(pi + 1); document.querySelector('.qpane')?.parentElement?.scrollTo(0, 0); }}>
            Next: {drill ? `Text ${pi + 2}` : `Passage ${pi + 2}`}<Icon name="arrow" size={16} /></button>}
          {review && pi === t.passages.length - 1 && <div class="row" style="margin-top:28px">
            {mockActive() && <a class="btn pen" href="/mock">Continue the mock</a>}
            <a class="btn" href="/reading">Back to Reading</a><a class="btn ghost" href="/">Your desk</a></div>}
        </div>
      </div>
    </Split>
    <QuestionStrip nums={nums} answers={s.answers} flagged={flagged} marked={s.marked} current={cur} onJump={jump} parts={parts} />
    {confirm && <Modal label="Submit answers" onClose={() => setConfirm(false)}>
      <div class="mhead"><h2>Submit your answers?</h2></div>
      <div class="mbody">
        <p>{answered} of {nums.length} answered{s.flagged.length ? `, ${s.flagged.length} flagged for review` : ''}. {nums.length - answered > 0 && 'Blank answers score zero; a guess costs nothing.'}</p>
        <div class="row"><button class="btn pen" onClick={submit}>Submit and mark</button><button class="btn ghost" onClick={() => setConfirm(false)}>Keep working</button></div>
      </div>
    </Modal>}
    {report != null && <ReportModal n={report} contentId={drill ? `drill:${drill}` : t.id} skill="reading" onClose={() => setReport(null)} />}
  </div>;
}

/** Draggable 50/50 split; arrow keys move it too. */
export function Split({ children }: { children: any }) {
  const [pct, setPct] = useState(() => Number(localStorage.getItem('split')) || 50);
  const box = useRef<HTMLDivElement>(null);
  const set = (v: number) => { const c = Math.max(28, Math.min(72, v)); setPct(c); localStorage.setItem('split', String(c)); };
  const down = (e: PointerEvent) => {
    const el = e.currentTarget as HTMLElement; el.setPointerCapture(e.pointerId);
    const move = (m: PointerEvent) => { const r = box.current!.getBoundingClientRect(); set(((m.clientX - r.left) / r.width) * 100); };
    const up = () => { el.removeEventListener('pointermove', move as any); el.removeEventListener('pointerup', up); };
    el.addEventListener('pointermove', move as any); el.addEventListener('pointerup', up);
  };
  const [a, b] = children as any[];
  return <div class="split" ref={box} style={{ '--split': `${pct}%` } as any}>
    {a}
    <button class="gutter" aria-label="Resize panes" role="separator" aria-orientation="vertical" aria-valuenow={Math.round(pct)} aria-valuemin={28} aria-valuemax={72}
      onPointerDown={down as any} onDblClick={() => set(50)} onKeyDown={e => { if (e.key === 'ArrowLeft') set(pct - 4); if (e.key === 'ArrowRight') set(pct + 4); }} />
    {b}
  </div>;
}

/** Passage with highlighter, margin notes and evidence marking. */
function PassageView({ p, hls, onHls, evidence }: { p: Passage; hls: HL[]; onHls: (h: HL[]) => void; evidence: string | null }) {
  const [pop, setPop] = useState<{ x: number; y: number; para: number; a: number; b: number; hit?: number } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const norm = (s: string) => s.replace(/\s+/g, ' ');
  const evRange = (para: number) => {
    if (!evidence) return null;
    const txt = norm(p.paragraphs[para].text), q = norm(evidence).trim(), i = txt.indexOf(q);
    return i >= 0 ? [i, i + q.length] as const : null;
  };
  const offsetIn = (el: HTMLElement, node: Node, off: number) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n: Node | null, acc = 0;
    while ((n = w.nextNode())) { if (n === node) return acc + off; acc += (n.textContent || '').length; }
    return acc;
  };
  const onUp = () => {
    const sel = getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return;
    const r = sel.getRangeAt(0);
    const pa = (r.startContainer.parentElement as HTMLElement)?.closest<HTMLElement>('[data-para]');
    if (!pa || !root.current?.contains(pa)) return;
    const para = +pa.dataset.para!;
    const pb = (r.endContainer.parentElement as HTMLElement)?.closest<HTMLElement>('[data-para]');
    const a = offsetIn(pa, r.startContainer, r.startOffset);
    const b = pb === pa ? offsetIn(pa, r.endContainer, r.endOffset) : (pa.textContent || '').length;
    if (b - a < 2) return;
    const rect = r.getBoundingClientRect();
    setPop({ x: Math.min(innerWidth - 260, Math.max(8, rect.left + rect.width / 2 - 120)), y: Math.max(64, rect.top - 48), para, a, b });
  };
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('.hlpop')) setPop(null); };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setPop(null);
    addEventListener('mousedown', close); addEventListener('keydown', esc);
    return () => { removeEventListener('mousedown', close); removeEventListener('keydown', esc); };
  }, []);
  const add = (color: HL['color'], note?: string) => {
    if (!pop) return;
    const rest = hls.filter(h => !(h.para === pop.para && h.a < pop.b && h.b > pop.a));
    onHls([...rest, { p: -1, para: pop.para, a: pop.a, b: pop.b, color, note }]); setPop(null); getSelection()?.removeAllRanges();
  };
  const clear = () => { if (!pop) return; onHls(hls.filter(h => !(h.para === pop.para && h.a < pop.b && h.b > pop.a))); setPop(null); getSelection()?.removeAllRanges(); };

  const render = (para: number, text: string) => {
    const t = norm(text);
    const marks = hls.filter(h => h.para === para).map(h => ({ a: h.a, b: h.b, cls: `hl ${h.color === 'mint' ? 'mint' : ''}`, note: h.note, h }));
    const e = evRange(para); if (e) marks.push({ a: e[0], b: e[1], cls: 'ev', note: undefined, h: null as any });
    const cuts = [...new Set([0, t.length, ...marks.flatMap(m => [m.a, m.b])])].filter(x => x >= 0 && x <= t.length).sort((x, y) => x - y);
    const out: any[] = [];
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i], b = cuts[i + 1], seg = t.slice(a, b);
      const ms = marks.filter(m => m.a <= a && m.b >= b);
      let node: any = seg;
      for (const m of ms) node = <mark class={m.cls} data-note={m.note || undefined} title={m.note || undefined}
        onClick={m.h ? (ev: MouseEvent) => { const r = (ev.currentTarget as HTMLElement).getBoundingClientRect(); setPop({ x: Math.max(8, r.left), y: Math.max(64, r.top - 48), para, a: m.h.a, b: m.h.b, hit: 1 }); } : undefined}>{node}</mark>;
      out.push(<span key={i}>{node}</span>);
    }
    return out;
  };
  const notes = hls.filter(h => h.note);
  return <article class="passage" ref={root} onMouseUp={onUp} onTouchEnd={() => setTimeout(onUp, 30)}>
    <p class="eyebrow">Reading passage</p>
    <h2>{p.title}</h2>
    {p.subtitle && <p class="sub">{p.subtitle}</p>}
    {p.paragraphs.map((x, i) => <p key={i} data-para={i}>{x.label && <span class="plabel" aria-label={`Paragraph ${x.label}`}>{x.label}</span>}{render(i, x.text)}</p>)}
    {notes.length > 0 && <div class="notes-margin" aria-label="Your margin notes">
      <p class="eyebrow" style="margin:0">Margin notes</p>
      {notes.map((h, i) => <div class="mn" key={i}><Icon name="note" size={16} /><div><q>{norm(p.paragraphs[h.para].text).slice(h.a, h.b).slice(0, 90)}</q>{h.note}</div></div>)}
    </div>}
    {pop && <div class="hlpop" style={{ left: pop.x + 'px', top: pop.y + 'px' }} role="toolbar" aria-label="Highlight">
      <button onClick={() => add('yellow')}><i class="sw" style="background:var(--hl-yellow)" />Yellow</button>
      <button onClick={() => add('mint')}><i class="sw" style="background:var(--hl-mint)" />Mint</button>
      <button onClick={() => { const n = prompt('Margin note'); if (n) add('yellow', n.slice(0, 280)); }}><Icon name="note" size={14} />Note</button>
      <button onClick={clear}><Icon name="x" size={14} />Clear</button>
    </div>}
  </article>;
}

function ScoreCard({ marked, band, drill }: { marked: Marked[]; band: number; drill?: string }) {
  const raw = marked.filter(m => m.correct).length, types = byType(marked);
  return <section class="scorecard" aria-label="Your score">
    <div><p class="eyebrow">{drill ? 'Drill estimate' : 'Academic Reading band'}</p><div class="big">{band.toFixed(1)}</div>
      <p class="mono small" style="margin:6px 0 0">{raw} / {marked.length} correct</p></div>
    <div class="typebars">{types.map(x => <div class="tb" key={x.tag}><span>{QTYPE_NAMES[x.tag as QType] || x.tag}</span>
      <Meter value={x.rate} tone={x.rate >= .9 ? 'ok' : x.rate < .6 ? 'pen' : ''} label={`${x.tag} accuracy`} /><span>{x.right}/{x.total}</span></div>)}
      <p class="small muted" style="margin:4px 0 0">Click <b>Show evidence</b> under any question to see the sentence that decides it.{types[0]?.rate < .75 && <> Weakest: <a href={`/reading/drill/${types[0].tag}`}>drill {QTYPE_NAMES[types[0].tag as QType]}</a>.</>}</p>
    </div>
  </section>;
}

export function ReportModal({ n, contentId, skill, onClose }: { n: number; contentId: string; skill: 'reading' | 'listening'; onClose: () => void }) {
  const [reason, setReason] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const send = () => { setBusy(true); api('/api/reports', { skill, contentId, questionNo: n, reason }).then(() => { toast('Thanks. We will check question ' + n + '.'); onClose(); }).catch(e => { setErr(e.message); setBusy(false); }); };
  return <Modal label={`Report question ${n}`} onClose={onClose}>
    <div class="mhead"><h2>Report question {n}</h2><p class="muted small">Tell us what looks wrong: the key, the wording, or the evidence.</p></div>
    <div class="mbody">
      <textarea class="input" rows={4} style="width:100%" autofocus value={reason} onInput={e => setReason(e.currentTarget.value)} placeholder="e.g. “NOT GIVEN” should be FALSE because paragraph C says…" />
      {err && <p class="err">{err}</p>}
      <div class="row" style="margin-top:12px"><button class="btn" disabled={busy || reason.trim().length < 4} onClick={send}>Send report</button><button class="btn ghost" onClick={onClose}>Cancel</button></div>
    </div>
  </Modal>;
}

export const goReading = () => nav('/reading');
