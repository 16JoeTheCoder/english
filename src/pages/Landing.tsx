import { useEffect, useRef } from 'preact/hooks';
import '../styles/landing.css';
import { Icon } from '../components/Icon';
import { useTitle } from '../components/ui';
import { installState, promptInstall } from '../lib/pwa';

const INCLUDED = [
  ['5 full Academic Reading tests', '200 questions across all 11 question types, split-screen like the computer test, with a highlighter and the evidence sentence for every answer.'],
  ['2 full Listening tests', 'Four parts each in Australian, British and American voices. Strict one-play exam mode, or practice mode with speed, loop and transcript.'],
  ['Writing marked sentence by sentence', 'Task 1 and Task 2 at three difficulty levels, timed, with notes pinned to your words, a band per criterion and a rewrite one band higher.'],
  ['Speaking studio', 'Part 1–3 playbooks, a timed cue-card simulator with pace feedback, a pronunciation lab and a hand-checked list of free voice examiners.'],
  ['Full mock exam', 'Listening, Reading and Writing back to back under real timings, with one report card at the end.'],
  ['XP, levels and weekly quests', 'Every finished test earns XP. Badges for streaks and clean sheets, and three quests a week aimed at your weak spots.'],
];
const TYPES = ['True / False / Not Given', 'Matching headings', 'Map labelling', 'Line graph report', 'Opinion essay', 'Sentence completion', 'Cue card, 2 minutes', 'Yes / No / Not Given', 'Diagram labels', 'Problem and solution', 'Matching features', 'Multiple choice, two answers', 'Summary completion', 'Process diagram'];
const STATS: [number, string, string][] = [[200, '', 'reading questions'], [11, '', 'question types'], [56, '', 'writing prompts'], [4, '', 'skills, one desk'], [0, '$', 'to use all of it']];

