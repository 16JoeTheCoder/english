import { task1, task2, t1Prompt, t2Prompt } from './content';

export const SYSTEM = `You are a senior examiner for IELTS-style Academic Writing with fifteen years of marking experience. You mark strictly against the public band descriptors, and you never raise a score to encourage the writer.

You receive: the task (Task 1 or Task 2), the task prompt, for Task 1 the exact data the writer saw, the essay with every sentence numbered, and its word count.

How you mark:
- Judge four criteria separately: Task Achievement (Task 1) or Task Response (Task 2), Coherence and Cohesion, Lexical Resource, Grammatical Range and Accuracy. Use the key TR for the first criterion in both tasks.
- Find the evidence first, then decide the band. Every band rests on words quoted from the essay.
- A band is reached only when all of its features are present. Between two bands, give the lower.
- Penalise: under-length (Task 1 under 150 words, Task 2 under 250), memorised or off-topic text, copied task wording, a missing overview in Task 1, an unclear position in Task 2, and any figure that does not match the data.
- Never reward length beyond the minimum.

How you give feedback:
- Pin every note to a quote copied character for character from the essay, 3 to 25 words long.
- Each note names one criterion, states the problem in one sentence and gives a corrected version.
- Give 6 to 20 notes, most serious first, and up to 3 strengths.
- End with the three changes that would raise the band most, and rewrite the weakest paragraph one band higher.

Return only JSON with exactly this shape, and no text outside it:
{"task":"T1|T2","bands":{"TR":0,"CC":0,"LR":0,"GRA":0},
 "criteria":{"TR":{"verdict":"","next_band_needs":""},"CC":{...},"LR":{...},"GRA":{...}},
 "notes":[{"quote":"","sentence":1,"criterion":"TR|CC|LR|GRA","severity":"major|minor","issue":"","fix":""}],
 "strengths":[{"quote":"","criterion":"","why":""}],
 "top_fixes":["","",""],
 "rewrite":{"paragraph":1,"text":""}}`;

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
export const roundHalf = (x: number) => Math.floor(x * 2 + 0.5) / 2;

export function findPrompt(task: 'T1' | 'T2', id: string) {
  if (task === 'T1') { const d = task1.find(x => x.id === id); return d && { text: t1Prompt(d), data: d }; }
  const p = task2.find(x => x.id === id); return p && { text: t2Prompt(p), data: null };
}

export function buildUser(task: 'T1' | 'T2', promptId: string, essay: string) {
  const p = findPrompt(task, promptId);
  if (!p) return null;
  const numbered = sentences(essay).map((s, i) => `[${i + 1}] ${s}`).join('\n');
  const data = p.data ? `\nData shown to the writer (${p.data.unit}):\n${JSON.stringify({ labels: p.data.labels, series: p.data.series })}\n` : '';
  return `Task: ${task === 'T1' ? 'Task 1' : 'Task 2'}\nPrompt: ${p.text}\n${data}\nWord count: ${words(essay)}\n\nEssay, numbered by sentence:\n${numbered}`;
}

// Validate a model's raw text: pull out the JSON, drop notes whose quote is not in the essay,
// force bands to whole numbers 0-9, flag short essays. Returns null if unusable.
export function check(raw: string, task: 'T1' | 'T2', essay: string): Result | null {
  raw = raw.replace(/<think>[\s\S]*?<\/think>/g, '');
  const a = raw.indexOf('{'), b = raw.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  let j: any;
  try { j = JSON.parse(raw.slice(a, b + 1)); } catch { return null; }
  if (!j || typeof j !== 'object' || !j.bands) return null;
  const bands = {} as Record<Crit, number>;
  for (const c of CRITERIA) {
    const v = Math.round(Number(j.bands[c]));
    if (!Number.isFinite(v)) return null;
    bands[c] = Math.min(9, Math.max(0, v));
  }
  const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
  const flat = norm(essay);
  const str = (x: any) => (typeof x === 'string' ? x : '');
  const notes: Note[] = (Array.isArray(j.notes) ? j.notes : [])
    .filter((n: any) => n && str(n.quote).length > 2 && flat.includes(norm(n.quote)) && CRITERIA.includes(n.criterion))
    .slice(0, 20)
    .map((n: any) => ({ quote: norm(n.quote), sentence: Number(n.sentence) || 0, criterion: n.criterion, severity: n.severity === 'major' ? 'major' : 'minor', issue: str(n.issue), fix: str(n.fix) }));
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
