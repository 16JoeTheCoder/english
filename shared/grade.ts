import { task1, task2, t1Prompt, t2Prompt } from './content';

// Short and firm on purpose: long, anxious prompts made reasoning models loop over the JSON shape.
export const SYSTEM = `You are a strict, experienced examiner for IELTS-style Academic Writing. Mark against the public band descriptors. Decide once and move on: do not re-check the format, re-count paragraphs or reconsider a band.

Marking
- Four criteria, whole bands 0 to 9: TR (Task Achievement for Task 1, Task Response for Task 2), CC, LR, GRA. Between two bands, give the lower.
- Penalise under-length (Task 1 under 150 words, Task 2 under 250), off-topic or memorised text, copied prompt wording, a missing overview (Task 1), an unclear position (Task 2) and figures that contradict the data.

Feedback
- 6 to 15 notes, most serious first. "quote" is 3 to 20 words copied exactly from the essay. "issue" is one sentence. "fix" is the corrected wording.
- Up to 3 strengths, exactly 3 top fixes, and rewrite the weakest paragraph (use its P number) one band higher.

Reply with one JSON object only. No markdown fence, no text before or after. Use exactly these keys:
{"bands":{"TR":0,"CC":0,"LR":0,"GRA":0},"criteria":{"TR":{"verdict":"","next_band_needs":""},"CC":{"verdict":"","next_band_needs":""},"LR":{"verdict":"","next_band_needs":""},"GRA":{"verdict":"","next_band_needs":""}},"notes":[{"quote":"","criterion":"GRA","severity":"major","issue":"","fix":""}],"strengths":[{"quote":"","criterion":"LR","why":""}],"top_fixes":["","",""],"rewrite":{"paragraph":1,"text":""}}`;

export const CRITERIA = ['TR', 'CC', 'LR', 'GRA'] as const;
export type Crit = typeof CRITERIA[number];
export type Note = { quote: string; sentence: number; criterion: Crit; severity: 'major' | 'minor'; issue: string; fix: string };
export type Result = {
  task: 'T1' | 'T2'; bands: Record<Crit, number>; band: number;
  criteria: Record<Crit, { verdict: string; next_band_needs: string }>;
  notes: Note[]; strengths: { quote: string; criterion: string; why: string }[];
  top_fixes: string[]; rewrite: { paragraph: number; text: string };
  words: number; short: boolean;
};

export const words = (s: string) => (s.trim().match(/\S+/g) || []).length;
export const sentences = (s: string) => s.trim().split(/(?<=[.!?])\s+/).filter(Boolean);
/** Paragraphs from blank lines; an essay typed with single line breaks falls back to those. */
export function paragraphs(s: string) {
  const t = s.replace(/\r/g, '').trim();
  const by = (re: RegExp) => t.split(re).map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const p = by(/\n\s*\n/);
  return p.length > 1 ? p : by(/\n/);
}
export const roundHalf = (x: number) => Math.floor(x * 2 + 0.5) / 2;

export function findPrompt(task: 'T1' | 'T2', id: string) {
  if (task === 'T1') { const d = task1.find(x => x.id === id); return d && { text: t1Prompt(d), data: d }; }
  const p = task2.find(x => x.id === id); return p && { text: t2Prompt(p), data: null };
}

export function buildUser(task: 'T1' | 'T2', promptId: string, essay: string) {
  const p = findPrompt(task, promptId);
  if (!p) return null;
  const ps = paragraphs(essay), numbered = ps.map((x, i) => `[P${i + 1}] ${x}`).join('\n\n');
  const data = p.data ? `\nData shown to the writer (${p.data.unit}):\n${JSON.stringify({ labels: p.data.labels, series: p.data.series })}\n` : '';
  return `Task: ${task === 'T1' ? 'Task 1' : 'Task 2'}\nPrompt: ${p.text}\n${data}\nWord count: ${words(essay)}\nParagraphs: ${ps.length}\n\nEssay:\n${numbered}`;
}

/** Parse a model reply that should be JSON: strips think blocks and fences, trailing commas,
 * and closes a reply that was cut off mid-object. Returns null when nothing usable is there. */
