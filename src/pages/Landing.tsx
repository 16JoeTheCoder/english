import { useEffect, useRef } from 'preact/hooks';
import '../styles/landing.css';
import { Icon } from '../components/Icon';
import { useTitle } from '../components/ui';

const INCLUDED = [
  ['3 full Academic Reading tests', '120 questions across all 11 question types, split-screen like the computer test, with a highlighter and the evidence sentence for every answer.'],
  ['2 full Listening tests', 'Four parts each in Australian, British and American voices. Strict one-play exam mode, or practice mode with speed, loop and transcript.'],
  ['Writing marked sentence by sentence', 'Task 1 and Task 2, timed, with examiner-style notes pinned to your words, a band for each criterion and a rewrite one band higher.'],
  ['Speaking studio', 'Part 1–3 playbooks, a timed cue-card simulator with recording and pace feedback, a pronunciation lab and a Band 8 answer coach.'],
  ['Full mock exam', 'Listening, Reading and Writing back to back under real timings, with one report card at the end.'],
  ['Weak-spot drills', 'Ten-minute drills on the question types that cost you most marks. Clear one three times and it retires.'],
];

export function Landing() {
  useTitle('');
  return <div class="landing">
    <section class="hero wrap">
      <div class="hero-copy">
        <p class="eyebrow pen">Academic exam practice · free</p>
        <h1>Four skills.<br />One strict examiner.<br /><em>Every mark explained.</em></h1>
        <p class="lede">Reading, Listening, Writing and Speaking practice for the IELTS-style Academic test, marked the way an examiner marks: against the descriptors, pinned to your own words, never rounded up to make you feel better.</p>
        <div class="row">
          <a class="btn pen" href="/signin">Start practising, free<Icon name="arrow" size={16} /></a>
          <a class="btn ghost" href="#skills">See what's inside</a>
        </div>
        <p class="small muted" style="margin-top:14px">No card, no trial, no paid tier. Everything below is free.</p>
      </div>
      <figure class="hero-sheet" aria-label="A marked Task 2 paragraph">
        <div class="sheet-head"><span class="mono small">TASK 2 · 38:12</span><span class="stamp">6.5</span></div>
        <p>Many people argue that <u style="--c:var(--c-GRA)">the goverment have to invest<sup>1</sup></u> more in public transport. In my view this is <u style="--c:var(--c-LR)">very very important<sup>2</sup></u>, because congestion costs cities billions each year.</p>
        <ul class="sheet-notes">
          <li style="--c:var(--c-GRA)"><b>1 · Grammar</b> Subject–verb agreement and spelling. <span class="fix">→ the government has to invest</span></li>
          <li style="--c:var(--c-LR)"><b>2 · Vocabulary</b> Repetition instead of precision. <span class="fix">→ essential</span></li>
        </ul>
        <figcaption class="crit-strip">
          {[['TR', 7], ['CC', 6], ['LR', 6], ['GRA', 6]].map(([k, b]) => <span key={k} style={{ '--c': `var(--c-${k})` } as any}><b>{b}</b>{k}</span>)}
        </figcaption>
      </figure>
    </section>

    <section id="skills" class="wrap skills4" aria-label="The four skills">
      <a href="/signin" class="sk">
        <p class="eyebrow">01 · Reading</p><h3>Split-screen passages</h3>
        <div class="mini mini-read" aria-hidden="true"><div><i /><i /><i class="hl" /><i /><i class="short" /></div><div><b>14</b><span /><b>15</b><span class="on" /><b>16</b><span /></div></div>
        <p class="small muted">Highlight, flag, then see the exact sentence that decides each answer.</p>
      </a>
      <a href="/signin" class="sk">
        <p class="eyebrow">02 · Listening</p><h3>Plays once. Like the real thing.</h3>
        <div class="mini mini-listen" aria-hidden="true">{Array.from({ length: 32 }, (_, i) => <i key={i} style={{ height: `${20 + ((i * 37) % 70)}%` }} />)}</div>
        <p class="small muted">Or slow it to 0.75×, loop a line and read the transcript.</p>
      </a>
      <a href="/signin" class="sk">
        <p class="eyebrow">03 · Writing</p><h3>Red pen, every sentence</h3>
        <div class="mini mini-write" aria-hidden="true"><p><u>Firstly, secondly,</u> it reduces traffic. Cities such as Seoul <u class="b">show this is true</u>.</p></div>
        <p class="small muted">Four criteria, numbered notes and a rewrite one band higher.</p>
      </a>
      <a href="/signin" class="sk">
        <p class="eyebrow">04 · Speaking</p><h3>Two minutes, paced</h3>
        <div class="mini mini-speak" aria-hidden="true"><span class="mono">1:42</span><div><i /><b /></div></div>
        <p class="small muted">Cue-card timer, recording, words per minute and a Band 8 coach.</p>
      </a>
    </section>

    <Scene />

    <section class="wrap how" aria-labelledby="how">
      <div><p class="eyebrow pen">How it works</p><h2 id="how">Your desk tells you what to practise next.</h2>
        <p class="muted">Tell it your target band and exam date. Every test you finish updates your band in each skill, finds the question types that cost you marks, and builds the next day's set around them.</p></div>
      <ol class="steps">
        <li><span class="mono">1</span><div><b>Set a target</b><span>Target band, exam date and your weakest skill. Twenty seconds.</span></div></li>
        <li><span class="mono">2</span><div><b>Take a test or a drill</b><span>Timed, strict, and marked the moment you submit.</span></div></li>
        <li><span class="mono">3</span><div><b>Read the marks</b><span>Evidence sentences, examiner notes and the traps you fell for.</span></div></li>
        <li><span class="mono">4</span><div><b>Clear your weak spots</b><span>Ten-minute drills until each one retires. Keep a daily streak.</span></div></li>
      </ol>
    </section>

    <section class="wrap pricing" aria-labelledby="price">
      <div class="price-l">
        <p class="eyebrow pen">Pricing</p>
        <h2 id="price">Free. All of it.</h2>
        <div class="price-tag"><span class="cur">$</span>0<span class="per">for every skill, every test, for good</span></div>
        <p class="muted">There is no premium plan hiding the good parts. The only limit is a fair-use cap on how many essays and speaking answers the examiner marks for you each day, so the service stays free for everyone.</p>
        <a class="btn pen" href="/signin">Create your free account<Icon name="arrow" size={16} /></a>
      </div>
      <ul class="included">{INCLUDED.map(([t, d]) => <li key={t}><Icon name="check" size={18} /><div><b>{t}</b><span>{d}</span></div></li>)}</ul>
    </section>

    <section class="wrap faq" aria-labelledby="faq">
      <h2 id="faq">Questions</h2>
      <dl>
        <div><dt>Are the bands accurate?</dt><dd>Reading and Listening use the standard raw-score conversion. Writing is marked against the public band descriptors by a strict model whose every note must quote your essay. Treat all of it as a practice estimate, not an official score.</dd></div>
        <div><dt>Where does the content come from?</dt><dd>Every passage, recording script and question is written for Bandmate. Nothing is copied from past papers.</dd></div>
        <div><dt>Does my voice get uploaded?</dt><dd>No. Speaking recordings and live transcripts stay in your browser. Only text you choose to send to the coach leaves your device.</dd></div>
        <div><dt>General Training?</dt><dd>Not yet. Bandmate covers the Academic module only.</dd></div>
      </dl>
    </section>

    <footer class="wrap foot">
      <span class="brandline"><b>Bandmate</b> · practice for the Academic exam</span>
      <span class="small muted">Bandmate is an independent practice tool and is not affiliated with, or endorsed by, the owners of the IELTS test.</span>
    </footer>
  </div>;
}

