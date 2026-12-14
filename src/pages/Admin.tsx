import { useEffect, useState } from 'preact/hooks';
import { adminApi, fmtDate } from '../lib/api';

type Route = { id: string; on: boolean };
type State = { key: { last4: string; at: number } | null; routes: Route[]; limits: { perUser: number; global: number };
  users: any[]; log: any[]; usedToday: number; workersAi: string };

export function Admin() {
  const [s, setS] = useState<State | null>(null), [err, setErr] = useState(''), [msg, setMsg] = useState('');
  const [key, setKey] = useState(''), [models, setModels] = useState<string[]>([]), [pick, setPick] = useState('');
  const [routes, setRoutes] = useState<Route[]>([]), [lim, setLim] = useState({ perUser: 5, global: 150 });
  const load = () => adminApi<State>('state').then(x => { setS(x); setRoutes(x.routes); setLim(x.limits); }).catch(e => setErr(e.message));
  useEffect(() => { load(); }, []);
  const act = (p: Promise<any>, ok: string) => { setErr(''); setMsg(''); return p.then(r => { setMsg(typeof ok === 'string' ? ok : ''); load(); return r; }).catch(e => setErr(e.message)); };

  if (!s) return <div class="wrap admin">{err ? <p class="err">{err}</p> : <p class="muted" aria-busy="true">Loading…</p>}</div>;
  const move = (i: number, d: number) => { const r = [...routes]; const j = i + d; if (j < 0 || j >= r.length) return; [r[i], r[j]] = [r[j], r[i]]; setRoutes(r); };
  const dirty = JSON.stringify(routes) !== JSON.stringify(s.routes);

  return <div class="wrap admin">
    <div><h1>Admin</h1><p class="muted">{s.users.length} users · {s.usedToday} gradings today</p>
      {err && <p class="err" role="alert">{err}</p>}{msg && <p style="color:var(--ok)" role="status">{msg}</p>}</div>

    <section class="card">
      <h2>NVIDIA API key</h2>
      <p class="muted small">{s.key ? `Saved, ending …${s.key.last4} (${fmtDate(s.key.at)}). Stored encrypted; it is never shown again.` : 'No key saved. Grading falls back to Workers AI until you add one.'}</p>
      <div class="row">
        <div class="field" style="flex:1;min-width:240px;margin:0"><label for="k">{s.key ? 'Replace key' : 'Paste key'}</label>
          <input id="k" type="password" autocomplete="off" placeholder="nvapi-…" value={key} onInput={e => setKey(e.currentTarget.value)} /></div>
        <button class="btn" disabled={!key} onClick={() => act(adminApi('key', { key }), 'Key saved.').then(() => setKey(''))}>Save</button>
        <button class="btn ghost" disabled={!s.key} onClick={() => act(adminApi('key/test', { model: routes.find(r => r.on && r.id !== s.workersAi)?.id }).then(r => {
          if (!r.ok) throw new Error(`Test failed (${r.status}) on ${r.model}. ${r.detail}`); return r;
        }), 'Key works.')}>Test key</button>
      </div>
    </section>

    <section class="card">
      <h2>Graders, in priority order</h2>
      <p class="muted small">Each essay goes to number 1 first. If it errors or sends nothing for 25 seconds, the next one takes over.</p>
      <ol class="routes">{routes.map((r, i) => <li key={r.id}>
        <span class="n">{i + 1}</span>
        <label class="check" style="min-height:0"><input type="checkbox" checked={r.on} onChange={e => setRoutes(routes.map(x => x.id === r.id ? { ...x, on: e.currentTarget.checked } : x))} />
          <span class="mono small" style="word-break:break-all">{r.id === s.workersAi ? 'Workers AI · gpt-oss-120b' : r.id}</span></label>
        <span class="acts">
          <button aria-label={`Move ${r.id} up`} onClick={() => move(i, -1)}>↑</button>
          <button aria-label={`Move ${r.id} down`} onClick={() => move(i, 1)}>↓</button>
          <button aria-label={`Remove ${r.id}`} onClick={() => setRoutes(routes.filter(x => x.id !== r.id))}>✕</button>
        </span>
      </li>)}</ol>
      <div class="row">
        <div class="field" style="flex:1;min-width:240px;margin:0"><label for="m">Add an NVIDIA model</label>
          <input id="m" type="text" list="nv" placeholder={models.length ? 'Type to search…' : 'Load the list first, or type a model id'} value={pick}
            onFocus={() => !models.length && adminApi<string[]>('models').then(setModels).catch(e => setErr(e.message))} onInput={e => setPick(e.currentTarget.value)} />
          <datalist id="nv">{models.map(m => <option key={m} value={m} />)}</datalist></div>
        <button class="btn ghost" disabled={!pick || routes.some(r => r.id === pick)} onClick={() => { setRoutes([...routes, { id: pick.trim(), on: true }]); setPick(''); }}>Add</button>
        {!routes.some(r => r.id === s.workersAi) && <button class="btn ghost" onClick={() => setRoutes([...routes, { id: s.workersAi, on: true }])}>Add Workers AI</button>}
        <button class="btn" disabled={!dirty} onClick={() => act(adminApi('routes', { routes }), 'Grader order saved.')}>Save order</button>
      </div>
    </section>

    <section class="card">
      <h2>Limits</h2>
      <div class="row">
        <div class="field" style="margin:0"><label for="pu">Gradings per user per day</label><input id="pu" type="number" min={0} max={100} value={lim.perUser} onInput={e => setLim({ ...lim, perUser: +e.currentTarget.value })} /></div>
        <div class="field" style="margin:0"><label for="gl">Gradings per day, whole site</label><input id="gl" type="number" min={0} max={5000} value={lim.global} onInput={e => setLim({ ...lim, global: +e.currentTarget.value })} /></div>
        <button class="btn" onClick={() => act(adminApi('limits', lim), 'Limits saved.')}>Save limits</button>
      </div>
    </section>

    <section class="card">
      <h2>Users ({s.users.length})</h2>
      <div class="scroll-x"><table><thead><tr><th>Email</th><th>Sign-in</th><th>Joined</th><th>Last seen</th><th>Gradings</th><th>Status</th><th /></tr></thead><tbody>
        {s.users.map(u => <tr key={u.uid}>
          <td>{u.email}</td><td>{u.provider === 'google.com' ? 'Google' : 'Email'}</td><td class="mono">{fmtDate(u.created_at)}</td><td class="mono">{fmtDate(u.last_seen)}</td>
          <td class="mono">{u.gradings}</td><td>{u.disabled ? 'Paused' : u.human ? 'Active' : 'No bot check'}</td>
          <td><button class="link" onClick={() => act(adminApi('user', { uid: u.uid, disabled: !u.disabled }), u.disabled ? 'User resumed.' : 'User paused.')}>{u.disabled ? 'Resume' : 'Pause'}</button></td>
        </tr>)}
      </tbody></table></div>
    </section>

    <section class="card">
      <h2>Recent grading calls</h2>
      <div class="scroll-x"><table><thead><tr><th>When</th><th>User</th><th>Grader</th><th>Result</th></tr></thead><tbody>
        {s.log.map((l, i) => <tr key={i}><td class="mono">{new Date(l.created_at).toLocaleString()}</td><td>{l.email || '–'}</td>
          <td class="mono small">{String(l.route).split('/').pop()}</td><td style={{ color: l.ok ? 'var(--ok)' : 'var(--pen)' }}>{l.ok ? 'OK' : l.error}</td></tr>)}
      </tbody></table></div>
    </section>
  </div>;
}
