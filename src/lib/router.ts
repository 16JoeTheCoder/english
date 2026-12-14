import { signal } from '@preact/signals';
export const path = signal(location.pathname + location.search);
export function nav(to: string) {
  if (to === path.value) return;
  const go = () => { history.pushState(null, '', to); path.value = to; window.scrollTo(0, 0); };
  (document as any).startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches ? (document as any).startViewTransition(go) : go();
}
addEventListener('popstate', () => (path.value = location.pathname + location.search));
// Intercept same-origin links so the app never reloads.
addEventListener('click', e => {
  const a = (e.target as Element).closest?.('a');
  if (!a || a.target || e.metaKey || e.ctrlKey || e.shiftKey || a.origin !== location.origin || a.pathname.startsWith('/api')) return;
  e.preventDefault(); nav(a.pathname + a.search);
});
export const query = () => new URLSearchParams(path.value.split('?')[1] || '');
