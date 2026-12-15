// Renders Reading and Listening question groups for answering and for review.
import type { ComponentChildren } from 'preact';
import { QTYPE_NAMES, TYPED, type Group, type Item, type Answers, type Marked, type Option } from '../../../shared/exam';
import { limitText } from '../../../shared/bands';
import { Icon } from '../Icon';

type Props = {
  groups: Group[];
  answers: Answers;
  onAnswer: (n: number, v: string | string[]) => void;
  marked?: Marked[] | null;              // review mode when present
  flagged?: Set<number>;
  onFlag?: (n: number) => void;
  onEvidence?: (it: Item) => void;       // review: show the deciding sentence in the source
  onReport?: (n: number) => void;
  paragraphLabels?: string[];            // matching_info without explicit options
  current?: number | null;
  onFocusQ?: (n: number) => void;
};

const TF: Record<string, string[]> = { tfng: ['TRUE', 'FALSE', 'NOT GIVEN'], ynng: ['YES', 'NO', 'NOT GIVEN'] };

export function QuestionGroups(p: Props) {
  return <div class="qgroups">{p.groups.map(g => <GroupView key={g.id} g={g} {...p} />)}</div>;
}

function GroupView({ g, ...p }: Props & { g: Group }) {
  const from = g.items[0].n, to = g.items[g.items.length - 1].n;
  const review = !!p.marked;
  const opts: Option[] = g.options?.length ? g.options : g.type === 'matching_info' ? (p.paragraphLabels || []).map(k => ({ key: k, text: `Paragraph ${k}` })) : [];
  const showBox = opts.length > 0 && !['mcq', 'mcq_multi', 'matching_info', 'map_label'].includes(g.type);
  return <section class="qgroup" aria-labelledby={`gh-${g.id}`}>
    <header>
      <p class="eyebrow" id={`gh-${g.id}`}>Questions {from}{to !== from ? `–${to}` : ''} · {QTYPE_NAMES[g.type]}</p>
      <p class="instr">{g.instructions}</p>
      {g.limit && <p class="limit">Write <b>{limitText(g.limit)}</b> for each answer.</p>}
    </header>
    {showBox && <dl class="optbox">{opts.map(o => <div key={o.key}><dt>{o.key}</dt><dd>{o.text}</dd></div>)}</dl>}
    {g.diagram && <Diagram g={g} answers={p.answers} />}
    {g.title && <h4 class="gtitle">{g.title}</h4>}
    {g.type === 'mcq_multi' ? <Multi g={g} {...p} /> :
      (g.template || g.table) ? <Template g={g} {...p} /> :
      g.items.map(it => <Q key={it.n} it={it} g={g} p={p}>
        {TF[g.type] ? <Choice n={it.n} values={TF[g.type].map(v => ({ key: v, text: v }))} compact p={p} /> :
          g.type === 'mcq' ? <Choice n={it.n} values={g.itemOptions?.[it.n] || g.options || []} p={p} /> :
          TYPED.includes(g.type) ? <Typed n={it.n} p={p} limit={!!g.limit} /> :
          <Select n={it.n} opts={opts} p={p} />}
      </Q>)}
    {review && <Explain g={g} p={p} />}
  </section>;
}

/** One question row: number, prompt, control, flag. */
function Q({ it, g, p, children }: { it: Item; g: Group; p: Props; children: ComponentChildren }) {
  const m = p.marked?.find(x => x.n === it.n);
  const state = m ? (m.correct ? 'right' : 'wrong') : p.answers[it.n] !== undefined && p.answers[it.n] !== '' ? 'done' : '';
  const prompt = it.prompt.replace(/\[\[\d+\]\]|_{3,}/g, '……');
  return <div id={`q-${it.n}`} class={`q ${state} ${p.current === it.n ? 'cur' : ''}`} onFocusCapture={() => p.onFocusQ?.(it.n)}>
    <span class="qn" aria-hidden="true">{it.n}</span>
    <div class="qbody">
      {prompt && <p class="qp" id={`qp-${it.n}`}>{prompt}</p>}
      {children}
      {m && !m.correct && <p class="key"><Icon name="check" size={14} /> {g.type === 'mcq_multi' ? m.expected : it.answer.join(' / ')}</p>}
    </div>
    {p.onFlag && !p.marked && <button type="button" class={`flagbtn ${p.flagged?.has(it.n) ? 'on' : ''}`} aria-pressed={!!p.flagged?.has(it.n)}
      aria-label={`Flag question ${it.n} for review`} title="Flag for review" onClick={() => p.onFlag!(it.n)}><Icon name="flag" size={16} /></button>}
    {m && <span class={`verdict ${m.correct ? 'ok' : 'no'}`} aria-label={m.correct ? 'Correct' : 'Incorrect'}><Icon name={m.correct ? 'check' : 'x'} size={16} /></span>}
  </div>;
}

