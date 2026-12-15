import { signal } from '@preact/signals';

export type Theme = 'paper' | 'night';
const initial = (): Theme => (localStorage.getItem('theme') as Theme) || (matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'paper');
export const theme = signal<Theme>(initial());

export function applyTheme(t: Theme, persist = true) {
  theme.value = t;
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'night' ? '#121316' : '#F4F1EA');
  if (persist) localStorage.setItem('theme', t);
}
applyTheme(theme.value, false);

/** Flip theme; the caller may also save it to the profile. */
export const toggleTheme = () => applyTheme(theme.value === 'night' ? 'paper' : 'night');