export function looseJson(raw: string): any {
  let t = raw.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').replace(/```(?:json)?/gi, '');
  const a = t.indexOf('{');
  if (a < 0) return null;
  t = t.slice(a);
  const parse = (x: string) => { try { return JSON.parse(x.replace(/,\s*([}\]])/g, '$1')); } catch { return undefined; } };
  const whole = parse(t.slice(0, t.lastIndexOf('}') + 1));
  if (whole !== undefined) return whole;
  // Cut off mid-reply: drop the unfinished tail item by item and close what is still open.
  for (let i = 0; i < 60 && t.length > 1; i++) {
    const stack: string[] = []; let inStr = false, esc = false;
    for (const ch of t) {
      if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
      if (ch === '"') inStr = true; else if (ch === '{') stack.push('}'); else if (ch === '[') stack.push(']'); else if (ch === '}' || ch === ']') stack.pop();
    }
    const fixed = parse(t + (inStr ? '"' : '') + stack.reverse().join(''));
    if (fixed !== undefined) return fixed;
    t = t.slice(0, t.lastIndexOf(','));
  }
  return null;
}

// Validate a model's raw text: pull out the JSON, drop notes whose quote is not in the essay,
// force bands to whole numbers 0-9, flag short essays. Returns null if unusable.
export function check(raw: string, task: 'T1' | 'T2', essay: string): Result | null {
  const j = looseJson(raw);
  if (!j || typeof j !== 'object' || !j.bands) return null;
  const bands = {} as Record<Crit, number>, jb: Record<string, any> = {};
  for (const [k, v] of Object.entries(j.bands)) jb[k.toUpperCase() === 'TA' ? 'TR' : k.toUpperCase()] = v;
  for (const c of CRITERIA) {
    const v = Math.round(Number(jb[c]));
    if (!Number.isFinite(v)) return null;
    bands[c] = Math.min(9, Math.max(0, v));
  }
  const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
  const flat = norm(essay), sents = sentences(essay);
  const str = (x: any) => (typeof x === 'string' ? x : '');
  const notes: Note[] = (Array.isArray(j.notes) ? j.notes : [])
    .map((n: any) => n && { ...n, criterion: String(n.criterion || '').toUpperCase().replace(/^TA$/, 'TR') })
    .filter((n: any) => n && str(n.quote).length > 2 && flat.includes(norm(n.quote)) && CRITERIA.includes(n.criterion))
    .slice(0, 20)
    .map((n: any) => ({ quote: norm(n.quote), sentence: sents.findIndex(x => norm(x).includes(norm(n.quote))) + 1, criterion: n.criterion, severity: n.severity === 'major' ? 'major' : 'minor', issue: str(n.issue), fix: str(n.fix) }));
  const criteria = {} as Result['criteria'];
  for (const c of CRITERIA) criteria[c] = { verdict: str(j.criteria?.[c]?.verdict), next_band_needs: str(j.criteria?.[c]?.next_band_needs) };
  const w = words(essay);
  return {
    task, bands, band: roundHalf((bands.TR + bands.CC + bands.LR + bands.GRA) / 4), criteria, notes,
    strengths: (Array.isArray(j.strengths) ? j.strengths : []).slice(0, 3).map((s: any) => ({ quote: str(s?.quote), criterion: str(s?.criterion), why: str(s?.why) })),
    top_fixes: (Array.isArray(j.top_fixes) ? j.top_fixes : []).map(str).filter(Boolean).slice(0, 3),
    rewrite: { paragraph: Number(j.rewrite?.paragraph) || 0, text: str(j.rewrite?.text) },
    words: w, short: w < (task === 'T1' ? 150 : 250),
  };
}

export const writingBand = (t1?: number, t2?: number) =>
  t1 != null && t2 != null ? roundHalf((t1 + 2 * t2) / 3) : null;

/** Feedback register by prompt difficulty. Bands always follow the descriptors; only the advice changes. */
export const levelNote = (lv: 1 | 2 | 3) => lv === 1
  ? '\n\nThis is an easier, familiar-topic prompt. Mark it on exactly the same descriptors. Keep feedback plain and concrete, and pick upgrades a Band 5-6 writer can use straight away.'
  : lv === 3 ? '\n\nThis is a demanding prompt on an abstract issue or dense data. Mark it on exactly the same descriptors; do not reward or excuse difficulty. Aim upgrades at Band 7-8 precision: nuance, hedging, exact data comparison.' : '';
