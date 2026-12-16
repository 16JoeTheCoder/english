import { signal } from '@preact/signals';

/** Install prompt + service worker. 'ready' = the browser offered install; 'installed' = running as an app. */
export const installState = signal<'none' | 'ready' | 'installed'>(
  typeof matchMedia !== 'undefined' && matchMedia('(display-mode: standalone)').matches ? 'installed' : 'none');
let deferred: any = null;

export function initPwa() {
  addEventListener('beforeinstallprompt', (e: Event) => { e.preventDefault(); deferred = e; installState.value = 'ready'; });
  addEventListener('appinstalled', () => { deferred = null; installState.value = 'installed'; });
  if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}

export async function promptInstall() {
  if (!deferred) return;
  deferred.prompt();
  const { outcome } = await deferred.userChoice;
  deferred = null;
  installState.value = outcome === 'accepted' ? 'installed' : 'none';
}
