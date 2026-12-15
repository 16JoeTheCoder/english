import { useState } from 'preact/hooks';
import '../styles/modules.css';
import { profile, saveProfile, loadProfile } from '../lib/profile';
import { theme, applyTheme } from '../lib/theme';
import { signOut } from '../lib/auth';
import { nav } from '../lib/router';
import { Seg, toast, useTitle } from '../components/ui';

export function Settings() {
  useTitle('Settings');
  const p = profile.value;
  const [band, setBand] = useState(String(p?.target_band ?? 7.5)), [date, setDate] = useState(p?.exam_date ?? ''), [weak, setWeak] = useState(p?.weakest_skill ?? '');
  if (!p) return <div class="wrap page" aria-busy="true" />;
  const save = () => saveProfile({ target_band: +band, exam_date: date || null, weakest_skill: weak || null }).then(() => { toast('Saved.'); loadProfile(); }).catch(e => toast(e.message));
  return <div class="wrap page">
    <header class="pagehead"><div><p class="eyebrow">Account</p><h1>Settings</h1><p class="muted">{p.email}</p></div></header>
    <div class="setgrid">
      <div class="setrow"><div><h3>Target band</h3><p class="small muted">Shown on your desk; progress bars measure toward it.</p></div>
        <select value={band} onChange={e => setBand(e.currentTarget.value)} style="max-width:160px">{[5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9].map(b => <option key={b} value={b}>{b.toFixed(1)}</option>)}</select></div>
      <div class="setrow"><div><h3>Exam date</h3><p class="small muted">Sets the countdown and the plan phase: foundation, drill, then mock sprint in the last two weeks.</p></div>
        <div class="row"><input type="date" value={date} onInput={e => setDate(e.currentTarget.value)} style="max-width:200px" />{date && <button class="link small" onClick={() => setDate('')}>Clear</button>}</div></div>
      <div class="setrow"><div><h3>Weakest skill</h3><p class="small muted">Used to pick your daily set until we have scores.</p></div>
        <select value={weak} onChange={e => setWeak(e.currentTarget.value)} style="max-width:200px"><option value="">Not sure</option>{['reading', 'listening', 'writing', 'speaking'].map(s => <option key={s} value={s} style="text-transform:capitalize">{s}</option>)}</select></div>
      <div class="setrow"><div /><div><button class="btn" onClick={save}>Save changes</button></div></div>
      <div class="setrow"><div><h3>Theme</h3><p class="small muted">Night Desk is easier on the eyes after dark.</p></div>
        <Seg label="Theme" value={theme.value} onChange={v => { applyTheme(v); saveProfile({ theme: v }).catch(() => {}); }} options={[['paper', 'Paper'], ['night', 'Night Desk']]} /></div>
      <div class="setrow"><div><h3>Daily markings</h3><p class="small muted">Essays and speaking upgrades share one fair-use allowance. Reading and Listening are unlimited.</p></div>
        <p class="mono">{p.used} of {p.limit} used today · resets 07:00 Jakarta time</p></div>
      <div class="setrow"><div><h3>Price</h3></div><p>Bandmate is free. There is nothing to upgrade.</p></div>
      <div class="setrow"><div><h3>Sign out</h3></div><div><button class="btn ghost" onClick={() => { signOut(); nav('/'); }}>Sign out of Bandmate</button></div></div>
    </div>
  </div>;
}
