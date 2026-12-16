// Unfinished practice, kept in this browser (up to 4, newest first) so the Desk can offer to pick it back up.
// Pages call touchSession as they save; an entry whose saved work is gone or finished drops out when read.
export type Session = { id: string; title: string; href: string; detail?: string; at: number };
const K = 'bm:sessions', MAX = 4;
const raw = (): Session[] => { try { return JSON.parse(localStorage.getItem(K) || '[]'); } catch { return []; } };
const store = (l: Session[]) => localStorage.setItem(K, JSON.stringify(l.slice(0, MAX)));

export function touchSession(s: Omit<Session, 'at'>) { store([{ ...s, at: Date.now() }, ...raw().filter(x => x.id !== s.id)]); }
export const dropSession = (id: string) => store(raw().filter(x => x.id !== id));

/** Still unfinished? id is the localStorage key the page saves its work under. */
function open(id: string) {
  const v = localStorage.getItem(id);
  if (!v) return false;
  if (id.startsWith('draft:')) return !!v.trim();
  try {
    const j = JSON.parse(v);
    if (id.startsWith('reading:')) return !j.marked && Object.keys(j.answers || {}).length > 0;
    if (id.startsWith('listening:')) return j.stage !== 'review' && Object.keys(j.answers || {}).length > 0;
    if (id === 'writemock') return !(j.bands?.t1 && j.bands?.t2) && !!(j.e1 || j.e2);
    if (id === 'mock') return !j.saved;
  } catch { /* corrupt entry */ }
  return false;
}
export function sessions() {
  const all = raw(), live = all.filter(s => open(s.id));
  if (live.length !== all.length) store(live);
  return live;
}