// Scroll scene: an essay is marked as you scroll (GSAP ScrollTrigger + Lenis, loaded on demand).
function Scene() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.querySelectorAll<HTMLElement>('mark,.tag,.score').forEach(e => { e.style.setProperty('--w', '100%'); e.style.setProperty('--o', '1'); });
      return;
    }
    let cleanup = () => {};
    Promise.all([import('gsap'), import('gsap/ScrollTrigger'), import('lenis')]).then(([{ gsap }, { ScrollTrigger }, { default: Lenis }]) => {
      if (!el.isConnected) return;
      gsap.registerPlugin(ScrollTrigger);
      const lenis = new Lenis();
      lenis.on('scroll', ScrollTrigger.update);
      const tick = (t: number) => lenis.raf(t * 1000);
      gsap.ticker.add(tick); gsap.ticker.lagSmoothing(0);
      const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top top', end: '+=140%', scrub: .6, pin: true } });
      el.querySelectorAll('mark').forEach((m, i) => {
        tl.to(m, { '--w': '100%', duration: 1, ease: 'none' }, i * .8);
        tl.to(el.querySelectorAll('.tag')[i], { '--o': 1, duration: .3 }, i * .8 + .7);
      });
      tl.to(el.querySelector('.score'), { '--o': 1, duration: .4 });
      tl.from(el.querySelector('.scene-side'), { opacity: 0, y: 16, duration: .5 }, '<');
      cleanup = () => { tl.scrollTrigger?.kill(); tl.kill(); gsap.ticker.remove(tick); lenis.destroy(); };
    });
    return () => cleanup();
  }, []);
  const M = ({ c, n, children }: { c: string; n: number; children: any }) =>
    <><mark style={{ '--u': `var(--c-${c})` } as any}>{children}</mark><span class="tag" style={{ '--u': `var(--c-${c})` } as any}>{n}{c}</span></>;
  return <section class="scene" ref={ref} aria-label="How marking works">
    <div class="wrap scene-grid">
      <div>
        <p class="eyebrow">How marking works</p>
        <h2 style="margin-bottom:24px">Every mark lands on a phrase you wrote.</h2>
        <div class="sheet">
          <span class="score">6.0</span>
          In my opinion, <M c="GRA" n={1}>the goverment have to invest</M> more money in public transport, because
          <M c="LR" n={2}> it is very very important</M> for everybody. <M c="CC" n={3}>Firstly, secondly, it reduces traffic.</M> Cities
          such as Seoul <M c="TR" n={4}>show this is true</M>, as fewer people drive to work.
        </div>
      </div>
      <aside class="scene-side">
        <p class="small muted">Underlines are colour-coded by criterion:</p>
        <ul>{[['TR', 'Task response'], ['CC', 'Coherence & cohesion'], ['LR', 'Lexical resource'], ['GRA', 'Grammar']].map(([k, n]) =>
          <li key={k} style={{ '--c': `var(--c-${k})` } as any}><i />{n}</li>)}</ul>
        <p class="small muted">Tap any underline in your marked script to see the problem and a corrected version beside it.</p>
      </aside>
    </div>
  </section>;
}
