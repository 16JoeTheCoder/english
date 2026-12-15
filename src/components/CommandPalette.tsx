import { signal } from '@preact/signals';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { Modal } from './ui';
import { Icon } from './Icon';
import { nav } from '../lib/router';
import { me, signOut } from '../lib/auth';
import { profile, isAdmin, saveProfile } from '../lib/profile';
import { theme, toggleTheme } from '../lib/theme';
import { readingIds, listeningIds } from '../lib/content';
import { QTYPE_NAMES, type QType } from '../../shared/exam';

export const paletteOpen = signal(false);
type Cmd = { id: string; group: string; label: string; icon: string; hint?: string; run: () => void; keywords?: string };

const READING_DRILLS: QType[] = ['tfng', 'ynng', 'matching_headings', 'matching_info', 'matching_features', 'sentence_endings', 'mcq', 'summary_completion', 'sentence_completion', 'diagram_label', 'short_answer'];

function commands(): Cmd[] {
  const go = (to: string) => () => nav(to);
  const c: Cmd[] = [
    { id: 'desk', group: 'Go to', label: 'Desk', icon: 'desk', run: go('/') },
    { id: 'reading', group: 'Go to', label: 'Reading', icon: 'reading', run: go('/reading') },
    { id: 'listening', group: 'Go to', label: 'Listening', icon: 'listening', run: go('/listening') },
    { id: 'w2', group: 'Go to', label: 'Writing Task 2 essay', icon: 'writing', run: go('/write/2'), keywords: 'essay writing' },
    { id: 'w1', group: 'Go to', label: 'Writing Task 1 report', icon: 'writing', run: go('/write/1'), keywords: 'chart graph writing' },
    { id: 'wm', group: 'Go to', label: 'Full writing mock (60 min)', icon: 'mock', run: go('/write/mock') },
    { id: 'speaking', group: 'Go to', label: 'Speaking studio', icon: 'speaking', run: go('/speaking') },
    { id: 'cue', group: 'Go to', label: 'Speaking: random cue card', icon: 'speaking', run: go('/speaking?tab=cue&card=random'), keywords: 'part 2 cue card' },
    { id: 'mock', group: 'Go to', label: 'Full exam mock', icon: 'mock', run: go('/mock') },
    { id: 'history', group: 'Go to', label: 'History', icon: 'history', run: go('/history') },
    { id: 'vocab', group: 'Go to', label: 'Vocabulary bank', icon: 'vocab', run: go('/history?tab=vocab') },
    { id: 'settings', group: 'Go to', label: 'Settings', icon: 'settings', run: go('/settings') },
  ];
  if (isAdmin.value) c.push({ id: 'admin', group: 'Go to', label: 'Admin console', icon: 'admin', run: go('/admin') });
  readingIds.forEach((id, i) => c.push({ id: 'rt' + id, group: 'Tests', label: `Reading practice test ${i + 1}`, icon: 'reading', hint: '60 min', run: go(`/reading/${id}`) }));
  listeningIds.forEach((id, i) => c.push({ id: 'lt' + id, group: 'Tests', label: `Listening practice test ${i + 1}`, icon: 'listening', hint: '30 min', run: go(`/listening/${id}`) }));
  for (const w of profile.value?.weak || []) {
    const to = w.skill === 'reading' ? `/reading/drill/${w.tag}` : w.skill === 'listening' ? `/listening/drill/${w.tag}` : w.skill === 'writing' ? '/write/2' : '/speaking';
    c.push({ id: 'ws' + w.skill + w.tag, group: 'Weak spots', label: `Drill: ${QTYPE_NAMES[w.tag as QType] || w.tag}`, icon: 'target', hint: `${w.misses} missed`, run: go(to) });
  }
  READING_DRILLS.forEach(t => c.push({ id: 'rd' + t, group: 'Reading drills', label: `10-minute drill: ${QTYPE_NAMES[t]}`, icon: 'bolt', run: go(`/reading/drill/${t}`), keywords: t }));
  [1, 2, 3, 4].forEach(p => c.push({ id: 'ld' + p, group: 'Listening drills', label: `Listening Part ${p} drill`, icon: 'bolt', run: go(`/listening/drill/${p}`) }));
  c.push({ id: 'theme', group: 'Preferences', label: theme.value === 'night' ? 'Switch to Paper (light)' : 'Switch to Night Desk (dark)', icon: theme.value === 'night' ? 'sun' : 'moon',
    run: () => { toggleTheme(); if (me.value) saveProfile({ theme: theme.value }).catch(() => {}); } });
  if (me.value) c.push({ id: 'out', group: 'Preferences', label: 'Sign out', icon: 'logout', run: () => { signOut(); nav('/'); } });
  else c.push({ id: 'in', group: 'Preferences', label: 'Sign in', icon: 'user', run: go('/signin') });
  return c;
}

const score = (c: Cmd, q: string) => {
  if (!q) return 1;
  const hay = `${c.label} ${c.group} ${c.keywords || ''}`.toLowerCase();
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.every(w => hay.includes(w))) return 0;
  return c.label.toLowerCase().startsWith(words[0]) ? 3 : 2;
};

export function CommandPalette() {
  const [q, setQ] = useState(''), [sel, setSel] = useState(0);
  const all = useMemo(commands, [paletteOpen.value, theme.value, profile.value]);
  const list = all.map(c => [c, score(c, q)] as const).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]).map(([c]) => c).slice(0, q ? 30 : 60);
  useEffect(() => setSel(0), [q]);
  const close = () => { paletteOpen.value = false; setQ(''); };
  const run = (c?: Cmd) => { if (!c) return; close(); c.run(); };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel(s => Math.min(list.length - 1, s + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel(s => Math.max(0, s - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); run(list[sel]); }
  };
  useEffect(() => { document.getElementById(`cmd-${sel}`)?.scrollIntoView({ block: 'nearest' }); }, [sel]);
  if (!paletteOpen.value) return null;
  let last = '';
  return <Modal onClose={close} label="Command palette" class="palette">
    <input type="search" autofocus placeholder="Jump to a skill, test, drill or setting…" value={q} onInput={e => setQ(e.currentTarget.value)} onKeyDown={onKey}
      aria-controls="cmdlist" aria-activedescendant={`cmd-${sel}`} aria-label="Search commands" />
    <ul id="cmdlist" role="listbox">
      {list.length === 0 && <li class="grp">Nothing matches “{q}”</li>}
      {list.map((c, i) => {
        const head = c.group !== last ? (last = c.group, <li key={'g' + c.group} class="grp" role="presentation">{c.group}</li>) : null;
        return [head, <li key={c.id} role="presentation"><button id={`cmd-${i}`} role="option" aria-selected={i === sel} onMouseMove={() => sel !== i && setSel(i)} onClick={() => run(c)}>
          <Icon name={c.icon} />{c.label}{c.hint && <span class="hint">{c.hint}</span>}</button></li>];
      })}
    </ul>
    <div class="pfoot"><span><span class="kbd">↑↓</span> move</span><span><span class="kbd">↵</span> open</span><span><span class="kbd">esc</span> close</span></div>
  </Modal>;
}

/** Global shortcuts: Cmd/Ctrl+K palette, T toggles theme outside inputs. */
export function installShortcuts() {
  addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); paletteOpen.value = !paletteOpen.value; return; }
    const t = e.target as HTMLElement;
    if (t?.closest?.('input,textarea,select,[contenteditable=true]') || e.metaKey || e.ctrlKey || e.altKey || paletteOpen.value) return;
    if (e.key === '/' ) { e.preventDefault(); paletteOpen.value = true; }
  });
}
