import type { Task1 } from '../../shared/content';

const COLORS = ['#1F3A5F', '#B3261E', '#B7791F', '#2E6B4E', '#5B5E66', '#7A4E8C'];
const W = 640, H = 340, L = 56, R = 16, T = 16, B = 44;

function nice(max: number) {
  const step = Math.pow(10, Math.floor(Math.log10(max))) * (max / Math.pow(10, Math.floor(Math.log10(max))) > 5 ? 2 : 1);
  return { top: Math.ceil(max / step) * step, step };
}

function Axes({ top, step, unit }: { top: number; step: number; unit: string }) {
  const ticks = []; for (let v = 0; v <= top; v += step) ticks.push(v);
  const y = (v: number) => T + (H - T - B) * (1 - v / top);
  return <g>
    {ticks.map(v => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#DAD5C8" /><text x={L - 8} y={y(v) + 4} text-anchor="end">{v}</text></g>)}
    <text x={12} y={T + (H - T - B) / 2} transform={`rotate(-90 12 ${T + (H - T - B) / 2})`} text-anchor="middle">{unit}</text>
  </g>;
}

const Legend = ({ names }: { names: string[] }) =>
  <div class="legend">{names.map((n, i) => <span key={n}><i style={{ background: COLORS[i] }} />{n}</span>)}</div>;

export function Chart({ d }: { d: Task1 }) {
  if (d.type === 'table') return <div class="scroll-x"><table class="data">
    <caption class="small muted" style="caption-side:bottom;text-align:left;padding-top:6px">Figures in {d.unit}</caption>
    <thead><tr><th />{d.labels.map(l => <th key={l}>{l}</th>)}</tr></thead>
    <tbody>{d.series.map(s => <tr key={s.name}><th>{s.name}</th>{s.values.map((v, i) => <td key={i}>{v}</td>)}</tr>)}</tbody>
  </table></div>;

  if (d.type === 'pie') return <div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px">
      {d.series.map(s => {
        const total = s.values.reduce((a, b) => a + b, 0); let a0 = -Math.PI / 2;
        return <figure key={s.name} style="margin:0;text-align:center">
          <svg viewBox="-110 -110 220 220" class="chart" role="img" aria-label={`${s.name}: ${d.labels.map((l, i) => `${l} ${s.values[i]}%`).join(', ')}`}>
            {s.values.map((v, i) => {
              const a1 = a0 + (v / total) * Math.PI * 2, big = a1 - a0 > Math.PI ? 1 : 0;
              const p = `M0 0 L${100 * Math.cos(a0)} ${100 * Math.sin(a0)} A100 100 0 ${big} 1 ${100 * Math.cos(a1)} ${100 * Math.sin(a1)} Z`;
              const mid = (a0 + a1) / 2; a0 = a1;
              return <g key={i}><path d={p} fill={COLORS[i]} stroke="#FBFAF6" stroke-width="1.5" />
                {v >= 6 && <text x={64 * Math.cos(mid)} y={64 * Math.sin(mid) + 4} text-anchor="middle" style="fill:#fff;font-weight:600;font-size:13px">{v}%</text>}</g>;
            })}
          </svg>
          <figcaption style="font-weight:600">{s.name}</figcaption>
        </figure>;
      })}
    </div>
    <Legend names={d.labels} />
  </div>;

  const max = Math.max(...d.series.flatMap(s => s.values)); const { top, step } = nice(max);
  const y = (v: number) => T + (H - T - B) * (1 - v / top);
  const n = d.labels.length, cw = (W - L - R) / n;
  return <div>
    <svg viewBox={`0 0 ${W} ${H}`} class="chart" role="img" aria-label={d.title}>
      <Axes top={top} step={step} unit={d.unit} />
      {d.labels.map((l, i) => <text key={l} x={L + cw * (i + .5)} y={H - B + 20} text-anchor="middle">{l}</text>)}
      {d.type === 'line'
        ? d.series.map((s, si) => <g key={s.name}>
            <polyline fill="none" stroke={COLORS[si]} stroke-width="2.5" points={s.values.map((v, i) => `${L + cw * (i + .5)},${y(v)}`).join(' ')} />
            {s.values.map((v, i) => <circle key={i} cx={L + cw * (i + .5)} cy={y(v)} r="3.5" fill={COLORS[si]} />)}
          </g>)
        : d.series.map((s, si) => s.values.map((v, i) => {
            const bw = (cw * .72) / d.series.length, x = L + cw * i + cw * .14 + bw * si;
            return <rect key={`${si}-${i}`} x={x} y={y(v)} width={bw - 2} height={H - B - y(v)} fill={COLORS[si]} />;
          }))}
    </svg>
    <Legend names={d.series.map(s => s.name)} />
  </div>;
}