export function Landing() {
  useTitle('');
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => motion(root.current!), []);
  const M = ({ c, n, children }: { c: string; n: number; children: any }) =>
    <><mark style={{ '--u': `var(--c-${c})` } as any}>{children}</mark><span class="tag" style={{ '--u': `var(--c-${c})` } as any}>{n}{c}</span></>;
  const install = installState.value;

  return <div class="landing" ref={root}>
    {/* 1 · Hero */}
    <section class="hero lwrap">
      <div class="hero-copy">
        <p class="eyebrow pen" data-up><Icon name="flask" size={14} /> Academic exam practice · free</p>
        <h1 data-split>Four skills. One strict examiner. <span class="hl"><em>Every mark explained.</em></span></h1>
        <p class="lede" data-up>Reading, Listening, Writing and Speaking practice for the IELTS-style Academic test, marked the way an examiner marks: against the descriptors, pinned to your own words, never rounded up to make you feel better.</p>
        <div class="row" data-up>
          <a class="btn pen" href="/signin">Start practising, free<Icon name="arrow" size={16} /></a>
          <a class="btn ghost" href="#science">See how bands work</a>
        </div>
        <p class="small muted" data-up>No card, no trial, no paid tier.</p>
      </div>
      <div class="hero-art" aria-hidden="true">
        <svg class="orbit" viewBox="0 0 400 400"><circle cx="200" cy="200" r="190" /><circle cx="200" cy="200" r="140" /><circle class="dot" cx="200" cy="10" r="6" /><circle class="dot b" cx="340" cy="200" r="4" /></svg>
        <figure class="hero-sheet" data-float>
          <div class="sheet-head"><span class="mono small">TASK 2 · 38:12</span><span class="stamp" data-stamp>6.5</span></div>
          <p>Many people argue that <u style="--c:var(--c-GRA)">the goverment have to invest<sup>1</sup></u> more in public transport. In my view this is <u style="--c:var(--c-LR)">very very important<sup>2</sup></u>, because congestion costs cities billions each year.</p>
          <ul class="sheet-notes">
            <li style="--c:var(--c-GRA)"><b>1 · Grammar</b> Subject–verb agreement and spelling. <span class="fix">→ the government has to invest</span></li>
            <li style="--c:var(--c-LR)"><b>2 · Vocabulary</b> Repetition instead of precision. <span class="fix">→ essential</span></li>
          </ul>
          <figcaption class="crit-strip">{[['TR', 7], ['CC', 6], ['LR', 6], ['GRA', 6]].map(([k, b]) => <span key={k} style={{ '--c': `var(--c-${k})` } as any}><b>{b}</b>{k}</span>)}</figcaption>
        </figure>
        <span class="chip float xp" data-float="2"><Icon name="bolt" size={14} />+40 XP</span>
        <span class="chip float hot streak" data-float="3"><Icon name="flame" size={14} />12-day streak</span>
        <span class="chip float lvl" data-float="1"><Icon name="trophy" size={14} />Level 7 · Analyst</span>
      </div>
    </section>

    {/* 2 · Marquee of task types */}
    <div class="marquee" aria-hidden="true"><div class="mq-track">{[...TYPES, ...TYPES].map((t, i) => <span key={i}><Icon name="star" size={12} />{t}</span>)}</div></div>

    {/* 3 · Numbers */}
    <section class="lwrap stats" aria-label="What is inside">
      {STATS.map(([n, pre, l]) => <div key={l}><b class="mono"><span>{pre}</span><span data-count={n}>{n}</span></b><span>{l}</span></div>)}
    </section>

    {/* 4 · Four skills */}
    <section id="skills" class="lwrap skills4" aria-label="The four skills">
      <a href="/signin" class="sk" data-card>
        <p class="eyebrow"><Icon name="reading" size={14} /> 01 · Reading</p><h3>Split-screen passages</h3>
        <div class="mini mini-read" aria-hidden="true"><div><i /><i /><i class="hl" /><i /><i class="short" /></div><div><b>14</b><span /><b>15</b><span class="on" /><b>16</b><span /></div></div>
        <p class="small muted">Highlight, flag, then see the exact sentence that decides each answer.</p>
      </a>
      <a href="/signin" class="sk" data-card>
        <p class="eyebrow"><Icon name="listening" size={14} /> 02 · Listening</p><h3>Plays once. Like the real thing.</h3>
        <div class="mini mini-listen" aria-hidden="true">{Array.from({ length: 32 }, (_, i) => <i key={i} style={{ height: `${20 + ((i * 37) % 70)}%` }} />)}</div>
        <p class="small muted">Or slow it to 0.75×, loop a line and read the transcript.</p>
      </a>
      <a href="/signin" class="sk" data-card>
        <p class="eyebrow"><Icon name="writing" size={14} /> 03 · Writing</p><h3>A note on every sentence</h3>
        <div class="mini mini-write" aria-hidden="true"><p><u>Firstly, secondly,</u> it reduces traffic. Cities such as Seoul <u class="b">show this is true</u>.</p></div>
        <p class="small muted">Four criteria, numbered notes and a rewrite one band higher.</p>
      </a>
      <a href="/signin" class="sk" data-card>
        <p class="eyebrow"><Icon name="speaking" size={14} /> 04 · Speaking</p><h3>Two minutes, paced</h3>
        <div class="mini mini-speak" aria-hidden="true"><span class="mono">1:42</span><div><i /><b /></div></div>
        <p class="small muted">Cue-card timer, words per minute and free voice examiners.</p>
      </a>
    </section>

    {/* 5 · Pinned marking scene */}
    <section class="scene" aria-label="How marking works">
      <div class="lwrap scene-grid">
        <div class="scene-main">
          <p class="eyebrow pen"><Icon name="microscope" size={14} /> How marking works</p>
          <h2>Every mark lands on a phrase you wrote.</h2>
          <div class="sheet">
            <span class="score">6.0</span>
            In my opinion, <M c="GRA" n={1}>the goverment have to invest</M> more money in public transport, because
            <M c="LR" n={2}> it is very very important</M> for everybody. <M c="CC" n={3}>Firstly, secondly, it reduces traffic.</M> Cities
            such as Seoul <M c="TR" n={4}>show this is true</M>, as fewer people drive to work.
          </div>
        </div>
        <aside class="scene-side">
          <p class="eyebrow">Criteria, filling as the examiner reads</p>
          <ul class="crit-bars">{([['TR', 'Task response', 6], ['CC', 'Coherence & cohesion', 6], ['LR', 'Lexical resource', 6], ['GRA', 'Grammar', 5.5]] as [string, string, number][]).map(([k, n, b]) =>
            <li key={k} style={{ '--c': `var(--c-${k})`, '--b': b / 9 } as any}><span>{n}</span><b class="mono">{b.toFixed(1)}</b><i /></li>)}</ul>
          <p class="small muted">Tap any underline in your marked script to see the problem and a corrected version beside it.</p>
        </aside>
      </div>
    </section>

    {/* 6 · The science of a band */}
    <section id="science" class="lwrap science" aria-labelledby="sci">
      <div class="sci-head"><p class="eyebrow pen"><Icon name="atom" size={14} /> The science of a band</p>
        <h2 id="sci">No black box. Three experiments you can check.</h2></div>
      <div class="lab">
        <article class="exp" data-card>
          <p class="mono small muted">EXP 01 · RAW SCORE</p><h3>30 of 40 is a 7.0</h3>
          <svg viewBox="0 0 240 140" class="plot" role="img" aria-label="Raw score to band curve"><path class="axis" d="M20 120H230M20 120V10" />
            <path class="curve" data-draw d="M20 118 C60 112 90 96 120 74 S180 30 228 14" />
            <circle class="pt" cx="168" cy="38" r="5" /><text x="150" y="60" class="tk">30 → 7.0</text></svg>
          <p class="small muted">Reading and Listening use the standard raw-score table, so a correct answer is worth the same here as on the day.</p>
        </article>
        <article class="exp" data-card>
          <p class="mono small muted">EXP 02 · FOUR CRITERIA</p><h3>Averaged, then rounded</h3>
          <div class="formula mono" role="img" aria-label="Task response 7 plus Coherence 6 plus Vocabulary 6 plus Grammar 6, divided by 4, equals 6.25, rounded to 6.5">
            <span style="--c:var(--c-TR)">7</span>+<span style="--c:var(--c-CC)">6</span>+<span style="--c:var(--c-LR)">6</span>+<span style="--c:var(--c-GRA)">6</span>
            <i>÷ 4 = 6.25</i><b>6.5</b></div>
          <p class="small muted">The model only writes notes. The band is computed in code from the four criteria, the same way every time.</p>
        </article>
        <article class="exp" data-card>
          <p class="mono small muted">EXP 03 · WEAK SPOTS</p><h3>Three clears and it retires</h3>
          <svg viewBox="0 0 240 140" class="plot" role="img" aria-label="Error rate falling after each drill"><path class="axis" d="M20 120H230M20 120V10" />
            <path class="curve ok" data-draw d="M20 20 L70 70 L80 40 L130 88 L140 62 L190 108 L228 112" />
            {[[70, 70], [130, 88], [190, 108]].map(([x, y]) => <circle key={x} class="pt ok" cx={x} cy={y} r="4.5" />)}</svg>
          <p class="small muted">The question types that cost you marks become ten-minute drills, repeated until each one sticks.</p>
        </article>
      </div>
    </section>

    {/* 7 · Desk preview */}
    <section class="deskprev" aria-labelledby="dk">
      <div class="lwrap dk-grid">
        <div class="dk-copy"><p class="eyebrow pen"><Icon name="chart" size={14} /> Your desk</p>
          <h2 id="dk">Watch the line climb.</h2>
          <p class="muted">A band chart for every skill against your target, XP for every finished test, levels from Novice to Examiner, and three weekly quests built from your weak spots. The day's set is waiting when you open it.</p>
          <ul class="ticks">{['Band history per skill, with your target line', 'Streaks with one free freeze a week', 'Badges for clean sheets and comebacks'].map(t => <li key={t}><Icon name="check" size={16} />{t}</li>)}</ul></div>
        <div class="dk-mock" aria-hidden="true" data-card>
          <div class="dk-top"><span class="mono small">LEVEL 7 · ANALYST</span><span class="xpbar"><i data-xp /></span><span class="mono small">1,240 XP</span></div>
          <svg viewBox="0 0 420 180" class="dk-chart"><path class="grid" d="M0 45H420M0 90H420M0 135H420" /><path class="target" d="M0 40H420" />
            <path class="line r" data-draw d="M0 150 L60 138 L120 120 L180 112 L240 92 L300 80 L360 64 L420 52" />
            <path class="line w" data-draw d="M0 165 L60 160 L120 150 L180 140 L240 132 L300 118 L360 110 L420 96" /></svg>
          <p class="dk-legend"><span><i style="--c:var(--link)" />Reading</span><span><i style="--c:var(--c-TR)" />Writing</span><span><i class="t" />Target 7.0</span></p>
          <div class="dk-quests">{([['Clear Matching headings', 2, 3], ['Write two Task 2 essays', 1, 2], ['Five-day streak', 4, 5]] as [string, number, number][]).map(([q, a, b]) =>
            <div key={q}><Icon name="quest" size={16} /><span>{q}</span><span class="mono small">{a}/{b}</span><i style={{ '--p': a / b } as any} /></div>)}</div>
        </div>
      </div>
    </section>

    {/* 8 · How it works */}
    <section class="lwrap how" aria-labelledby="how">
      <div><p class="eyebrow pen">How it works</p><h2 id="how">Your desk tells you what to practise next.</h2>
        <p class="muted">Tell it your target band and exam date. Every test you finish updates your band in each skill, finds the question types that cost you marks, and builds the next day's set around them.</p></div>
      <ol class="steps">
        <li data-up><span class="mono">1</span><div><b>Set a target</b><span>Target band, exam date and your weakest skill. Twenty seconds.</span></div></li>
        <li data-up><span class="mono">2</span><div><b>Take a test or a drill</b><span>Timed, strict, and marked the moment you submit.</span></div></li>
        <li data-up><span class="mono">3</span><div><b>Read the marks</b><span>Evidence sentences, examiner notes and the traps you fell for.</span></div></li>
        <li data-up><span class="mono">4</span><div><b>Clear your weak spots</b><span>Ten-minute drills until each one retires. Earn XP and keep a streak.</span></div></li>
      </ol>
    </section>

    {/* 9 · Install */}
    <section class="lwrap installsec" aria-labelledby="inst">
      <div class="phone" aria-hidden="true" data-card><div class="ph-screen"><span class="ph-icon">B</span><b>Bandmate</b><span class="small muted">On your home screen</span>
        <div class="ph-bar">{['desk', 'reading', 'search', 'listening', 'writing'].map(n => <i key={n}><Icon name={n} size={16} /></i>)}</div></div></div>
      <div><p class="eyebrow pen"><Icon name="phone" size={14} /> Works like an app</p><h2 id="inst">Put it on your home screen.</h2>
        <p class="muted">Bandmate installs on phones and laptops. It opens full screen with navigation and search in a bar under your thumb, and the app shell loads even on a weak connection.</p>
        {install === 'ready' ? <button class="btn" onClick={promptInstall}><Icon name="download" size={16} />Install Bandmate</button>
          : <p class="small muted">On iPhone: Share, then Add to Home Screen. On Android or desktop Chrome: the install icon in the address bar.</p>}</div>
    </section>

    {/* 10 · Price */}
    <section class="lwrap pricing" aria-labelledby="price">
      <div class="price-l">
        <p class="eyebrow pen">Pricing</p>
        <h2 id="price">Free. All of it.</h2>
        <div class="price-tag"><span class="cur">$</span>0<span class="per">for every skill, every test, for good</span></div>
        <p class="muted">There is no premium plan hiding the good parts. The only limit is a fair-use cap on how many essays and speaking answers are marked for you each day, so the service stays free for everyone.</p>
        <a class="btn pen" href="/signin">Create your free account<Icon name="arrow" size={16} /></a>
      </div>
      <ul class="included">{INCLUDED.map(([t, d]) => <li key={t} data-up><Icon name="check" size={18} /><div><b>{t}</b><span>{d}</span></div></li>)}</ul>
    </section>

    <section class="lwrap faq" aria-labelledby="faq">
      <h2 id="faq">Questions</h2>
      <dl>
        <div><dt>Are the bands accurate?</dt><dd>Reading and Listening use the standard raw-score conversion. Writing is marked against the public band descriptors by a strict model whose every note must quote your essay. Treat all of it as a practice estimate, not an official score.</dd></div>
        <div><dt>Where does the content come from?</dt><dd>Every passage, recording script and question is written for Bandmate. Nothing is copied from past papers.</dd></div>
        <div><dt>Does my voice get uploaded?</dt><dd>No. Speaking recordings and live transcripts stay in your browser. For marking, you talk to a free AI examiner of your choice and log the band here.</dd></div>
        <div><dt>General Training?</dt><dd>Not yet. Bandmate covers the Academic module only.</dd></div>
      </dl>
    </section>

    <section class="finale" aria-label="Start">
      <div class="lwrap"><h2><span>Your next band is one test away.</span></h2><a class="btn" href="/signin">Start practising, free<Icon name="arrow" size={16} /></a></div>
    </section>

    <footer class="lwrap foot">
      <span class="brandline"><b>Bandmate</b> · practice for the Academic exam</span>
      <span class="small muted">Bandmate is an independent practice tool and is not affiliated with, or endorsed by, the owners of the IELTS test.</span>
    </footer>
  </div>;
}

