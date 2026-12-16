import { useEffect, useState } from 'preact/hooks';
import { path, nav } from './lib/router';
import { me, signOut } from './lib/auth';
import { profile, loadProfile, isAdmin, saveProfile } from './lib/profile';
import { theme, toggleTheme } from './lib/theme';
import { Icon, Tick } from './components/Icon';
import { CommandPalette, paletteOpen } from './components/CommandPalette';
import { Toast, lazy } from './components/ui';
import { installState, promptInstall } from './lib/pwa';
import { SignIn } from './pages/SignIn';

// Each module is its own chunk.
const Landing = lazy(() => import('./pages/Landing').then(m => m.Landing));
const Desk = lazy(() => import('./pages/Desk').then(m => m.Desk));
const Onboarding = lazy(() => import('./components/Onboarding').then(m => m.Onboarding));
const ReadingIndex = lazy(() => import('./pages/reading/index').then(m => m.ReadingIndex));
const ReadingTest = lazy(() => import('./pages/reading/Test').then(m => m.ReadingTest));
const ListeningIndex = lazy(() => import('./pages/listening/index').then(m => m.ListeningIndex));
const ListeningTest = lazy(() => import('./pages/listening/Test').then(m => m.ListeningTest));
const Speaking = lazy(() => import('./pages/speaking/index').then(m => m.Speaking));
const Write = lazy(() => import('./pages/Write').then(m => m.Write));
const WriteMock = lazy(() => import('./pages/WriteMock').then(m => m.WriteMock));
const Result = lazy(() => import('./pages/Result').then(m => m.Result));
const Mock = lazy(() => import('./pages/Mock').then(m => m.Mock));
const History = lazy(() => import('./pages/History').then(m => m.History));
const Settings = lazy(() => import('./pages/Settings').then(m => m.Settings));
const Admin = lazy(() => import('./pages/Admin').then(m => m.Admin));

type Route = { page: any; focus?: boolean; open?: boolean };
/** open = works signed out. focus = exam mode: no rail, no tab bar. */
function route(p: string): Route {
  let m: RegExpMatchArray | null;
  if (p === '/') return { page: me.value ? <Desk /> : <Landing />, open: true };
  if (p === '/signin') return { page: <SignIn />, open: true };
  if (p.startsWith('/admin')) return { page: <Admin />, open: true };
  if (p === '/reading') return { page: <ReadingIndex /> };
  if ((m = p.match(/^\/reading\/drill\/([\w-]+)$/))) return { page: <ReadingTest key={p} id="drill" drill={m[1]} />, focus: true };
  if ((m = p.match(/^\/reading\/([\w-]+)$/))) return { page: <ReadingTest key={p} id={m[1]} />, focus: true };
  if (p === '/listening') return { page: <ListeningIndex /> };
  if ((m = p.match(/^\/listening\/drill\/([\w-]+)$/))) return { page: <ListeningTest key={p} id="drill" drill={m[1]} />, focus: true };
  if ((m = p.match(/^\/listening\/([\w-]+)$/))) return { page: <ListeningTest key={p} id={m[1]} />, focus: true };
  if (p === '/write/mock') return { page: <WriteMock key={path.value} />, focus: true };
  if (p.startsWith('/write/')) return { page: <Write key={path.value} task={p.endsWith('/1') ? 'T1' : 'T2'} />, focus: true };
  if (p.startsWith('/result/')) return { page: <Result id={p.slice(8)} /> };
  if (p.startsWith('/speaking')) return { page: <Speaking /> };
  if (p === '/mock/run') return { page: <Mock run />, focus: true };
  if (p.startsWith('/mock')) return { page: <Mock run={false} /> };
  if (p === '/history' || p === '/vocab') return { page: <History /> };
  if (p === '/settings') return { page: <Settings /> };
  return { page: <NotFound />, open: true };
}

const NotFound = () => <div class="wrap page"><p class="eyebrow pen">404</p><h1>No page here.</h1><p class="muted">The link may be old. <a href="/">Back to your desk</a>.</p></div>;

const NAV: [string, string, string][] = [
  ['/', 'Desk', 'desk'], ['/reading', 'Reading', 'reading'], ['/listening', 'Listening', 'listening'],
  ['/write/2', 'Writing', 'writing'], ['/speaking', 'Speaking', 'speaking'], ['/mock', 'Full mock', 'mock'],
];

