import { initializeApp } from 'firebase/app';
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signInWithPopup, GoogleAuthProvider,
  setPersistence, browserLocalPersistence, browserSessionPersistence, signOut as fbSignOut, type User, type Auth,
} from 'firebase/auth';
import { signal } from '@preact/signals';
import { PREVIEW, previewUser } from './preview';

export const me = signal<User | null | undefined>(undefined); // undefined = still loading
export let siteKey = '';
let auth: Auth;

export const ready = fetch('/api/config').then(r => r.json()).then((c: any) => {
  siteKey = c.turnstile;
  auth = getAuth(initializeApp(c.firebase));
  if (PREVIEW) { me.value = previewUser; return; }
  onAuthStateChanged(auth, u => (me.value = u));
}).catch(() => { me.value = PREVIEW ? previewUser : null; }); // config unreachable: show the signed-out site, not a blank page

export async function token() {
  await ready;
  if (PREVIEW) return 'preview';
  return auth?.currentUser ? auth.currentUser.getIdToken() : null;
}

async function session(turnstile: string) {
  const r = await fetch('/api/auth/session', {
    method: 'POST', headers: { authorization: `Bearer ${await token()}`, 'content-type': 'application/json' },
    body: JSON.stringify({ turnstile }),
  });
  if (!r.ok) { await fbSignOut(auth); throw new Error(((await r.json().catch(() => ({}))) as any).error || 'Sign-in failed.'); }
}

const persist = (remember: boolean) => setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);

export async function signIn(email: string, password: string, remember: boolean, turnstile: string) {
  await ready; await persist(remember);
  await signInWithEmailAndPassword(auth, email, password);
  await session(turnstile);
}
export async function signInGoogle(remember: boolean, turnstile: string) {
  await ready; await persist(remember);
  await signInWithPopup(auth, new GoogleAuthProvider());
  await session(turnstile);
}
export async function signUp(email: string, password: string, remember: boolean, turnstile: string, turnstile2: () => Promise<string>) {
  const r = await fetch('/api/auth/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password, turnstile }) });
  if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as any).error || 'Sign-up failed.');
  await ready; await persist(remember);
  await signInWithEmailAndPassword(auth, email, password);
  await session(await turnstile2()); // Turnstile tokens are single-use
}
export const signOut = async () => { await ready; await fbSignOut(auth); };
export const reloadUser = async () => { await ready; await auth.currentUser?.reload(); me.value = auth.currentUser ? { ...auth.currentUser } as User : null; };