/** All landing motion: Lenis + GSAP ScrollTrigger, loaded on demand, scoped and reverted on unmount. */
function motion(el: HTMLElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.classList.add('still'); return; }
  let undo = () => {};
  Promise.all([import('gsap'), import('gsap/ScrollTrigger'), import('lenis')]).then(([{ gsap }, { ScrollTrigger }, { default: Lenis }]) => {
    if (!el.isConnected) return;
    gsap.registerPlugin(ScrollTrigger);
    const lenis = new Lenis({ lerp: .11 });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick); gsap.ticker.lagSmoothing(0);
    const onAnchor = (e: Event) => { const a = (e.target as HTMLElement).closest('a[href^="#"]'); if (a) { e.preventDefault(); lenis.scrollTo(a.getAttribute('href')!, { offset: -20 }); } };
    el.addEventListener('click', onAnchor);
    const mm = gsap.matchMedia();
    const ctx = gsap.context(() => {
      // Hero: words rise, the highlighter sweeps, the band stamp lands.
      const words: HTMLElement[] = [];
      const walk = (n: Node) => Array.from(n.childNodes).forEach(c => {
        if (c.nodeType === 3) {
          const f = document.createDocumentFragment();
          (c.textContent || '').split(/(\s+)/).forEach(w => { if (!w.trim()) return void f.append(w); const s = document.createElement('span'); s.className = 'w'; s.textContent = w; words.push(s); f.append(s); });
          c.replaceWith(f);
        } else if (c.nodeType === 1) walk(c);
      });
      walk(el.querySelector('[data-split]')!);
      gsap.timeline({ defaults: { ease: 'power3.out' } })
        .from(words, { yPercent: 70, opacity: 0, duration: .7, stagger: .045 })
        .fromTo('.hero .hl', { '--hw': '0%' }, { '--hw': '100%', duration: .7, ease: 'power2.inOut' }, '-=.2')
        .from('.hero [data-up]', { y: 18, opacity: 0, duration: .6, stagger: .08 }, '-=.6')
        .from('.hero-sheet', { y: 40, rotate: 6, opacity: 0, duration: .9 }, .2)
        .from('[data-stamp]', { scale: 2.4, opacity: 0, rotate: -30, duration: .5, ease: 'back.out(2.2)' }, '-=.2')
        .from('.hero .float', { scale: .6, opacity: 0, duration: .5, stagger: .12, ease: 'back.out(2)' }, '-=.3');
      gsap.to('.orbit', { rotate: 360, duration: 60, repeat: -1, ease: 'none', transformOrigin: '50% 50%' });
      gsap.utils.toArray<HTMLElement>('.hero [data-float]').forEach((f, i) => gsap.to(f, { y: i % 2 ? 10 : -10, duration: 2.6 + i * .4, repeat: -1, yoyo: true, ease: 'sine.inOut' }));
      gsap.to('.hero-art', { yPercent: -10, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
      // Marquee speeds up with scroll velocity.
      const mq = gsap.to('.mq-track', { xPercent: -50, duration: 45, repeat: -1, ease: 'none' });
      ScrollTrigger.create({ trigger: '.marquee', start: 'top bottom', end: 'bottom top', onUpdate: s => { mq.timeScale(1 + Math.min(Math.abs(s.getVelocity()) / 250, 6)); gsap.to(mq, { timeScale: 1, duration: 1, overwrite: true }); } });
      // Count-ups, card reveals, line draws.
      gsap.utils.toArray<HTMLElement>('[data-count]').forEach(n => {
        const o = { v: 0 }, to = +n.dataset.count!;
        gsap.to(o, { v: to, duration: 1.4, ease: 'power2.out', scrollTrigger: { trigger: n, start: 'top 92%', once: true }, onUpdate: () => { n.textContent = String(Math.round(o.v)); } });
      });
      ScrollTrigger.batch('[data-card]', { start: 'top 90%', once: true, onEnter: b => gsap.from(b, { y: 48, opacity: 0, duration: .8, stagger: .1, ease: 'power3.out' }) });
      ScrollTrigger.batch('.how [data-up], .included [data-up]', { start: 'top 94%', once: true, onEnter: b => gsap.from(b, { x: -24, opacity: 0, duration: .6, stagger: .07, ease: 'power2.out' }) });
      gsap.utils.toArray<SVGPathElement>('[data-draw]').forEach(p => {
        const len = p.getTotalLength();
        gsap.fromTo(p, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut', scrollTrigger: { trigger: p.closest('svg'), start: 'top 85%', once: true } });
      });
      gsap.fromTo('[data-xp]', { scaleX: 0 }, { scaleX: .72, duration: 1.4, ease: 'power3.out', scrollTrigger: { trigger: '.dk-mock', start: 'top 82%', once: true } });
      gsap.from('.formula > *', { y: 20, opacity: 0, stagger: .12, duration: .5, ease: 'back.out(2)', scrollTrigger: { trigger: '.formula', start: 'top 88%', once: true } });
      gsap.fromTo('.finale h2 span', { backgroundSize: '0% 14%' }, { backgroundSize: '100% 14%', ease: 'none', scrollTrigger: { trigger: '.finale', start: 'top 85%', end: 'center 55%', scrub: true } });

      // Marking scene: pinned where the viewport holds it whole, scrubbed in place otherwise.
      const scene = el.querySelector<HTMLElement>('.scene')!;
      const build = (pin: boolean) => {
        const s = gsap.timeline({ scrollTrigger: pin ? { trigger: scene, start: 'top top', end: '+=150%', scrub: .6, pin: true } : { trigger: scene, start: 'top 70%', end: 'bottom 70%', scrub: .6 } });
        const tags = scene.querySelectorAll('.tag'), bars = scene.querySelectorAll('.crit-bars li');
        scene.querySelectorAll('mark').forEach((m, i) => {
          s.fromTo(m, { '--w': '0%' }, { '--w': '100%', duration: 1, ease: 'none' }, i * .8);
          s.fromTo(tags[i], { '--o': 0 }, { '--o': 1, duration: .3 }, i * .8 + .7);
          s.fromTo(bars[3 - i], { '--f': 0 }, { '--f': 1, duration: .8 }, i * .8 + .4);
        });
        s.fromTo(scene.querySelector('.score'), { '--o': 0, scale: 1.8 }, { '--o': 1, scale: 1, duration: .5, ease: 'back.out(2)' });
      };
      mm.add('(min-width: 861px) and (min-height: 640px)', () => build(true));
      mm.add('(max-width: 860px), (max-height: 639px)', () => build(false));
    }, el);
    requestAnimationFrame(() => ScrollTrigger.refresh());
    undo = () => { el.removeEventListener('click', onAnchor); mm.revert(); ctx.revert(); gsap.ticker.remove(tick); lenis.destroy(); };
  });
  return () => undo();
}
