import { useEffect, useRef, useState } from 'preact/hooks';
import { signIn, signInGoogle, signUp, me } from '../lib/auth';
import { mountTurnstile } from '../lib/turnstile';
import { nav } from '../lib/router';

const friendly = (e: any) => {
  const c = String(e?.code || '');
  if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found')) return 'That email and password do not match.';
  if (c.includes('popup-closed')) return 'The Google window closed before sign-in finished.';
  if (c.includes('too-many-requests')) return 'Too many tries. Wait a minute and try again.';
  return e?.message || 'Something went wrong.';
};

export function SignIn() {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState(''), [pw, setPw] = useState(''), [remember, setRemember] = useState(true);
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false), [sent, setSent] = useState(false);
  const box = useRef<HTMLDivElement>(null), ts = useRef<Awaited<ReturnType<typeof mountTurnstile>> | null>(null);

  useEffect(() => {
    let alive = true;
    mountTurnstile(box.current!).then(t => (alive ? (ts.current = t) : t.remove()));
    return () => { alive = false; ts.current?.remove(); };
  }, []);
  useEffect(() => { if (me.value && !busy) nav('/'); }, [me.value]);

  const run = async (fn: () => Promise<void>) => {
    setErr(''); setBusy(true);
    try { await fn(); } catch (e) { setErr(friendly(e)); ts.current?.reset(); } finally { setBusy(false); }
  };
  const submit = (e: Event) => {
    e.preventDefault();
    run(async () => {
      const t = await ts.current!.get();
      if (mode === 'in') { await signIn(email, pw, remember, t); nav('/'); }
      else { await signUp(email, pw, remember, t, () => ts.current!.fresh()); setSent(true); }
    });
  };

  return <div class="wrap" style="padding:48px 24px 80px;display:grid;grid-template-columns:minmax(0,440px);gap:24px">
    <div>
      <h1>{mode === 'in' ? 'Sign in' : 'Create an account'}</h1>
      <p class="muted">{mode === 'in' ? 'Your marked essays wait for you here.' : 'Free. Your essays and marks stay with your account.'}</p>
    </div>
    {sent ? <div class="note-box">
      <p><b>Check your inbox.</b> We sent a link to {email}. Open it, then come back and press the button below.</p>
      <button class="btn" onClick={() => nav('/')}>I've verified my email</button>
    </div> : <form class="card" onSubmit={submit} noValidate>
      <button type="button" class="btn ghost" style="width:100%" disabled={busy}
        onClick={() => run(async () => { await signInGoogle(remember, await ts.current!.get()); nav('/'); })}>
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M45 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8a10 10 0 0 1-4.4 6.6v5.5h7.1C42.7 36.8 45 31.1 45 24.5z"/><path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.4l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.5-3.8-12.2-9H4.5v5.7A22 22 0 0 0 24 46z"/><path fill="#FBBC05" d="M11.8 28.2a13 13 0 0 1 0-8.4v-5.7H4.5a22 22 0 0 0 0 19.8z"/><path fill="#EA4335" d="M24 10.8c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3A22 22 0 0 0 4.5 14.1l7.3 5.7c1.7-5.2 6.5-9 12.2-9z"/></svg>
        Continue with Google
      </button>
      <p class="muted small" style="text-align:center;margin:14px 0">or with email</p>
      <div class="field"><label for="em">Email</label><input id="em" type="email" autocomplete="email" value={email} onInput={e => setEmail(e.currentTarget.value)} required /></div>
      <div class="field"><label for="pw">Password</label><input id="pw" type="password" autocomplete={mode === 'in' ? 'current-password' : 'new-password'} minLength={8} value={pw} onInput={e => setPw(e.currentTarget.value)} required />
        {mode === 'up' && <span class="small muted">At least 8 characters.</span>}</div>
      <label class="check"><input type="checkbox" checked={remember} onChange={e => setRemember(e.currentTarget.checked)} />Remember me for 30 days</label>
      <div ref={box} style="min-height:65px;margin:8px 0 12px" />
      {err && <p class="err" role="alert">{err}</p>}
      <button class="btn" style="width:100%" disabled={busy}>{busy ? 'One moment…' : mode === 'in' ? 'Sign in' : 'Create account'}</button>
      <p class="small" style="margin:16px 0 0">{mode === 'in' ? 'New here? ' : 'Have an account? '}
        <button type="button" class="link" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setErr(''); }}>{mode === 'in' ? 'Create an account' : 'Sign in'}</button></p>
    </form>}
  </div>;
}
