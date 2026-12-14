import { siteKey, ready } from './auth';

let loaded: Promise<void> | null = null;
const load = () => (loaded ??= new Promise<void>(res => {
  const s = document.createElement('script');
  s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  s.onload = () => res(); document.head.appendChild(s);
}));

// Renders a widget into el; get() waits for a fresh single-use token.
export async function mountTurnstile(el: HTMLElement) {
  await Promise.all([ready, load()]);
  const ts = (window as any).turnstile;
  let tok = '', waiters: ((t: string) => void)[] = [];
  const id = ts.render(el, {
    sitekey: siteKey, theme: 'light', size: 'flexible',
    callback: (t: string) => { tok = t; waiters.splice(0).forEach(w => w(t)); },
    'expired-callback': () => (tok = ''),
  });
  return {
    get: () => new Promise<string>(res => { if (tok) { const t = tok; tok = ''; res(t); } else waiters.push(res); }),
    reset: () => { tok = ''; ts.reset(id); },
    fresh: () => new Promise<string>(res => { tok = ''; waiters.push(t => { tok = ''; res(t); }); ts.reset(id); }),
    remove: () => ts.remove(id),
  };
}
