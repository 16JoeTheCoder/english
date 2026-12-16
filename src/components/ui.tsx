import { signal } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { fmtBand } from '../lib/api';

/** Re-render every `ms` (timers). */
export function useNow(ms = 1000) {
  const [t, setT] = useState(Date.now());
  useEffect(() => { const i = setInterval(() => setT(Date.now()), ms); return () => clearInterval(i); }, [ms]);
  return t;
}

/** Seconds left on a countdown that survives reloads (keyed in sessionStorage). */
export function useCountdown(key: string, seconds: number, running = true) {
  const [start] = useState(() => { const s = Number(sessionStorage.getItem(key)) || Date.now(); sessionStorage.setItem(key, String(s)); return s; });
  const now = useNow(running ? 500 : 60_000);
  return { left: seconds - Math.floor((now - start) / 1000), reset: () => sessionStorage.removeItem(key) };
}

// ---- Toast ----
const toastMsg = signal('');
let toastTimer: any;
export function toast(m: string) { toastMsg.value = m; clearTimeout(toastTimer); toastTimer = setTimeout(() => (toastMsg.value = ''), 2600); }
export const Toast = () => toastMsg.value ? <div class="toast" role="status">{toastMsg.value}</div> : null;

// ---- Modal: focus-trapped, Esc closes, scrim click closes ----
export function Modal({ onClose, label, children, class: cls = '', center }: { onClose: () => void; label: string; children: ComponentChildren; class?: string; center?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const el = box.current!;
    (el.querySelector<HTMLElement>('[autofocus],input,button,select,textarea,a[href]') || el).focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); }
      if (e.key === 'Tab') {
        const f = [...el.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input,select,textarea,[tabindex="0"]')];
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    };
    addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    return () => { removeEventListener('keydown', key); document.body.style.overflow = ''; prev?.focus?.(); };
  }, []);
  return <div class={`scrim ${center ? 'center' : ''}`} onMouseDown={e => e.target === e.currentTarget && onClose()}>
    <div ref={box} class={`modal ${cls}`} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>{children}</div>
  </div>;
}

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return <div class="seg" role="group" aria-label={label}>
    {options.map(([v, l]) => <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>)}
  </div>;
}

export const Meter = ({ value, tone = '', label }: { value: number; tone?: '' | 'pen' | 'ok'; label?: string }) =>
  <div class={`meter ${tone}`} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)} aria-label={label}>
    <i style={{ transform: `scaleX(${Math.max(0, Math.min(1, value))})` }} /></div>;

export const Band = ({ b, size = 'lg' }: { b: number | null | undefined; size?: 'lg' | 'md' }) =>
  <span class="stamp" style={size === 'md' ? { fontSize: '1.8rem' } : undefined}>{fmtBand(b)}</span>;

/** Lazy page loader: keeps each module in its own chunk. */
export function lazy(load: () => Promise<(p: any) => any>) {
  let C: ((p: any) => any) | null = null, p: Promise<any> | null = null;
  return function Lazy(props: Record<string, any>) {
    const [, force] = useState(0);
    if (!C) { (p ??= load().then(c => (C = c))).then(() => force(x => x + 1)); return <div class="wrap page" aria-busy="true" />; }
    return <C {...props} />;
  };
}

export function useTitle(t: string) { useEffect(() => { document.title = t ? `${t} · Bandmate` : 'Bandmate'; }, [t]); }