function Choice({ n, values, p, compact }: { n: number; values: Option[]; p: Props; compact?: boolean }) {
  const v = String(p.answers[n] ?? '');
  return <div class={`choices ${compact ? 'compact' : ''}`} role="radiogroup" aria-labelledby={`qp-${n}`}>
    {values.map(o => <label key={o.key} class={v === o.key ? 'on' : ''}>
      <input type="radio" name={`q${n}`} value={o.key} checked={v === o.key} disabled={!!p.marked} onChange={() => p.onAnswer(n, o.key)} />
      {!compact && <b>{o.key}</b>}<span>{o.text}</span></label>)}
  </div>;
}

function Select({ n, opts, p }: { n: number; opts: Option[]; p: Props }) {
  const v = String(p.answers[n] ?? '');
  return <select class="qsel" aria-labelledby={`qp-${n}`} aria-label={`Answer ${n}`} value={v} disabled={!!p.marked} onChange={e => p.onAnswer(n, e.currentTarget.value)}>
    <option value="">Choose…</option>
    {opts.map(o => <option key={o.key} value={o.key}>{o.key}{o.text && o.text !== `Paragraph ${o.key}` ? ` — ${o.text.length > 60 ? o.text.slice(0, 58) + '…' : o.text}` : ''}</option>)}
  </select>;
}

function Typed({ n, p, inline }: { n: number; p: Props; limit?: boolean; inline?: boolean }) {
  const m = p.marked?.find(x => x.n === n);
  return <input type="text" class={`gap ${inline ? 'inline' : ''} ${m ? (m.correct ? 'right' : 'wrong') : ''}`} aria-label={`Answer ${n}`} autocomplete="off" autocapitalize="off"
    spellcheck={false} placeholder={inline ? String(n) : 'Your answer'} value={String(p.answers[n] ?? '')} readOnly={!!p.marked}
    onInput={e => p.onAnswer(n, e.currentTarget.value)} onFocus={() => p.onFocusQ?.(n)} id={inline ? `q-${n}` : undefined} />;
}

/** Summary, notes, flow-chart and table completion: gaps sit inside the text. */
function Template({ g, ...p }: Props & { g: Group }) {
  const gap = (s: string) => s.split(/(\[\[\d+\]\])/).map((part, i) => {
    const m = part.match(/^\[\[(\d+)\]\]$/);
    if (!m) return <span key={i}>{part}</span>;
    const n = +m[1], mk = p.marked?.find(x => x.n === n), it = g.items.find(x => x.n === n);
    return <span key={i} class="gapwrap"><Typed n={n} p={p} inline />
      {mk && !mk.correct && <span class="gapkey">{it?.answer[0]}</span>}</span>;
  });
  const flow = g.template?.split('\n').some(l => l.startsWith('-> '));
  return <div class={`tmpl ${flow ? 'flow' : ''}`}>
    {g.template?.split('\n').filter(l => l.trim()).map((l, i) =>
      l.startsWith('## ') ? <h5 key={i}>{gap(l.slice(3))}</h5> :
      l.startsWith('-> ') ? <div key={i} class="step">{gap(l.slice(3))}</div> :
      l.startsWith('- ') ? <p key={i} class="bullet">{gap(l.slice(2))}</p> : <p key={i}>{gap(l)}</p>)}
    {g.table && <div class="scroll-x"><table class="data tmpltable"><thead><tr>{g.table.head.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
      <tbody>{g.table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{gap(c)}</td>)}</tr>)}</tbody></table></div>}
  </div>;
}

function Multi({ g, ...p }: Props & { g: Group }) {
  const first = g.items[0].n, pick = g.pick || g.items.length;
  const cur = (Array.isArray(p.answers[first]) ? p.answers[first] : []) as string[];
  const toggle = (k: string) => {
    const next = cur.includes(k) ? cur.filter(x => x !== k) : cur.length < pick ? [...cur, k] : cur;
    p.onAnswer(first, next);
  };
  const key = new Set(g.items.flatMap(i => i.answer));
  return <div id={`q-${first}`} class="q multi">
    <span class="qn" aria-hidden="true">{first}–{g.items[g.items.length - 1].n}</span>
    <div class="qbody">
      {g.items[0].prompt && <p class="qp">{g.items[0].prompt}</p>}
      <p class="small muted">Choose {pick === 2 ? 'TWO' : 'THREE'} letters. {cur.length}/{pick} chosen.</p>
      <div class="choices">{(g.options || []).map(o => <label key={o.key} class={`${cur.includes(o.key) ? 'on' : ''} ${p.marked ? (key.has(o.key) ? 'keyed' : cur.includes(o.key) ? 'miss' : '') : ''}`}>
        <input type="checkbox" checked={cur.includes(o.key)} disabled={!!p.marked || (!cur.includes(o.key) && cur.length >= pick)} onChange={() => toggle(o.key)} />
        <b>{o.key}</b><span>{o.text}</span></label>)}</div>
    </div>
    {p.onFlag && !p.marked && <button type="button" class={`flagbtn ${p.flagged?.has(first) ? 'on' : ''}`} aria-pressed={!!p.flagged?.has(first)} aria-label={`Flag questions ${first}`} onClick={() => p.onFlag!(first)}><Icon name="flag" size={16} /></button>}
  </div>;
}

