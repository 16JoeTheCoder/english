import { signal, computed } from '@preact/signals';
import { api } from './api';
import { me } from './auth';
import { applyTheme } from './theme';

export type SkillStat = { band: number | null; prev: number | null; n: number };
export type Weak = { skill: string; tag: string; misses: number; clear_streak: number; retired: number };
export type Activity = { id: string; skill: string; mode: string; content_id: string; band: number; raw_score: number | null; max_score: number | null; created_at: number };
export type Profile = {
  email: string; verified: boolean; human: boolean; disabled: boolean; admin: boolean;
  used: number; limit: number; plan: string;
  target_band: number; exam_date: string | null; theme: 'paper' | 'night'; onboarded: boolean; weakest_skill: string | null;
  streak: { days: number; last: string | null; freezeUsed: boolean; today: boolean };
  skills: Record<'reading' | 'listening' | 'writing' | 'speaking', SkillStat>;
  overall: { band: number | null; count: number; label: string };
  weak: Weak[]; activity: Activity[];
  counts?: import('../../shared/game').GameCounts; history?: { s: string; b: number; t: number }[]; writing_level?: 1 | 2 | 3;
  blocked?: string;
};

/** undefined = loading, null = signed out or failed. */
export const profile = signal<Profile | null | undefined>(undefined);
export const isAdmin = computed(() => !!profile.value?.admin);

export async function loadProfile() {
  if (!me.value) { profile.value = null; return null; }
  try {
    const p = await api<Profile>('/api/me');
    profile.value = p;
    if (p.theme && !localStorage.getItem('theme')) applyTheme(p.theme, false);
    return p;
  } catch { profile.value = null; return null; }
}
export async function saveProfile(patch: Partial<Pick<Profile, 'target_band' | 'exam_date' | 'theme' | 'onboarded' | 'weakest_skill'>>) {
  if (profile.value) profile.value = { ...profile.value, ...patch } as Profile;
  await api('/api/me', patch);
}

/** Days until the exam and the training phase that goes with it. */
export function countdown(exam: string | null) {
  if (!exam) return null;
  const days = Math.ceil((Date.parse(exam + 'T00:00:00') - Date.now()) / 864e5);
  const phase = days < 0 ? 'Done' : days <= 14 ? 'Mock sprint' : days <= 42 ? 'Drill' : 'Foundation';
  return { days, phase };
}