export function App() {
  const p = path.value.split('?')[0];
  const [more, setMore] = useState(false);
  useEffect(() => { if (!more) return; const k = (e: KeyboardEvent) => e.key === 'Escape' && setMore(false); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [more]);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('rail') === 'min');
  useEffect(() => { if (me.value) loadProfile(); else if (me.value === null) profile.value = null; }, [me.value]);
  // Refresh streak and bands when coming back to the desk.
  useEffect(() => { if (me.value && p === '/') loadProfile(); }, [p]);

  const r = me.value === undefined && p !== '/signin' && !p.startsWith('/admin')
    ? { page: <div class="wrap page" aria-busy="true" /> } as Route
    : (() => { const x = route(p); return !x.open && !me.value ? { page: <SignIn />, open: true } : x; })();
  const signedIn = !!me.value;
  const shell = signedIn && !r.focus && p !== '/signin';
  const cur = (to: string) => {
    const base = to === '/write/2' ? '/write' : to;
    return (to === '/' ? p === '/' : p.startsWith(base) || (to === '/write/2' && p.startsWith('/result'))) ? { 'aria-current': 'page' as const } : {};
  };
  const flip = () => { toggleTheme(); if (signedIn) saveProfile({ theme: theme.value }).catch(() => {}); };
  const pr = profile.value;
  const needsOnboarding = signedIn && pr && !pr.blocked && !pr.onboarded && !r.focus && p === '/';

  return <>
    <a class="skip" href="#main">Skip to content</a>
    <header class="topbar">
      <a class="brand" href="/"><Tick />Bandmate</a>
      {shell && <button class="iconbtn" onClick={() => { const v = !collapsed; setCollapsed(v); localStorage.setItem('rail', v ? 'min' : ''); }}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-pressed={collapsed} style="margin-left:6px" data-desktop><Icon name="collapse" /></button>}
      <span class="spacer" />
      {signedIn && <button class="kbar" onClick={() => (paletteOpen.value = true)} aria-label="Open command palette"><Icon name="search" size={16} />
        <span class="ktext">Jump to a test, drill or skill</span><span class="kbd">{navigator.platform?.startsWith('Mac') ? '⌘K' : 'Ctrl K'}</span></button>}
      {signedIn && pr && !pr.blocked && <a class={`chip ${pr.streak.today ? 'hot' : ''}`} href="/" title={pr.streak.today ? 'Practised today' : 'Practise today to keep your streak'}
        aria-label={`${pr.streak.days} day streak`}><Icon name="flame" />{pr.streak.days}</a>}
      <button class="iconbtn" onClick={flip} aria-label={theme.value === 'night' ? 'Switch to Paper theme' : 'Switch to Night Desk theme'}><Icon name={theme.value === 'night' ? 'sun' : 'moon'} /></button>
      {!signedIn && p !== '/signin' && <a class="btn sm" href="/signin">Sign in</a>}
      {signedIn && r.focus && <a class="btn ghost sm" href={p.startsWith('/reading') ? '/reading' : p.startsWith('/listening') ? '/listening' : p.startsWith('/mock') ? '/mock' : '/'}>Exit</a>}
    </header>
    <div class={`shell ${collapsed ? 'collapsed' : ''} ${shell ? '' : 'focus'}`}>
      {shell && <nav class="rail" aria-label="Workspace">
        <span class="sec">Practice</span>
        {NAV.map(([to, label, icon]) => <a key={to} href={to} {...cur(to)} title={collapsed ? label : undefined}>
          <Icon name={icon} /><span class="label">{label}</span>
          {pr && !pr.blocked && to !== '/' && to !== '/mock' && <span class="meta">{bandOf(pr, to)}</span>}</a>)}
        <span class="sec">You</span>
        <a href="/history" {...cur('/history')} title={collapsed ? 'History & vocabulary' : undefined}><Icon name="history" /><span class="label">History & vocab</span></a>
        <a href="/settings" {...cur('/settings')} title={collapsed ? 'Settings' : undefined}><Icon name="settings" /><span class="label">Settings</span></a>
        {isAdmin.value && <a href="/admin" {...cur('/admin')} title={collapsed ? 'Admin' : undefined}><Icon name="admin" /><span class="label">Admin</span></a>}
        <div class="foot">
          {pr && !pr.blocked && <span class="sec" style="padding-top:0">{pr.used} of {pr.limit} markings today</span>}
          {installState.value === 'ready' && <button class="item" onClick={promptInstall} title={collapsed ? 'Install app' : undefined}><Icon name="download" /><span class="label">Install app</span></button>}
          <button class="item" onClick={() => { signOut(); nav('/'); }} title={collapsed ? 'Sign out' : undefined}><Icon name="logout" /><span class="label">Sign out</span></button>
        </div>
      </nav>}
      <main id="main" class="content" tabIndex={-1}>{r.page}</main>
    </div>
    {shell && <nav class="tabbar" aria-label="App">
      {NAV.slice(0, 2).map(([to, label, icon]) => <a key={to} href={to} {...cur(to)}><Icon name={icon} />{label}</a>)}
      <button class="tab-search" onClick={() => (paletteOpen.value = true)} aria-label="Search tests, drills and skills"><span><Icon name="search" /></span>Search</button>
      <a href="/write/2" {...cur('/write/2')}><Icon name="writing" />Writing</a>
      <button onClick={() => setMore(true)} aria-expanded={more} aria-haspopup="dialog"><Icon name="menu" />More</button>
    </nav>}
    {shell && more && <div class="scrim sheet-scrim" onClick={e => e.target === e.currentTarget && setMore(false)}>
      <div class="sheet" role="dialog" aria-modal="true" aria-label="More" onClick={e => (e.target as HTMLElement).closest('a,button') && setMore(false)}>
        <i class="grab" aria-hidden="true" />
        {NAV.slice(2).filter(n => n[0] !== '/write/2').concat([['/history', 'History & vocab', 'history'], ['/settings', 'Settings', 'settings']] as typeof NAV)
          .concat(isAdmin.value ? [['/admin', 'Admin', 'admin']] as typeof NAV : [])
          .map(([to, label, icon]) => <a key={to} href={to} {...cur(to)}><Icon name={icon} />{label}</a>)}
        {installState.value === 'ready' && <button onClick={promptInstall}><Icon name="download" />Install app</button>}
        <button onClick={() => { signOut(); nav('/'); }}><Icon name="logout" />Sign out</button>
      </div>
    </div>}
    {needsOnboarding && <Onboarding />}
    <CommandPalette />
    <Toast />
  </>;
}

function bandOf(pr: NonNullable<typeof profile.value>, to: string) {
  const k = to.startsWith('/reading') ? 'reading' : to.startsWith('/listening') ? 'listening' : to.startsWith('/write') ? 'writing' : 'speaking';
  const b = pr.skills?.[k as 'reading']?.band;
  return b == null ? '' : b.toFixed(1);
}
