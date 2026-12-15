// Question schema shared by Reading and Listening, plus the grader.
import { matches, type WordLimit } from './bands';

export type QType =
  // Reading (11 official types; MCQ has single and multi variants)
  | 'mcq' | 'mcq_multi' | 'tfng' | 'ynng' | 'matching_info' | 'matching_headings' | 'matching_features'
  | 'sentence_endings' | 'sentence_completion' | 'summary_completion' | 'diagram_label' | 'short_answer'
  // Listening-only names (mcq, mcq_multi, sentence_completion, short_answer are shared)
  | 'matching' | 'map_label' | 'form_completion';

export const QTYPE_NAMES: Record<QType, string> = {
  mcq: 'Multiple choice', mcq_multi: 'Multiple choice (choose two)', tfng: 'True / False / Not Given', ynng: 'Yes / No / Not Given',
  matching_info: 'Matching information', matching_headings: 'Matching headings', matching_features: 'Matching features',
  sentence_endings: 'Matching sentence endings', sentence_completion: 'Sentence completion', summary_completion: 'Summary, note, table and flow-chart completion',
  diagram_label: 'Diagram label completion', short_answer: 'Short-answer questions',
  matching: 'Matching', map_label: 'Plan, map and diagram labelling', form_completion: 'Form, note, table and flow-chart completion',
};
/** Typed-answer types (everything else is chosen from letters or fixed words). */
export const TYPED: QType[] = ['sentence_completion', 'summary_completion', 'diagram_label', 'short_answer', 'form_completion'];

export type Option = { key: string; text: string };
export type Item = {
  n: number;                 // question number, 1..40
  prompt: string;            // statement, question stem, sentence start, or gap label (completion: may be '')
  answer: string[];          // accepted answers: letters ('C'), 'TRUE'/'NOT GIVEN', or typed variants
  evidenceQuote: string;     // verbatim text from the passage/script that decides the answer
  explanation: string;       // why this is the answer, and why the tempting distractor is wrong
};
export type Diagram = { viewBox: string; svg: string; labels: { n?: number; key?: string; x: number; y: number }[]; caption?: string };
export type Group = {
  id: string;
  type: QType;
  instructions: string;
  options?: Option[];        // letters to choose from (mcq per-item options go in itemOptions)
  itemOptions?: Record<string, Option[]>; // mcq: options per question number
  pick?: number;             // mcq_multi: how many letters to choose (2 or 3)
  limit?: WordLimit;         // typed answers
  template?: string;         // summary/notes/flow text with gaps written [[n]]; lines starting '## ' are headings, '- ' bullets, '-> ' flow steps
  table?: { head: string[]; rows: string[][] }; // table completion, cells may contain [[n]]
  diagram?: Diagram;
  title?: string;            // e.g. summary title
  items: Item[];
};

export type Answers = Record<number, string | string[]>;
export type Marked = { n: number; correct: boolean; given: string; expected: string; type: QType; groupId: string };

const letterSet = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []).map(x => String(x).trim().toUpperCase());

/** Mark every question in the groups. mcq_multi gives one mark per correct letter, in question order. */
export function mark(groups: Group[], ans: Answers): Marked[] {
  const out: Marked[] = [];
  for (const g of groups) {
    if (g.type === 'mcq_multi') {
      const key = new Set(g.items.flatMap(i => i.answer.map(a => a.toUpperCase())));
      const picked = letterSet(ans[g.items[0].n]).slice(0, g.pick || g.items.length);
      const hits = picked.filter(p => key.has(p)).length;
      g.items.forEach((it, k) => out.push({ n: it.n, correct: k < hits, given: picked.join(', '), expected: [...key].join(', '), type: g.type, groupId: g.id }));
      continue;
    }
    for (const it of g.items) {
      const given = ans[it.n];
      const gs = Array.isArray(given) ? given.join(', ') : String(given ?? '');
      const correct = TYPED.includes(g.type)
        ? matches(gs, it.answer, g.limit)
        : !!gs && it.answer.some(a => a.trim().toUpperCase() === gs.trim().toUpperCase());
      out.push({ n: it.n, correct, given: gs, expected: it.answer[0], type: g.type, groupId: g.id });
    }
  }
  return out.sort((a, b) => a.n - b.n);
}

/** Per-type tallies, worst first: tags for weak-spot tracking. */
export function byType(marked: Marked[]) {
  const t: Record<string, { right: number; total: number }> = {};
  for (const m of marked) { const x = (t[m.type] ??= { right: 0, total: 0 }); x.total++; if (m.correct) x.right++; }
  return Object.entries(t).map(([tag, v]) => ({ tag, ...v, rate: v.right / v.total })).sort((a, b) => a.rate - b.rate);
}

export const questionCount = (groups: Group[]) => groups.reduce((a, g) => a + g.items.length, 0);
export const gapIds = (s: string) => [...s.matchAll(/\[\[(\d+)\]\]/g)].map(m => Number(m[1]));

// ---- Reading ----
export type Paragraph = { label?: string; text: string };
export type Passage = { id: string; title: string; subtitle?: string; paragraphs: Paragraph[]; groups: Group[] };
export type ReadingTest = { id: string; title: string; blurb: string; passages: Passage[] };
export const passageText = (p: Passage) => p.paragraphs.map(x => x.text).join('\n\n');

// ---- Listening ----
export type Voice = 'hyperion' | 'draco' | 'pandora' | 'arcas' | 'asteria';
export const VOICES: Record<Voice, { accent: 'AU' | 'UK' | 'US'; sex: 'm' | 'f'; lang: string }> = {
  hyperion: { accent: 'AU', sex: 'm', lang: 'en-AU' }, draco: { accent: 'UK', sex: 'm', lang: 'en-GB' }, pandora: { accent: 'UK', sex: 'f', lang: 'en-GB' },
  arcas: { accent: 'US', sex: 'm', lang: 'en-US' }, asteria: { accent: 'US', sex: 'f', lang: 'en-US' },
};
export type Speaker = { id: string; name: string; voice: Voice };
export type Line = { id: string; speaker: string; text: string; pauseAfter?: number };
export type ListeningPart = {
  n: 1 | 2 | 3 | 4; title: string; context: string; speakers: Speaker[];
  prepSeconds: number;       // reading time before the part starts
  script: Line[]; groups: Group[];
};
export type ListeningTest = { id: string; title: string; blurb: string; parts: ListeningPart[] };
export const scriptText = (p: ListeningPart) => p.script.map(l => l.text).join(' ');
