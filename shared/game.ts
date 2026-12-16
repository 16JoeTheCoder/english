// XP, levels, badges and weekly quests. Pure: the server feeds counts, the preview reuses it.
export type GameCounts = {
  reading: number; listening: number; drills: number; essays: number; speaking: number; mocks: number;
  atTarget: number; bestRaw: number; retired: number; streak: number;
  daysWeek: number; t2Week: number; topWeak?: { tag: string; label?: string; clear: number } | null;
};
export type Badge = { id: string; name: string; hint: string; got: boolean };
export type Quest = { id: string; name: string; have: number; need: number; xp: number };
export type Game = { xp: number; level: number; title: string; floor: number; next: number; badges: Badge[]; quests: Quest[] };

const TITLES = ['Novice', 'Reader', 'Scribe', 'Listener', 'Analyst', 'Strategist', 'Scholar', 'Examiner', 'Polymath', 'Laureate'];
/** XP needed to reach level n (n starts at 1): 0, 150, 400, 750, 1200… */
export const levelFloor = (n: number) => n <= 1 ? 0 : 25 * (n - 1) * (n + 4);

export function game(c: GameCounts): Game {
  const xp = c.reading * 100 + c.listening * 100 + c.drills * 30 + c.essays * 80 + c.speaking * 20 + c.mocks * 250
    + c.atTarget * 20 + c.retired * 60 + Math.min(c.streak, 60) * 5;
  let level = 1; while (levelFloor(level + 1) <= xp) level++;
  const b = (id: string, name: string, hint: string, got: boolean): Badge => ({ id, name, hint, got });
  const badges = [
    b('first', 'First steps', 'Finish any test or essay', c.reading + c.listening + c.essays + c.drills + c.speaking + c.mocks > 0),
    b('books', 'Bookworm', 'Five Reading tests', c.reading >= 5),
    b('ears', 'Sharp ears', 'Five Listening tests', c.listening >= 5),
    b('pen', 'Pen pal', 'Five essays marked', c.essays >= 5),
    b('clean', 'Clean sheet', '39 or 40 on a test', c.bestRaw >= 39),
    b('target', 'On target', 'Hit your target band', c.atTarget > 0),
    b('hunter', 'Weak-spot hunter', 'Retire a weak spot', c.retired > 0),
    b('fire', 'On fire', 'Seven-day streak', c.streak >= 7),
    b('mock', 'Mock survivor', 'Sit a full mock', c.mocks > 0),
  ];
  const quests: Quest[] = [
    { id: 'days', name: 'Practise on five days this week', have: Math.min(c.daysWeek, 5), need: 5, xp: 100 },
    { id: 't2', name: 'Write two Task 2 essays this week', have: Math.min(c.t2Week, 2), need: 2, xp: 80 },
  ];
  if (c.topWeak) quests.unshift({ id: 'weak', name: `Clear ${c.topWeak.label || c.topWeak.tag} in three drills`, have: Math.min(c.topWeak.clear, 3), need: 3, xp: 120 });
  return { xp, level, title: TITLES[Math.min(level, TITLES.length) - 1], floor: levelFloor(level), next: levelFloor(level + 1), badges, quests };
}
