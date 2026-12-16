// Dev-only preview: fake signed-in user + fixture API, for layout audits without real credentials.
// Enable in `npm run dev` with localStorage.setItem('bm:preview','1'). Stripped from production builds.
export const PREVIEW = import.meta.env.DEV && typeof localStorage !== 'undefined' && localStorage.getItem('bm:preview') === '1';

const day = 864e5, now = Date.now();
const profile = {
  email: 'preview@bandmate.test', verified: true, human: true, disabled: false, admin: true, used: 2, limit: 5, plan: 'free',
  target_band: 7.5, writing_level: 2, exam_date: new Date(now + 38 * day).toISOString().slice(0, 10), theme: 'paper', onboarded: true, weakest_skill: 'writing',
  streak: { days: 5, last: new Date(now).toISOString().slice(0, 10), freezeUsed: false, today: true },
  skills: { reading: { band: 7, prev: 6.5, n: 4 }, listening: { band: 7.5, prev: 7.5, n: 3 }, writing: { band: 6, prev: 6.5, n: 6 }, speaking: { band: 6.5, prev: null, n: 1 } },
  overall: { band: 7, count: 4, label: 'Overall band' },
  weak: [{ skill: 'reading', tag: 'tfng', misses: 9, clear_streak: 1, retired: 0 }, { skill: 'writing', tag: 'GRA', misses: 4, clear_streak: 0, retired: 0 }, { skill: 'listening', tag: 'part3', misses: 3, clear_streak: 2, retired: 0 }],
  activity: [
    { id: 'a1', skill: 'reading', mode: 'full', content_id: 'r1', band: 7, raw_score: 31, max_score: 40, created_at: now - 3600e3 },
    { id: 'a2', skill: 'writing', mode: 'T2', content_id: 'e3', band: 6, raw_score: null, max_score: null, created_at: now - day },
    { id: 'a3', skill: 'listening', mode: 'full', content_id: 'l1', band: 7.5, raw_score: 33, max_score: 40, created_at: now - 2 * day },
    { id: 'a4', skill: 'reading', mode: 'drill', content_id: 'drill:tfng', band: 6, raw_score: 6, max_score: 9, created_at: now - 3 * day },
  ],
  counts: { reading: 4, listening: 3, drills: 7, essays: 6, speaking: 2, mocks: 0, atTarget: 3, bestRaw: 35, retired: 1, streak: 5, daysWeek: 3, t2Week: 1 },
  history: ((): { s: string; b: number; t: number }[] => {
    const seq: [string, number, number][] = [['reading', 5.5, 34], ['writing', 5.5, 32], ['listening', 6, 30], ['reading', 6, 27], ['writing', 6, 24], ['speaking', 6, 22], ['listening', 6.5, 19],
      ['reading', 6.5, 16], ['writing', 6.5, 13], ['listening', 7.5, 10], ['reading', 7, 7], ['speaking', 6.5, 5], ['writing', 6, 1], ['listening', 7.5, 2], ['reading', 7, 0.04]];
    return seq.map(([s, b, d]) => ({ s, b, t: now - d * day }));
  })(),
};
const skills = profile.activity.filter(a => a.skill !== 'writing').map(a => ({ ...a, self_reported: 0 }));
const users = Array.from({ length: 6 }, (_, i) => ({ uid: 'u' + i, email: ['ana@example.com', 'budi@example.com', 'chen@example.com', 'dewi@example.com', 'eko@example.com', 'fatima@example.com'][i], provider: i % 2 ? 'google.com' : 'password',
  human: i !== 4 ? 1 : 0, disabled: i === 3 ? 1 : 0, created_at: now - (20 - i) * day, last_seen: now - i * day, plan: i === 1 ? 'pro' : 'free', custom_limit: i === 2 ? 12 : null, reading: 3 + i, listening: i, writing: 5 - i, speaking: i % 3, used_today: i % 4 }));