/** Inline SVG diagram or map with numbered boxes (diagram_label) or letter pins (map_label). */
function Diagram({ g, answers }: { g: Group; answers: Answers }) {
  const d = g.diagram!;
  const [, , w, h] = d.viewBox.split(/\s+/).map(Number);
  return <figure class="diagram">
    <svg viewBox={d.viewBox} role="img" aria-label={d.caption || 'Diagram for these questions'}>
      <g class="art" dangerouslySetInnerHTML={{ __html: d.svg }} />
      {d.labels.map((l, i) => {
        const t = l.key ?? String(l.n), filled = l.n != null && answers[l.n];
        const r = Math.max(11, Math.min(w, h) * 0.032);
        return <g key={i} class={`pin ${l.key ? 'letter' : 'num'} ${filled ? 'filled' : ''}`} transform={`translate(${l.x} ${l.y})`}>
          {l.key ? <circle r={r} /> : <rect x={-r * 1.2} y={-r * 0.85} width={r * 2.4} height={r * 1.7} rx={3} />}
          <text text-anchor="middle" dy=".35em" style={{ fontSize: `${r * 1.05}px` }}>{t}</text>
        </g>;
      })}
    </svg>
    {d.caption && <figcaption class="small muted">{d.caption}</figcaption>}
  </figure>;
}

function Explain({ g, p }: { g: Group; p: Props }) {
  return <details class="explain" open={g.items.some(it => !p.marked?.find(x => x.n === it.n)?.correct)}>
    <summary>Why these answers</summary>
    <ol>{g.items.map(it => <li key={it.n} value={it.n}>
      <p>{it.explanation}</p>
      <div class="row" style="gap:8px">
        {p.onEvidence && <button type="button" class="btn ghost sm" onClick={() => p.onEvidence!(it)}><Icon name="search" size={14} />Show evidence</button>}
        {p.onReport && <button type="button" class="link small" onClick={() => p.onReport!(it.n)}>Report this question</button>}
      </div>
    </li>)}</ol>
  </details>;
}

/** Bottom navigator 1–40: answered, unanswered, flagged, and in review right/wrong. */
export function QuestionStrip({ nums, answers, flagged, marked, current, onJump, parts }: {
  nums: number[]; answers: Answers; flagged: Set<number>; marked?: Marked[] | null; current?: number | null; onJump: (n: number) => void;
  parts?: { label: string; from: number; to: number }[];
}) {
  const answered = (n: number) => { const v = answers[n]; return Array.isArray(v) ? v.length > 0 : v !== undefined && String(v).trim() !== ''; };
  const multiOwner = (n: number) => !(n in answers) && nums.includes(n - 1) && Array.isArray(answers[n - 1]) ? n - 1 : n;
  const done = nums.filter(n => answered(multiOwner(n))).length;
  const groups = parts?.length ? parts : [{ label: '', from: nums[0], to: nums[nums.length - 1] }];
  return <nav class="qstrip" aria-label="Question navigator">
    {groups.map(gp => <div class="qs-part" key={gp.label}>
      {gp.label && <span class="qs-label">{gp.label}</span>}
      <div class="qs-nums">{nums.filter(n => n >= gp.from && n <= gp.to).map(n => {
        const m = marked?.find(x => x.n === n);
        const cls = m ? (m.correct ? 'right' : 'wrong') : answered(multiOwner(n)) ? 'done' : '';
        return <button key={n} type="button" class={`${cls} ${flagged.has(n) ? 'flag' : ''} ${current === n ? 'cur' : ''}`} onClick={() => onJump(n)}
          aria-label={`Question ${n}${cls === 'done' ? ', answered' : cls === 'right' ? ', correct' : cls === 'wrong' ? ', incorrect' : ', not answered'}${flagged.has(n) ? ', flagged' : ''}`}>{n}</button>;
      })}</div>
    </div>)}
    <span class="qs-count mono">{done}/{nums.length}</span>
  </nav>;
}

export const jumpTo = (n: number) => {
  const el = document.getElementById(`q-${n}`);
  if (!el) return;
  el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
  (el.matches('input,select') ? el : el.querySelector<HTMLElement>('input,select,textarea'))?.focus({ preventScroll: true });
};
