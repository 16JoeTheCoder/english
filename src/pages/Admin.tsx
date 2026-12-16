import { useEffect, useState } from 'preact/hooks';
import '../styles/modules.css';
import '../styles/admin.css';
import { adminApi, fmtDate, fmtBand, ApiError } from '../lib/api';
import { me } from '../lib/auth';
import { Icon } from '../components/Icon';
import { useTitle, toast } from '../components/ui';
import { QTYPE_NAMES } from '../../shared/exam';
import { Bench } from './AdminBench';

type Route = { id: string; on: boolean };
type Limits = { free: number; pro: number; global: number; tts: number };
type State = {
  me: { email: string; via: 'cf-access' | 'firebase-admin' };
  health: { accessConfigured: boolean; masterKey: boolean; nvidia: string | null; r2: boolean; ai: boolean; adminEmails: number; rows: Record<string, number> };
  key: { last4: string; at: number } | null; ocKey: { last4: string; at: number } | null; ocBase: string; difficulty: string; routes: Route[]; defaults: Route[]; stats: Record<string, { calls: number; errors: number; p50: number | null }>;
  limits: Limits; users: any[]; log: any[]; reports: any[]; usedToday: number; workersAi: string;
};
type Deny = { code: string; hint: string; status: number; message: string };

export function Admin() {
  useTitle('Admin');
  const [s, setS] = useState<State | null>(null), [deny, setDeny] = useState<Deny | null>(null), [err, setErr] = useState('');
  const [key, setKey] = useState(''), [models, setModels] = useState<Record<string, string[]>>({}), [pick, setPick] = useState('');
  const [prov, setProv] = useState<'nvidia' | 'opencode'>('nvidia'), [base, setBase] = useState('');
  const [routes, setRoutes] = useState<Route[]>([]), [lim, setLim] = useState<Limits>({ free: 5, pro: 25, global: 150, tts: 400 });
  const [q, setQ] = useState(''), [uf, setUf] = useState('all'), [open, setOpen] = useState<string | null>(null), [act, setAct] = useState<any>(null);
  const [tab, setTab] = useState<'ops' | 'bench' | 'users' | 'reports'>('ops');
  const load = () => adminApi<State>('state').then(x => { setS(x); setDeny(null); setRoutes(x.routes); setLim(x.limits); })
    .catch((e: ApiError) => { if (e.status === 403) setDeny({ code: e.data?.code || 'UNKNOWN', hint: e.data?.hint || '', status: 403, message: e.message }); else setErr(e.message); });
  useEffect(() => { if (me.value !== undefined) load(); }, [me.value]);
  const run = (p: Promise<any>, ok: string) => { setErr(''); return p.then(r => { toast(ok); load(); return r; }).catch(e => setErr(e.message)); };

  if (deny) return <div class="wrap page" style="max-width:720px">
    <p class="eyebrow pen">403 · {deny.code}</p><h1>Admins only.</h1>
    <div class="diag"><p><b>Why:</b> {deny.hint}</p>
      <p class="small muted">Signed in to Bandmate as: {me.value ? <b>{me.value.email}</b> : 'nobody'}. Admin access works through Cloudflare Access, or through a verified Bandmate account whose email is on the admin list.</p>
      <div class="row">{!me.value && <a class="btn" href="/signin">Sign in with an admin account</a>}<button class="btn ghost" onClick={load}><Icon name="refresh" size={16} />Retry</button></div></div>
  </div>;
  if (!s) return <div class="wrap page">{err ? <p class="err">{err}</p> : <p class="muted" aria-busy="true">Loading the console…</p>}</div>;

  const move = (i: number, d: number) => { const r = [...routes]; const j = i + d; if (j < 0 || j >= r.length) return; [r[i], r[j]] = [r[j], r[i]]; setRoutes(r); };
  const dirty = JSON.stringify(routes) !== JSON.stringify(s.routes);
  const users = s.users.filter(u => (!q || u.email.toLowerCase().includes(q.toLowerCase())) &&
    (uf === 'all' || (uf === 'paused' ? u.disabled : uf === 'pro' ? u.plan === 'pro' : uf === 'active' ? !u.disabled && u.human : uf === 'nobot' ? !u.human : true)));
  const openReports = s.reports.filter(r => r.status === 'open').length;
  const H = s.health;
  const Dot = ({ ok, label, detail }: { ok: boolean; label: string; detail?: string }) =>
    <div class={`hc ${ok ? 'ok' : 'bad'}`}><i aria-hidden="true" /><div><b>{label}</b><span>{detail ?? (ok ? 'OK' : 'Missing')}</span></div></div>;

  return <div class="wrap page admin2">
    <header class="pagehead"><div><p class="eyebrow">Operations</p><h1>Admin console</h1>
      <p class="muted">{s.me.email} via {s.me.via === 'cf-access' ? 'Cloudflare Access' : 'verified account (Firebase)'} · {s.users.length} users · {s.usedToday} markings today</p></div>
      <button class="btn ghost sm" onClick={load}><Icon name="refresh" size={14} />Refresh</button></header>
    {err && <p class="err" role="alert">{err}</p>}
    <section class="health" aria-label="System health">
      <Dot ok label="Auth method" detail={s.me.via === 'cf-access' ? 'CF Access' : 'Firebase fallback'} />
      <Dot ok={H.accessConfigured} label="ACCESS_AUD" detail={H.accessConfigured ? 'Configured' : 'Placeholder'} />
      <Dot ok={H.masterKey} label="MASTER_KEY" detail={H.masterKey ? 'Set' : 'Missing or short'} />
      <Dot ok={!!H.nvidia} label="NVIDIA key" detail={H.nvidia ? `…${H.nvidia}` : 'Not saved'} />
      <Dot ok={H.r2} label="R2 audio" detail={H.r2 ? 'Bound' : 'Not bound'} />
      <Dot ok={H.ai} label="Workers AI" detail={H.ai ? 'Bound' : 'Not bound'} />
      <div class="hc rows"><div><b>D1 rows</b><span class="mono">{Object.entries(H.rows).map(([k, v]) => `${k.replace('_', ' ')} ${v}`).join(' · ')}</span></div></div>
    </section>
    <div class="tabsline" role="tablist">
      <button role="tab" aria-selected={tab === 'ops'} onClick={() => setTab('ops')}>Graders & limits</button>
      <button role="tab" aria-selected={tab === 'bench'} onClick={() => setTab('bench')}>Band benchmark</button>
      <button role="tab" aria-selected={tab === 'users'} onClick={() => setTab('users')}>Users ({s.users.length})</button>
      <button role="tab" aria-selected={tab === 'reports'} onClick={() => setTab('reports')}>Question reports {openReports > 0 && <span class="badge pen">{openReports}</span>}</button>
    </div>

    {tab === 'ops' && <div class="admingrid">
      <section class="card">
        <h2>Model providers</h2>
        <div class="seg" role="tablist" aria-label="Provider">{(['nvidia', 'opencode'] as const).map(p => <button key={p} role="tab" aria-selected={prov === p} onClick={() => { setProv(p); setKey(''); }}>{p === 'nvidia' ? 'NVIDIA Build' : 'OpenCode Go'}</button>)}</div>
        {(() => { const k = prov === 'nvidia' ? s.key : s.ocKey; return <>
          <p class="muted small">{k ? `Saved, ending …${k.last4} (${fmtDate(k.at)}). Encrypted with MASTER_KEY; never shown again.` : prov === 'nvidia' ? 'No key saved. NVIDIA routes are skipped.' : 'No key saved. Use the API key from your OpenCode Go plan (opencode.ai). OpenCode routes are skipped until then.'}</p>
          <div class="row">
            <div class="field" style="flex:1;min-width:220px;margin:0"><label for="k">{k ? 'Replace key' : 'Paste key'}</label>
              <input id="k" type="password" autocomplete="off" placeholder={prov === 'nvidia' ? 'nvapi-…' : 'OpenCode API key'} value={key} onInput={e => setKey(e.currentTarget.value)} /></div>
            <button class="btn" disabled={!key} onClick={() => run(adminApi('key', { key, provider: prov }), 'Key saved.').then(() => setKey(''))}>Save</button>
            <button class="btn ghost" disabled={!k} onClick={() => { const id = routes.find(r => r.on && r.id !== s.workersAi && r.id.startsWith('opencode/') === (prov === 'opencode'))?.id; if (!id) { setErr(`Add a ${prov === 'nvidia' ? 'NVIDIA' : 'OpenCode'} model to the grader chain first.`); return; }
              run(adminApi('key/test', { model: id }).then(r => { if (!r.ok) throw new Error(`Test failed (${r.status}) on ${r.model}. ${r.detail}`); return r; }), 'Key works.'); }}>Test key</button>
          </div>
          {prov === 'opencode' && <div class="row" style="margin-top:10px">
            <div class="field" style="flex:1;min-width:220px;margin:0"><label for="ob">Chat base URL</label>
              <input id="ob" type="url" value={base || s.ocBase} onInput={e => setBase(e.currentTarget.value)} /></div>
            <button class="btn ghost" disabled={!base || base === s.ocBase} onClick={() => run(adminApi('opencode', { base }), 'Base URL saved.')}>Save URL</button></div>}
        </>; })()}
        <div class="row" style="margin-top:10px"><button class="btn ghost sm" onClick={() => run(adminApi('speaking/test', {}).then(r => { if (!r.ok) throw new Error('Every route failed.'); toast(`Chain OK via ${String(r.route).split('/').pop()} in ${r.ms} ms`); return r; }), 'The chain responded.')}>Test the whole chain</button></div>
      </section>
      <section class="card">
        <h2>Writing difficulty</h2>
        <p class="muted small">Sets which Task 1 and Task 2 prompts writers get, and how the examiner pitches its advice. Bands always follow the same descriptors. Auto gives easier prompts under band 6 and harder ones from 7.</p>
        <div class="seg" role="radiogroup" aria-label="Writing difficulty">{['auto', 'easy', 'standard', 'hard'].map(d =>
          <button key={d} role="radio" aria-checked={s.difficulty === d} onClick={() => run(adminApi('difficulty', { difficulty: d }), `Difficulty set to ${d}.`)}>{d[0].toUpperCase() + d.slice(1)}</button>)}</div>
      </section>
      <section class="card">
        <h2>Grader chain</h2>
        <p class="muted small">Essays and speaking answers go to number 1 first. Thinking is switched off or kept low. If a model errors, is silent for 20 s, stalls, keeps reasoning without answering, runs past 100 s or returns unreadable JSON, the next one takes over without using another marking. Stats cover the last 7 days.</p>
        <ol class="routes">{routes.map((r, i) => { const st = s.stats[r.id]; return <li key={r.id}>
          <span class="n">{i + 1}</span>
          <label class="check" style="min-height:0"><input type="checkbox" checked={r.on} onChange={e => setRoutes(routes.map(x => x.id === r.id ? { ...x, on: e.currentTarget.checked } : x))} />
            <span><span class="mono small" style="word-break:break-all">{r.id === s.workersAi ? 'Workers AI · gpt-oss-120b' : r.id.startsWith('opencode/') ? <><b>OpenCode</b> · {r.id.slice(9)}</> : <><b>NVIDIA</b> · {r.id}</>}</span>
              <span class="rstat mono">{st ? `${st.calls} calls · p50 ${st.p50 != null ? (st.p50 / 1000).toFixed(1) + 's' : '–'} · ${Math.round((st.errors / st.calls) * 100)}% errors` : 'no calls this week'}</span></span></label>
          <span class="acts">
            <button aria-label={`Move ${r.id} up`} onClick={() => move(i, -1)}>↑</button>
            <button aria-label={`Move ${r.id} down`} onClick={() => move(i, 1)}>↓</button>
            <button aria-label={`Remove ${r.id}`} onClick={() => setRoutes(routes.filter(x => x.id !== r.id))}>✕</button>
          </span>
        </li>; })}</ol>
        <div class="row">
          <div class="field" style="flex:1;min-width:220px;margin:0"><label for="m">Add {prov === 'nvidia' ? 'an NVIDIA' : 'an OpenCode'} model <span class="muted">(switch provider above)</span></label>
            <input id="m" type="text" list="nv" placeholder={models[prov]?.length ? 'Type to search…' : prov === 'opencode' ? 'Focus to load, or type opencode/<model>' : 'Focus to load the list, or type an id'} value={pick}
              onFocus={() => !models[prov] && adminApi<string[]>(`models${prov === 'opencode' ? '?provider=opencode' : ''}`).then(l => setModels({ ...models, [prov]: l })).catch(e => setErr(e.message))} onInput={e => setPick(e.currentTarget.value)} />
            <datalist id="nv">{(models[prov] || []).map(m => <option key={m} value={m} />)}</datalist></div>
          <button class="btn ghost" disabled={!pick || routes.some(r => r.id === pick)} onClick={() => { setRoutes([...routes, { id: pick.trim(), on: true }]); setPick(''); }}>Add</button>
          {!routes.some(r => r.id === s.workersAi) && <button class="btn ghost" onClick={() => setRoutes([...routes, { id: s.workersAi, on: true }])}>Add Workers AI</button>}
          <button class="btn ghost" disabled={JSON.stringify(routes) === JSON.stringify(s.defaults)} onClick={() => setRoutes(s.defaults)}>Use recommended order</button>
          <button class="btn" disabled={!dirty} onClick={() => run(adminApi('routes', { routes }), 'Grader order saved.')}>Save order</button>
        </div>
      </section>
      <section class="card">
        <h2>Daily limits</h2>
        <p class="muted small">Everything is free for users. These caps keep model costs bounded. Pro is a higher quota you can grant by hand.</p>
        <div class="limgrid">
          {([['free', 'Markings per user (default)', 200], ['pro', 'Markings per Pro user', 500], ['global', 'Markings per day, whole site', 20000], ['tts', 'Synthesised audio lines per user', 5000]] as const).map(([k, l, max]) =>
            <div class="field" key={k} style="margin:0"><label for={'l' + k}>{l}</label><input id={'l' + k} type="number" min={0} max={max} value={lim[k]} onInput={e => setLim({ ...lim, [k]: +e.currentTarget.value })} /></div>)}
        </div>
        <button class="btn" style="margin-top:12px" onClick={() => run(adminApi('limits', lim), 'Limits saved.')}>Save limits</button>
      </section>
      <section class="card">
        <h2>Recent model calls</h2>
        <div class="scroll-x"><table><thead><tr><th>When</th><th>User</th><th>Route</th><th>ms</th><th>Result</th></tr></thead><tbody>
          {s.log.map((l, i) => <tr key={i}><td class="mono small">{new Date(l.created_at).toLocaleString()}</td><td class="small">{l.email || (l.uid === 'system' ? 'system' : '–')}</td>
            <td class="mono small">{String(l.route).split('/').pop()}</td><td class="mono small">{l.ms ?? '–'}</td>
            <td class="small" style={{ color: l.ok ? 'var(--ok)' : 'var(--pen)' }}>{l.ok ? 'OK' : l.error}</td></tr>)}
        </tbody></table></div>
      </section>
    </div>}

    {tab === 'bench' && <Bench routes={routes} onErr={setErr} />}

    {tab === 'users' && <section>
      <div class="row" style="margin-bottom:12px;align-items:center">
        <input type="search" placeholder="Search by email" value={q} onInput={e => setQ(e.currentTarget.value)} style="max-width:320px" aria-label="Search users" />
        <div class="seg" role="group" aria-label="Filter users">{[['all', 'All'], ['active', 'Active'], ['pro', 'Pro'], ['paused', 'Paused'], ['nobot', 'No bot check']].map(([k, l]) =>
          <button key={k} aria-pressed={uf === k} onClick={() => setUf(k)}>{l}</button>)}</div>
        <span class="small muted">{users.length} shown</span>
      </div>
      <div class="scroll-x"><table class="utable"><thead><tr><th>Email</th><th>Joined</th><th>Seen</th><th>R</th><th>L</th><th>W</th><th>S</th><th>Today</th><th>Plan</th><th>Limit</th><th>Status</th><th /></tr></thead><tbody>
        {users.map(u => [<tr key={u.uid}>
          <td><button class="link" onClick={() => { const o = open === u.uid ? null : u.uid; setOpen(o); setAct(null); if (o) adminApi(`user/activity?uid=${encodeURIComponent(o)}`).then(setAct); }}>{u.email}</button>
            <span class="small muted"> {u.provider === 'google.com' ? 'Google' : 'Email'}</span></td>
          <td class="mono small">{fmtDate(u.created_at)}</td><td class="mono small">{fmtDate(u.last_seen)}</td>
          <td class="mono">{u.reading}</td><td class="mono">{u.listening}</td><td class="mono">{u.writing}</td><td class="mono">{u.speaking}</td><td class="mono">{u.used_today || 0}</td>
          <td><select value={u.plan || 'free'} onChange={e => run(adminApi('user', { uid: u.uid, plan: e.currentTarget.value }), 'Plan updated.')} aria-label={`Plan for ${u.email}`}><option value="free">Free</option><option value="pro">Pro</option></select></td>
          <td><input type="number" min={0} max={500} placeholder="default" value={u.custom_limit ?? ''} style="width:90px"
            onChange={e => run(adminApi('user', { uid: u.uid, custom_limit: e.currentTarget.value === '' ? null : +e.currentTarget.value }), 'Limit updated.')} aria-label={`Custom limit for ${u.email}`} /></td>
          <td>{u.disabled ? <span class="badge pen">Paused</span> : u.human ? <span class="badge ok">Active</span> : <span class="badge">No bot check</span>}</td>
          <td><button class="link small" onClick={() => run(adminApi('user', { uid: u.uid, disabled: !u.disabled }), u.disabled ? 'User resumed.' : 'User paused.')}>{u.disabled ? 'Resume' : 'Pause'}</button></td>
        </tr>, open === u.uid && <tr key={u.uid + 'x'} class="uexp"><td colSpan={12}>{!act ? <span class="muted small">Loading…</span> : <div class="uact">
          <div><p class="eyebrow">Recent activity</p>{act.attempts.length ? <ul>{act.attempts.map((a: any, i: number) => <li key={i}><span class="mono small">{fmtDate(a.created_at)}</span> {a.skill} · {a.mode} · {a.content_id} · <b class="mono">{fmtBand(a.band)}</b></li>)}</ul> : <p class="small muted">Nothing yet.</p>}</div>
          <div><p class="eyebrow">Weak spots</p>{act.weak.length ? <ul>{act.weak.map((w: any, i: number) => <li key={i}>{w.skill}: {(QTYPE_NAMES as any)[w.tag] || w.tag} · {w.misses} missed{w.retired ? ' · retired' : ''}</li>)}</ul> : <p class="small muted">None.</p>}</div>
        </div>}</td></tr>])}
      </tbody></table></div>
    </section>}

    {tab === 'reports' && <section>
      {s.reports.length === 0 ? <p class="empty">No question reports yet.</p> :
        <div class="scroll-x"><table class="utable"><thead><tr><th>When</th><th>From</th><th>Test</th><th>Q</th><th>Report</th><th>Status</th><th /></tr></thead><tbody>
          {s.reports.map(r => <tr key={r.id} class={r.status !== 'open' ? 'dimrow' : ''}>
            <td class="mono small">{fmtDate(r.created_at)}</td><td class="small">{r.email || '–'}</td>
            <td><a href={`/${r.skill}/${r.content_id}`}>{r.skill} · {r.content_id}</a></td><td class="mono">{r.question_no}</td>
            <td style="max-width:48ch">{r.reason}</td><td><span class={`badge ${r.status === 'open' ? 'pen' : r.status === 'resolved' ? 'ok' : ''}`}>{r.status}</span></td>
            <td class="row" style="gap:6px;flex-wrap:nowrap">{r.status === 'open' ? <>
              <button class="btn sm" onClick={() => run(adminApi('reports', { id: r.id, status: 'resolved' }), 'Marked resolved.')}>Resolve</button>
              <button class="btn ghost sm" onClick={() => run(adminApi('reports', { id: r.id, status: 'dismissed' }), 'Dismissed.')}>Dismiss</button></>
              : <button class="link small" onClick={() => run(adminApi('reports', { id: r.id, status: 'open' }), 'Reopened.')}>Reopen</button>}</td>
          </tr>)}
        </tbody></table></div>}
      <p class="small muted" style="margin-top:12px">Content lives in content/reading and content/listening. Fix the JSON, run node scripts/validate-content.mjs, redeploy, then resolve the report.</p>
    </section>}
  </div>;
}