const admin = {
  me: { email: 'preview@bandmate.test', via: 'cf-access' },
  health: { accessConfigured: true, masterKey: true, nvidia: '9f2c', r2: true, ai: true, adminEmails: 2, rows: { users: 6, attempts: 41, skill_attempts: 58, vocab_bank: 17, question_reports: 2 } },
  key: { last4: '9f2c', at: now - 5 * day }, ocKey: null, ocBase: 'https://opencode.ai/inference/openai/v1', difficulty: 'auto', workersAi: 'workers-ai/@cf/openai/gpt-oss-120b',
  routes: [{ id: 'opencode/kimi-k2.6', on: true }, { id: 'nvidia/nemotron-3-super-120b-a12b', on: true }, { id: 'thinkingmachines/inkling-2-small', on: true }, { id: 'workers-ai/@cf/openai/gpt-oss-120b', on: true }],
  stats: { 'nvidia/nemotron-3-super-120b-a12b': { calls: 34, errors: 2, p50: 24100 }, 'workers-ai/@cf/openai/gpt-oss-120b': { calls: 3, errors: 0, p50: 11800 } },
  limits: { free: 5, pro: 25, global: 150, tts: 400 }, users, usedToday: 9,
  log: [{ route: 'nvidia/nemotron-3-super-120b-a12b', ok: 1, error: null, ms: 23011, created_at: now - 600e3, email: 'ana@example.com' }, { route: 'thinkingmachines/inkling-2-small', ok: 0, error: 'HTTP 503', ms: 2011, created_at: now - 900e3, email: 'budi@example.com' }],
  reports: [{ id: 1, uid: 'u0', email: 'ana@example.com', skill: 'reading', content_id: 'r2', question_no: 8, reason: 'Q8 could be NOT GIVEN; paragraph C only says “most”.', status: 'open', created_at: now - day },
    { id: 2, uid: 'u2', email: 'chen@example.com', skill: 'listening', content_id: 'l1', question_no: 4, reason: 'Speaker spells the name with two Ls.', status: 'resolved', created_at: now - 4 * day }],
};
const vocab = [
  { id: 'v1', source_skill: 'writing', original: 'very very important', upgrade: 'essential', note: 'One precise word beats an intensified vague one.', mastered: 0, created_at: now - day },
  { id: 'v2', source_skill: 'speaking', original: 'I like very much', upgrade: "I'm really into", note: 'Natural spoken collocation.', mastered: 0, created_at: now - 2 * day },
  { id: 'v3', source_skill: 'writing', original: 'show this is true', upgrade: 'bear this out', note: 'Academic phrasal verb for evidence.', mastered: 1, created_at: now - 6 * day },
];

export function fixture(method: string, path: string): any {
  const p = path.split('?')[0];
  if (p === '/api/me') return method === 'GET' ? profile : { ok: true };
  if (p === '/api/skills') return method === 'GET' ? skills.filter(s => !path.includes('skill=') || path.includes(`skill=${s.skill}`)) : { id: 'x', band: 7 };
  if (p === '/api/attempts') return method === 'GET' ? [{ id: 'a2', task: 'T2', prompt_id: 'e3', band: 6, route: 'nvidia/x', parent_id: null, created_at: now - day }, { id: 'a5', task: 'T1', prompt_id: 'b2', band: 6.5, route: 'nvidia/x', parent_id: null, created_at: now - 3 * day }] : { id: 'a9' };
  if (p === '/api/vocab') return method === 'GET' ? vocab : { ok: true };
  if (p === '/api/drafts') return null;
  if (p === '/api/admin/state') return admin;
  if (p.startsWith('/api/admin/user/activity')) return { attempts: profile.activity, weak: profile.weak };
  return { ok: true };
}
export const previewUser = { uid: 'preview', email: 'preview@bandmate.test', emailVerified: true, getIdToken: async () => 'preview' } as any;
