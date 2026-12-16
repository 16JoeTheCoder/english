// Line-by-line audio for Listening and drills: pre-rendered R2 MP3 -> Workers AI Aura-2 -> browser speech.
import { token } from './auth';
import { VOICES, type Voice } from '../../shared/exam';

export type Source = 'r2' | 'aura' | 'browser';
type Clip = { url?: string; source: Source };
const cache = new Map<string, Promise<Clip>>();
const partHasR2 = new Map<string, Promise<boolean>>();
export const r2Key = (testId: string, part: number, lineId: string) => `listening/${testId}/p${part}/${lineId}.mp3`;

// At most 4 synthesis requests in flight; the rest queue in order, so the next line to play is always first.
let busy = 0; const q: (() => void)[] = [];
const slot = () => new Promise<void>(res => { if (busy < 4) { busy++; res(); } else q.push(() => { busy++; res(); }); });
const release = () => { busy--; q.shift()?.(); };

async function aura(text: string, voice: string): Promise<string | null> {
  await slot();
  try {
    const t = await token();
    if (!t) return null;
    const r = await fetch('/api/tts/segment', { method: 'POST', headers: { authorization: `Bearer ${t}`, 'content-type': 'application/json' }, body: JSON.stringify({ text, voice }) });
    if (!r.ok) return null;
    const b = await r.blob();
    return b.size > 200 ? URL.createObjectURL(b) : null;
  } catch { return null; } finally { release(); }
}

/** Resolve one line to a playable source. `r2Part` names the test part so pre-rendered files are used when present. */
export function clip(text: string, voice: string, r2Part?: { testId: string; part: number; lineId: string; firstLineId: string }): Promise<Clip> {
  const k = (r2Part ? r2Key(r2Part.testId, r2Part.part, r2Part.lineId) : '') + '|' + voice + '|' + text;
  let c = cache.get(k);
  if (!c) {
    c = (async () => {
      if (r2Part) {
        const pk = `${r2Part.testId}/${r2Part.part}`;
        let has = partHasR2.get(pk);
        if (!has) { has = fetch('/api/audio/' + r2Key(r2Part.testId, r2Part.part, r2Part.firstLineId), { method: 'HEAD' }).then(r => r.ok).catch(() => false); partHasR2.set(pk, has); }
        if (await has) {
          const url = '/api/audio/' + r2Key(r2Part.testId, r2Part.part, r2Part.lineId);
          fetch(url, { priority: 'low' } as RequestInit).catch(() => {}); // warm the HTTP cache so playback starts at once
          return { url, source: 'r2' as Source };
        }
      }
      const u = await aura(text, voice);
      return u ? { url: u, source: 'aura' as Source } : { source: 'browser' as Source };
    })();
    cache.set(k, c);
  }
  return c;
}

let voicesReady: Promise<SpeechSynthesisVoice[]> | null = null;
const systemVoices = () => (voicesReady ??= new Promise(res => {
  const v = speechSynthesis.getVoices(); if (v.length) return res(v);
  speechSynthesis.onvoiceschanged = () => res(speechSynthesis.getVoices());
  setTimeout(() => res(speechSynthesis.getVoices()), 1200);
}));

/** Browser speech fallback, matched to the line's accent where the system has one. */
export async function speak(text: string, voice: string, rate = 1, signal?: AbortSignal) {
  if (!('speechSynthesis' in window)) return;
  const want = VOICES[voice as Voice]?.lang || 'en-GB';
  const vs = await systemVoices();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = vs.find(v => v.lang === want) || vs.find(v => v.lang.startsWith('en')) || null;
  u.lang = want; u.rate = rate;
  return new Promise<void>(res => {
    u.onend = () => res(); u.onerror = () => res();
    signal?.addEventListener('abort', () => { speechSynthesis.cancel(); res(); });
    speechSynthesis.speak(u);
  });
}

/** Play one clip to the end (or until aborted) on the shared element. */
export async function playClip(el: HTMLAudioElement, c: Clip, text: string, voice: string, rate: number, signal: AbortSignal) {
  if (signal.aborted) return;
  if (!c.url) return speak(text, voice, rate, signal);
  el.src = c.url; el.playbackRate = rate; (el as any).preservesPitch = true;
  try { await el.play(); } catch { return speak(text, voice, rate, signal); }
  await new Promise<void>(res => {
    const done = () => { el.removeEventListener('ended', done); el.removeEventListener('error', fail); res(); };
    const fail = () => { el.removeEventListener('ended', done); el.removeEventListener('error', fail); speak(text, voice, rate, signal).then(res); };
    el.addEventListener('ended', done); el.addEventListener('error', fail);
    signal.addEventListener('abort', () => { el.pause(); done(); });
  });
}

export const wait = (ms: number, signal?: AbortSignal) => new Promise<void>(res => { const t = setTimeout(res, ms); signal?.addEventListener('abort', () => { clearTimeout(t); res(); }); });

/** Quick one-off: say a word or sentence (pronunciation lab, drills). */
export async function say(text: string, voice: Voice = 'pandora', rate = 1) {
  const c = await clip(text, voice);
  const el = new Audio();
  const ctl = new AbortController();
  await playClip(el, c, text, voice, rate, ctl.signal);
}
