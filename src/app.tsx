import { path } from './lib/router';
import { me, signOut } from './lib/auth';
import { Home } from './pages/Home';
import { Write } from './pages/Write';
import { Result } from './pages/Result';
import { History } from './pages/History';
import { SignIn } from './pages/SignIn';
import { Admin } from './pages/Admin';

const Tick = () => <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 17l7 7L27 8" fill="none" stroke="#B3261E" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" /></svg>;

export function App() {
  const p = path.value.split('?')[0];
  const isAdmin = p.startsWith('/admin');
  let page;
  if (isAdmin) page = <Admin />;
  else if (p === '/signin') page = <SignIn />;
  else if (me.value === undefined) page = <div class="wrap" style="padding:64px 24px" aria-busy="true" />;
  else if (!me.value) page = p === '/' ? <Home /> : <SignIn />;
  else if (p.startsWith('/write/')) page = <Write key={path.value} task={p.endsWith('/1') ? 'T1' : 'T2'} />;
  else if (p.startsWith('/result/')) page = <Result id={p.slice(8)} />;
  else if (p === '/history') page = <History />;
  else page = <Home />;
  const cur = (x: string) => (p.startsWith(x) ? { 'aria-current': 'page' as const } : {});
  return <>
    <header class="top"><div class="wrap">
      <a class="brand" href="/"><Tick />Bandmate</a>
      <nav aria-label="Main">
        {isAdmin ? <a href="/admin" aria-current="page">Admin</a> : me.value ? <>
          <a href="/write/2" {...cur('/write')}>Write</a>
          <a href="/history" {...cur('/history')}>History</a>
          <button class="link" onClick={signOut}>Sign out</button>
        </> : <a class="btn ghost" href="/signin">Sign in</a>}
      </nav>
    </div></header>
    <main>{page}</main>
  </>;
}
