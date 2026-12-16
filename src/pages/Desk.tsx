import '../styles/modules.css';
import { profile, countdown, loadProfile, type Profile, type Weak } from '../lib/profile';
import { reloadUser } from '../lib/auth';
import { fmtBand, fmtDate } from '../lib/api';
import { Icon } from '../components/Icon';
import { Meter, Modal, useTitle } from '../components/ui';
import { sessions, dropSession, type Session } from '../lib/sessions';
import { nav } from '../lib/router';
import { rung } from '../../shared/bands';
import { QTYPE_NAMES, type QType } from '../../shared/exam';
import { game } from '../../shared/game';
import { BandChart } from '../components/BandChart';
import { useEffect, useState } from 'preact/hooks';

const BADGE_ICON: Record<string, string> = { first: 'flag', books: 'book', ears: 'listening', pen: 'writing', clean: 'star', target: 'target', hunter: 'radar', fire: 'flame', mock: 'trophy' };
/** Counts up to n once on mount (skipped under reduced motion). */
function useCount(n: number, ms = 900) {
  const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [v, setV] = useState(still ? n : 0);
  useEffect(() => {
    if (still) { setV(n); return; }
    let raf = 0; const t0 = performance.now();
    const tick = (t: number) => { const k = Math.min(1, (t - t0) / ms); setV(Math.round(n * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [n]);
  return v;
}
const plural = (n: number, w: string) => `${w}${n === 1 ? '' : 's'}`;

function GameRow({ p }: { p: Profile }) {
  const top = p.weak.find(w => !w.retired);
  const g = game({ ...(p.counts ?? { reading: 0, listening: 0, drills: 0, essays: 0, speaking: 0, mocks: 0, atTarget: 0, bestRaw: 0, retired: 0, daysWeek: 0, t2Week: 0 }),
    streak: p.streak.days, topWeak: top ? { tag: top.tag, label: tagName(top), clear: top.clear_streak } : null });
  const xp = useCount(g.xp), pct = Math.min(1, (g.xp - g.floor) / (g.next - g.floor)), got = g.badges.filter(b => b.got).length;
  return <section class="gamerow" aria-label="Progress and rewards">
    <div class="lvl">
      <div class="lvl-badge" aria-hidden="true"><Icon name="atom" size={22} /><b>{g.level}</b></div>
      <div style="min-width:0;flex:1">
        <p class="eyebrow">Level {g.level} · {g.title}</p>
        <p class="xp"><span class="mono">{xp.toLocaleString()}</span> XP <span class="small muted">· {(g.next - g.xp).toLocaleString()} to level {g.level + 1}</span></p>
        <div class="xpbar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct * 100)} aria-label="Progress to next level"><i style={{ '--p': pct } as any} /></div>
      </div>
    </div>
    <div class="quests"><p class="eyebrow"><Icon name="quest" size={14} />Weekly quests</p>
      <ul>{g.quests.map(q => <li key={q.id} class={q.have >= q.need ? 'done' : ''}>
        <span class="qn">{q.have >= q.need && <Icon name="check" size={14} />}{q.name}</span>
        <span class="qbar"><i style={{ '--p': q.have / q.need } as any} /></span>
        <span class="mono small muted">{q.have}/{q.need} · +{q.xp}</span></li>)}</ul></div>
    <div class="badges"><p class="eyebrow"><Icon name="trophy" size={14} />Badges <span class="mono">{got}/{g.badges.length}</span></p>
      <ul>{g.badges.map(b => <li key={b.id} class={b.got ? 'got' : ''} title={`${b.name}: ${b.hint}`}>
        <Icon name={b.got ? BADGE_ICON[b.id] : 'lock'} size={18} /><span class="sr-only">{b.name}{b.got ? '' : ' (locked)'}: {b.hint}</span></li>)}</ul></div>
  </section>;
}

const SKILL: Record<string, { label: string; icon: string; href: string; cta: string }> = {
  reading: { label: 'Reading', icon: 'reading', href: '/reading', cta: 'Take a test' },
  listening: { label: 'Listening', icon: 'listening', href: '/listening', cta: 'Take a test' },
  writing: { label: 'Writing', icon: 'writing', href: '/write/2', cta: 'Write an essay' },
  speaking: { label: 'Speaking', icon: 'speaking', href: '/speaking?tab=cue', cta: 'Cue card' },
};
const WCRIT: Record<string, string> = { TR: 'Task response', CC: 'Coherence & cohesion', LR: 'Vocabulary', GRA: 'Grammar' };
export const tagName = (w: Pick<Weak, 'skill' | 'tag'>) =>
  w.skill === 'writing' ? `Writing: ${WCRIT[w.tag] || w.tag}` : w.tag.startsWith('part') ? `Listening Part ${w.tag.slice(4)}` : `${w.skill === 'reading' ? 'Reading' : 'Listening'}: ${QTYPE_NAMES[w.tag as QType] || w.tag}`;
export const drillHref = (w: Pick<Weak, 'skill' | 'tag'>) =>
  w.skill === 'reading' ? `/reading/drill/${w.tag}` : w.skill === 'listening' ? (w.tag.startsWith('part') ? `/listening/drill/${w.tag.slice(4)}` : '/listening/drill/3') : w.skill === 'writing' ? '/write/2' : '/speaking';
export const contentName = (skill: string, id: string, mode: string) => {
  if (skill === 'writing') return mode === 'T1' ? 'Writing Task 1' : 'Writing Task 2';
  if (id.startsWith('drill:')) return skill === 'listening' ? `Listening Part ${id.slice(6)} drill` : `Drill · ${QTYPE_NAMES[id.slice(6) as QType] || id.slice(6)}`;
  if (skill === 'speaking') return mode === 'self_report' ? 'Speaking self-report' : 'Speaking practice';
  if (skill === 'mock') return 'Full mock exam';
  const m = id.match(/^([rl])(\d+)/);
  return m ? `${m[1] === 'r' ? 'Reading' : 'Listening'} test ${m[2]}` : id;
};

/** Today's set: built from the countdown phase, weak spots and the weakest skill. */
function todaysSet(p: Profile) {
  const cd = countdown(p.exam_date), out: { label: string; href: string; mins: number }[] = [];
  const weak = p.weak.filter(w => !w.retired).slice(0, 2);
  const skills = (['reading', 'listening', 'writing', 'speaking'] as const);
  const untried = skills.filter(s => !p.skills[s].n);
  const lowest = skills.filter(s => p.skills[s].band != null).sort((a, b) => (p.skills[a].band! - p.skills[b].band!))[0] || p.weakest_skill || 'reading';
  if (cd?.phase === 'Mock sprint') out.push({ label: 'Full mock exam', href: '/mock', mins: 150 });
  for (const w of weak) out.push({ label: tagName(w), href: drillHref(w), mins: 10 });
  if (untried.length && out.length < 3) { const s = untried[0]; out.push({ label: s === 'writing' ? 'Your first Task 2 essay' : s === 'speaking' ? 'Your first cue card' : `Your first ${s} test`, href: s === 'reading' ? '/reading/r1' : s === 'listening' ? '/listening/l1' : SKILL[s].href, mins: s === 'reading' ? 60 : s === 'listening' ? 30 : s === 'writing' ? 40 : 5 }); }
  if (out.length < 3) out.push(lowest === 'writing' ? { label: 'Task 2 essay', href: '/write/2', mins: 40 } : lowest === 'speaking' ? { label: 'Cue card, 2 minutes', href: '/speaking?tab=cue&card=random', mins: 5 } : lowest === 'listening' ? { label: 'Listening Part 3 drill', href: '/listening/drill/3', mins: 8 } : { label: 'True / False / Not Given drill', href: '/reading/drill/tfng', mins: 10 });
  if (out.length < 3) out.push({ label: 'Pronunciation lab, 5 minutes', href: '/speaking?tab=lab', mins: 5 });
  return out.filter((x, i) => out.findIndex(y => y.href === x.href) === i).slice(0, 3);
}

/** Centred "pick up where you left off" prompt: unfinished work in this browser, up to 4, once per visit. */
function Resume() {
  const [list, setList] = useState<Session[]>(() => sessionStorage.getItem('bm:resumed') ? [] : sessions());
  if (!list.length) return null;
  const close = () => { sessionStorage.setItem('bm:resumed', '1'); setList([]); };
  const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return m < 60 ? `${Math.max(1, m)} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : fmtDate(t); };
  return <Modal label="Continue your session" onClose={close} center class="resume">
    <div class="mhead"><p class="eyebrow">Welcome back</p><h2 style="margin:0">Continue where you left off?</h2></div>
    <div class="mbody">
      <ul class="resumelist">{list.map(x => <li key={x.id}>
        <div style="min-width:0"><b>{x.title}</b><span class="small muted">{x.detail ? `${x.detail} · ` : ''}{ago(x.at)}</span></div>
        <button class="btn sm" onClick={() => { close(); nav(x.href); }}>Continue</button>
        <button class="iconbtn" aria-label={`Forget ${x.title}`} title="Forget this one" onClick={() => { dropSession(x.id); const l = list.filter(y => y.id !== x.id); l.length ? setList(l) : close(); }}><Icon name="x" size={16} /></button>
      </li>)}</ul>
      <button class="link small" style="margin-top:12px" onClick={close}>Not now</button>
    </div>
  </Modal>;
}

export function Desk() {
  useTitle('Desk');
  const p = profile.value;
  if (p === undefined) return <div class="wrap page" aria-busy="true" />;
  if (!p) return <div class="wrap page"><p class="err">Your desk could not load. <button class="link" onClick={() => loadProfile()}>Try again</button></p></div>;
  if (p.blocked) return <div class="wrap page"><h1>One more step</h1><p class="note-box">{p.blocked} <a href="/signin">Sign in again</a>.</p></div>;
  const cd = countdown(p.exam_date), set = todaysSet(p);
  const hello = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening';
  const days = Array.from({ length: 7 }, (_, i) => 6 - i);
  const lastIdx = p.streak.last ? Math.round((Date.parse(new Date().toISOString().slice(0, 10)) - Date.parse(p.streak.last)) / 864e5) : 99;

  return <div class="wrap page desk2">
    <Resume />
    <header class="pagehead">
      <div><p class="eyebrow">{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1>{hello}.</h1>
        <p class="muted">Target band <b class="mono" style="color:var(--ink)">{p.target_band.toFixed(1)}</b>{cd && cd.days >= 0 ? <> · exam in <b class="mono" style="color:var(--ink)">{cd.days}</b> {plural(cd.days, 'day')}</> : ''}. <a href="/settings">Change</a></p></div>
    </header>
    {!p.verified && <div class="note-box">Verify your email to get essays and speaking answers marked. The link is in your inbox. <button class="link" onClick={() => reloadUser().then(() => location.reload())}>I've verified it</button></div>}

    <section class="deskstrip" aria-label="Today">
      <div><p class="eyebrow">Exam countdown</p>
        {cd ? <><span class="big">{Math.max(0, cd.days)}</span><span class="unit">{plural(Math.max(0, cd.days), 'day')}</span><p class="sub"><span class={`badge ${cd.phase === 'Mock sprint' ? 'pen' : cd.phase === 'Drill' ? 'link' : ''}`}>{cd.phase}</span></p></>
          : <><span class="big" style="color:var(--rule-strong)">–</span><p class="sub"><a href="/settings">Add your exam date</a> to get a phased plan.</p></>}
      </div>
      <div><p class="eyebrow">{p.overall.label}</p><span class="big pen">{fmtBand(p.overall.band)}</span>
        <p class="sub">{p.overall.count ? `${p.overall.count} of 4 skills measured` : 'Finish one test to see it'}</p></div>
      <div><p class="eyebrow">Streak</p><span class="big">{p.streak.days}</span><span class="unit">{p.streak.days === 1 ? 'day' : 'days'}</span>
        <div class="week" aria-label="Last seven days">{days.map(d => <i key={d} class={d >= lastIdx && d < lastIdx + p.streak.days ? 'on' : ''} title={d === 0 ? 'Today' : `${d} days ago`} />)}</div>
        <p class="sub">{p.streak.today ? 'Done for today.' : 'Practise anything to keep it.'} {p.streak.freezeUsed ? 'Weekly freeze used.' : '1 freeze left this week.'}</p></div>
      <div><p class="eyebrow">Today's set</p>
        <ul class="todo">{set.map(x => <li key={x.href}><a href={x.href}><Icon name="arrow" size={14} /><span>{x.label}</span><span class="mono small muted" style="margin-left:auto">{x.mins}m</span></a></li>)}</ul></div>
    </section>

    <GameRow p={p} />

    <section class="chartsec" aria-labelledby="hist">
      <h2 class="h-sec" id="hist"><Icon name="chart" size={18} />Band history <span class="small muted">every marked test and essay, against your target</span></h2>
      <BandChart pts={p.history ?? []} target={p.target_band} />
    </section>

    <div class="cols-2">
      <section aria-labelledby="ledger">
        <h2 class="h-sec" id="ledger">Skills ledger <span class="small muted">rolling band from your last three attempts</span></h2>
        <div class="skills">{(['reading', 'listening', 'writing', 'speaking'] as const).map(k => {
          const s = p.skills[k], r = rung(s.band), d = s.band != null && s.prev != null ? s.band - s.prev : null;
          return <div class="skill" key={k}>
            <a class="sname" href={SKILL[k].href}><Icon name={SKILL[k].icon} />{SKILL[k].label}</a>
            <div><span class={`sband ${s.band == null ? 'none' : ''}`}>{fmtBand(s.band)}</span>
              {d != null && <span class={`trend ${d > 0 ? 'up' : d < 0 ? 'down' : 'flat'}`}>{d > 0 ? '▲' : d < 0 ? '▼' : '='} {Math.abs(d).toFixed(1)}</span>}</div>
            <div class="rung"><span class="small"><span class="muted">{s.band == null ? 'No attempts yet' : `Next rung ${r.next.toFixed(1)}`}</span><span class="mono muted">{s.n} done</span></span>
              <Meter value={s.band == null ? 0 : Math.min(1, s.band / p.target_band)} tone={s.band != null && s.band >= p.target_band ? 'ok' : ''} label={`${SKILL[k].label} toward target`} /></div>
            <a class="btn ghost sm" href={SKILL[k].href}>{SKILL[k].cta}</a>
          </div>;
        })}</div>
      </section>
      <section aria-labelledby="radar">
        <h2 class="h-sec" id="radar"><Icon name="radar" size={18} />Weak-spot radar</h2>
        {p.weak.length === 0 ? <p class="empty">Nothing flagged yet. Finish a Reading or Listening test and the question types that cost you marks appear here.</p> :
          <div class="radar">{p.weak.slice(0, 3).map(w => <div class="wspot" key={w.skill + w.tag}>
            <b>{tagName(w)}</b><a class="btn sm pen" href={drillHref(w)}>10-min drill</a>
            <span class="small muted">{w.misses} marks lost</span>
            <span class="pips" aria-label={`${w.clear_streak} of 3 clears`}>{[0, 1, 2].map(i => <i key={i} class={i < w.clear_streak ? 'on' : ''} />)}</span>
          </div>)}
            <p class="small muted">Score 90% or more in three drills in a row and a weak spot retires.</p></div>}
      </section>
    </div>

    <section class="block0" style="margin-top:40px" aria-labelledby="recent">
      <h2 class="h-sec" id="recent">Recent work</h2>
      {p.activity.length === 0 ? <p class="empty">Your marked tests and essays will be listed here. <a href="/reading/r1">Start with Reading Practice Test 1</a>.</p> :
        <div class="scroll-x"><table class="ledger"><thead><tr><th>Date</th><th>Skill</th><th>What</th><th>Score</th><th>Band</th><th /></tr></thead><tbody>
          {p.activity.map(a => <tr key={a.id}><td class="mono">{fmtDate(a.created_at)}</td><td>{SKILL[a.skill]?.label || 'Mock'}</td>
            <td>{contentName(a.skill, a.content_id, a.mode)}</td><td class="mono">{a.raw_score != null ? `${a.raw_score}/${a.max_score}` : '–'}</td>
            <td class="mono">{fmtBand(a.band)}</td>
            <td>{a.skill === 'writing' ? <a href={`/result/${a.id}`}>Open</a> : a.skill === 'reading' && !a.content_id.startsWith('drill') ? <a href={`/reading/${a.content_id}`}>Review</a>
              : a.skill === 'listening' && !a.content_id.startsWith('drill') ? <a href={`/listening/${a.content_id}`}>Review</a> : null}</td></tr>)}
        </tbody></table></div>}
    </section>
  </div>;
}
