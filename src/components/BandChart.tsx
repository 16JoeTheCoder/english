import { useEffect, useRef, useState } from 'preact/hooks';

export type Pt = { s: string; b: number; t: number };
const SK = [['reading', 'Reading'], ['listening', 'Listening'], ['writing', 'Writing'], ['speaking', 'Speaking']] as const;

/** Band history: one line per skill over time, dashed target line. Rendered at real pixel width so labels stay readable. */
export function BandChart({ pts, target }: { pts: Pt[]; target: number }) {
  const box = useRef<HTMLDivElement>(null), [w, setW] = useState(0);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width))); ro.observe(el); return () => ro.disconnect();
  }, []);
  const H = w < 560 ? 220 : 300, L = 34, R = 14, T = 14, B = 28;
  const t0 = pts.length ? Math.min(...pts.map(p => p.t)) : Date.now() - 864e5, t1 = Math.max(Date.now(), t0 + 864e5);
  const lo = Math.max(3, Math.floor(Math.min(target - 1, ...pts.map(p => p.b)))), hi = 9;
  const x = (t: number) => L + (w - L - R) * (t - t0) / (t1 - t0), y = (b: number) => T + (H - T - B) * (1 - (b - lo) / (hi - lo));
  const ticks = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  const days = Math.round((t1 - t0) / 864e5), dates = [t0, (t0 + t1) / 2, t1];
  return <div class="bandchart" ref={box}>
    <div class="legend">{SK.map(([k, n]) => <span key={k}><i class={`sw ${k}`} />{n}</span>)}<span><i class="sw target" />Target {target.toFixed(1)}</span></div>
    {w > 0 && <svg width={w} height={H} role="img" aria-label={`Band history over ${days} days for ${pts.length} marked attempts`}>
      {ticks.map(v => <g key={v}><line class="grid" x1={L} x2={w - R} y1={y(v)} y2={y(v)} /><text class="tick" x={L - 8} y={y(v) + 4} text-anchor="end">{v}</text></g>)}
      {dates.map((d, i) => <text key={i} class="tick" x={x(d)} y={H - 8} text-anchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'}>{new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</text>)}
      <rect class="zone" x={L} width={w - L - R} y={T} height={Math.max(0, y(target) - T)} />
      <line class="target" x1={L} x2={w - R} y1={y(target)} y2={y(target)} />
      {SK.map(([k]) => {
        const s = pts.filter(p => p.s === k); if (!s.length) return null;
        const d = s.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(p.b).toFixed(1)}`).join('');
        return <g key={k} class={`line ${k}`}>
          {s.length > 1 && <path d={d} pathLength={1} />}
          {s.map((p, i) => <circle key={i} cx={x(p.t)} cy={y(p.b)} r={i === s.length - 1 ? 5 : 3.5} style={{ animationDelay: `${.3 + i * .04}s` }}><title>{`${k} ${p.b.toFixed(1)} · ${new Date(p.t).toLocaleDateString()}`}</title></circle>)}
        </g>;
      })}
    </svg>}
    {!pts.length && <p class="empty overlay">Your marked tests and essays plot here, with your target as the dashed line.</p>}
  </div>;
}
