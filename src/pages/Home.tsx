import { useEffect, useRef, useState } from 'preact/hooks';
import { me, reloadUser } from '../lib/auth';
import { api, fmtBand, fmtDate, type Attempt } from '../lib/api';
import { writingBand } from '../../shared/grade';

type Me = { verified: boolean; human: boolean; disabled: boolean; used: number; limit: number };

export function latest(list: Attempt[]) {
  const t1 = list.find(a => a.task === 'T1')?.band, t2 = list.find(a => a.task === 'T2')?.band;
  return { t1, t2, writing: writingBand(t1, t2) };
}

export function Home() {
  const [list, setList] = useState<Attempt[] | null>(null), [info, setInfo] = useState<Me | null>(null);
  const signedIn = !!me.value;
  useEffect(() => {
    if (!signedIn) return;
    api<Attempt[]>('/api/attempts').then(setList).catch(() => setList([]));
    api<Me>('/api/me').then(setInfo).catch(() => {});
  }, [signedIn]);
  const l = latest(list || []);

  return <>
    <div class="wrap">
      <section class="desk">
        <div>
          <h1>Write it. Get it marked<br />like it counts.</h1>
          <p class="lede">Timed Task 1 and Task 2 practice. A strict examiner reads every sentence and pins each mark to your own words.</p>
          {!signedIn && <a class="btn" href="/signin">Start writing, free</a>}
        </div>
        {signedIn && <div>
          <p class="mono small muted" style="margin:0">WRITING BAND</p>
          <div class="bandbig">{fmtBand(l.writing)}</div>
          <p class="muted small">Task 1 {fmtBand(l.t1)} · Task 2 {fmtBand(l.t2)}{info ? ` · ${info.used} of ${info.limit} gradings used today` : ''}</p>
        </div>}
      </section>
      {signedIn && info && !info.verified && <div class="note-box">
        Verify your email to get essays marked. The link is in your inbox. <button class="link" onClick={() => reloadUser().then(() => location.reload())}>I've verified it</button>
      </div>}
      {signedIn && <nav class="tasks" aria-label="Start a test">
        <a href="/write/2"><span class="k">Task 2 · 40 min · 250+ words</span><h2>Essay</h2><span class="muted">Argue a position on a social question.</span></a>
        <a href="/write/1"><span class="k">Task 1 · 20 min · 150+ words</span><h2>Report on data</h2><span class="muted">Describe a chart, graph or table.</span></a>
      </nav>}
      {signedIn && list && list.length > 0 && <section class="block">
        <h2>Recent marked scripts</h2>
        <table class="ledger"><thead><tr><th>Date</th><th>Task</th><th>Band</th><th /></tr></thead><tbody>
          {list.slice(0, 5).map(a => <tr key={a.id}><td class="mono">{fmtDate(a.created_at)}</td><td>{a.task === 'T1' ? 'Task 1' : 'Task 2'}</td>
            <td class="mono">{fmtBand(a.band)}</td><td><a href={`/result/${a.id}`}>Open</a></td></tr>)}
        </tbody></table>
      </section>}
    </div>
    <Scene />
  </>;
}

// Home-only scroll scene: an essay gets marked as you scroll (Lenis + GSAP, loaded on demand).
function Scene() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      ref.current!.querySelectorAll<HTMLElement>('mark,.tag,.score').forEach(e => { e.style.setProperty('--w', '100%'); e.style.setProperty('--o', '1'); });
      return;
    }
    let cleanup = () => {};
    Promise.all([import('gsap'), import('gsap/ScrollTrigger'), import('lenis')]).then(([{ gsap }, { ScrollTrigger }, { default: Lenis }]) => {
      gsap.registerPlugin(ScrollTrigger);
      const lenis = new Lenis();
      lenis.on('scroll', ScrollTrigger.update);
      const tick = (t: number) => lenis.raf(t * 1000);
      gsap.ticker.add(tick); gsap.ticker.lagSmoothing(0);
      const el = ref.current!;
      const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top top', end: '+=120%', scrub: .6, pin: true } });
      el.querySelectorAll('mark').forEach((m, i) => {
        tl.to(m, { '--w': '100%', duration: 1, ease: 'none' }, i * .8);
        tl.to(el.querySelectorAll('.tag')[i], { '--o': 1, duration: .3 }, i * .8 + .7);
      });
      tl.to(el.querySelector('.score'), { '--o': 1, duration: .4 });
      cleanup = () => { tl.scrollTrigger?.kill(); tl.kill(); gsap.ticker.remove(tick); lenis.destroy(); };
    });
    return () => cleanup();
  }, []);
  const M = ({ c, n, children }: { c: string; n: number; children: any }) =>
    <><mark style={{ '--u': `var(--c-${c})` } as any}>{children}</mark><span class="tag" style={{ '--u': `var(--c-${c})` } as any}>{n}{c}</span></>;
  return <section class="scene" ref={ref} aria-label="How marking works">
    <div class="wrap">
      <p class="mono small muted">HOW MARKING WORKS</p>
      <h2 style="margin-bottom:24px">Every mark lands on a phrase you wrote.</h2>
      <div class="sheet">
        <span class="score">6.0</span>
        In my opinion, <M c="GRA" n={1}>the goverment have to invest</M> more money in public transport, because
        <M c="LR" n={2}> it is very very important</M> for everybody. <M c="CC" n={3}>Firstly, secondly, it reduces traffic.</M> Cities
        such as Seoul <M c="TR" n={4}>show this is true</M>, as fewer people drive to work.
      </div>
      <p class="muted" style="margin-top:20px;max-width:56ch">Underlines are colour-coded by criterion: task response, coherence, vocabulary and grammar. Tap one to see the problem and a corrected version.</p>
    </div>
  </section>;
}
