// Validates every Reading and Listening test in content/. Run: node scripts/validate-content.mjs [file...]
// Checks: question numbering 1..40, evidenceQuote verbatim in passage/script, answer keys valid for the type,
// typed answers inside the word limit, gaps in templates match items, voices valid, line ids unique.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const norm = s => String(s).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
const TYPED = ['sentence_completion', 'summary_completion', 'diagram_label', 'short_answer', 'form_completion'];
const LETTER = ['mcq', 'mcq_multi', 'matching_info', 'matching_headings', 'matching_features', 'sentence_endings', 'matching', 'map_label'];
const READING_TYPES = ['mcq', 'mcq_multi', 'tfng', 'ynng', 'matching_info', 'matching_headings', 'matching_features', 'sentence_endings', 'sentence_completion', 'summary_completion', 'diagram_label', 'short_answer'];
const LISTENING_TYPES = ['mcq', 'mcq_multi', 'matching', 'map_label', 'form_completion', 'sentence_completion', 'short_answer'];
const VOICES = ['hyperion', 'draco', 'pandora', 'arcas', 'asteria'];
const isNum = w => /^\d[\d.,:/%]*$/.test(w);
const words = s => (String(s).trim().match(/\S+/g) || []);
function withinLimit(a, l) {
  if (!l) return true;
  const t = words(a), n = t.filter(isNum).length, w = t.length - n;
  return w <= l.words && (l.number ? n <= 1 : n === 0 || w + n <= l.words);
}

function checkGroups(groups, text, where, allowed, errs, paraLabels) {
  const nums = [];
  for (const g of groups) {
    const at = `${where} group ${g.id}`;
    if (!allowed.includes(g.type)) errs.push(`${at}: type "${g.type}" not allowed here`);
    if (!g.instructions) errs.push(`${at}: missing instructions`);
    if (!Array.isArray(g.items) || !g.items.length) { errs.push(`${at}: no items`); continue; }
    const optKeys = new Set((g.options || []).map(o => String(o.key).toUpperCase()));
    if (LETTER.includes(g.type) && g.type !== 'mcq' && !optKeys.size && g.type !== 'matching_info') errs.push(`${at}: needs options`);
    if (g.type === 'matching_info' && !optKeys.size && !paraLabels?.length) errs.push(`${at}: matching_info needs lettered paragraphs or options`);
    if (g.type === 'mcq_multi' && (!g.pick || g.pick !== g.items.length)) errs.push(`${at}: mcq_multi pick must equal item count`);
    if (TYPED.includes(g.type) && !g.limit) errs.push(`${at}: typed group needs a word limit`);
    if (g.template || g.table) {
      const src = (g.template || '') + JSON.stringify(g.table || {});
      const gaps = [...src.matchAll(/\[\[(\d+)\]\]/g)].map(m => +m[1]).sort((a, b) => a - b);
      const ids = g.items.map(i => i.n).sort((a, b) => a - b);
      if (JSON.stringify(gaps) !== JSON.stringify(ids)) errs.push(`${at}: gaps ${gaps} != items ${ids}`);
    }
    if (g.diagram) {
      if (!g.diagram.viewBox || !g.diagram.svg) errs.push(`${at}: diagram needs viewBox and svg`);
      if (/<script|on\w+=|javascript:|<foreignObject/i.test(g.diagram.svg)) errs.push(`${at}: diagram svg has unsafe markup`);
    }
    for (const it of g.items) {
      const q = `${at} Q${it.n}`;
      nums.push(it.n);
      if (!Array.isArray(it.answer) || !it.answer.length || it.answer.some(a => !String(a).trim())) { errs.push(`${q}: empty answer`); continue; }
      if (!it.evidenceQuote || norm(it.evidenceQuote).length < 12) errs.push(`${q}: evidenceQuote missing or under 12 chars`);
      else if (!text.includes(norm(it.evidenceQuote))) errs.push(`${q}: evidenceQuote not found verbatim: "${it.evidenceQuote.slice(0, 80)}"`);
      if (!it.explanation || it.explanation.length < 20) errs.push(`${q}: explanation too short`);
      if (g.type === 'tfng' && !['TRUE', 'FALSE', 'NOT GIVEN'].includes(it.answer[0])) errs.push(`${q}: tfng answer must be TRUE/FALSE/NOT GIVEN`);
      if (g.type === 'ynng' && !['YES', 'NO', 'NOT GIVEN'].includes(it.answer[0])) errs.push(`${q}: ynng answer must be YES/NO/NOT GIVEN`);
      if (g.type === 'mcq') {
        const opts = g.itemOptions?.[it.n] || g.options;
        if (!opts?.length) errs.push(`${q}: mcq needs itemOptions[${it.n}]`);
        else if (!opts.some(o => o.key === it.answer[0])) errs.push(`${q}: answer ${it.answer[0]} not an option`);
      }
      if (LETTER.includes(g.type) && g.type !== 'mcq') {
        const keys = optKeys.size ? optKeys : new Set((paraLabels || []).map(x => x.toUpperCase()));
        for (const a of it.answer) if (!keys.has(String(a).toUpperCase())) errs.push(`${q}: answer ${a} not in options`);
      }
      if (TYPED.includes(g.type)) for (const a of it.answer) if (!withinLimit(a, g.limit)) errs.push(`${q}: answer "${a}" breaks the word limit`);
      if (TYPED.includes(g.type) && g.type !== 'short_answer' && g.type !== 'sentence_completion') {
        // Typed gap answers should come from the source text (Reading) or be heard (Listening): first variant must appear.
        if (!text.toLowerCase().includes(norm(it.answer[0]).toLowerCase())) errs.push(`${q}: answer "${it.answer[0]}" does not appear in the source text`);
      }
    }
  }
  return nums;
}

function contiguous(nums, from, to, where, errs) {
  const s = [...nums].sort((a, b) => a - b);
  const want = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  if (JSON.stringify(s) !== JSON.stringify(want)) errs.push(`${where}: questions ${s.join(',')} should be ${from}..${to} once each`);
}

function reading(t, errs) {
  if (!t.id || !t.title || !Array.isArray(t.passages) || t.passages.length !== 3) { errs.push(`${t.id}: needs id, title, 3 passages`); return; }
  const all = [];
  const types = new Set();
  t.passages.forEach((p, i) => {
    const where = `${t.id} passage ${i + 1}`;
    const text = norm(p.paragraphs.map(x => x.text).join(' '));
    const wc = words(text).length;
    if (wc < 700 || wc > 1000) errs.push(`${where}: ${wc} words (want 750-900)`);
    const labels = p.paragraphs.map(x => x.label).filter(Boolean);
    p.groups.forEach(g => types.add(g.type));
    all.push(...checkGroups(p.groups, text, where, READING_TYPES, errs, labels));
  });
  contiguous(all, 1, 40, t.id, errs);
  return types;
}

function listening(t, errs) {
  if (!t.id || !t.title || !Array.isArray(t.parts) || t.parts.length !== 4) { errs.push(`${t.id}: needs id, title, 4 parts`); return; }
  const all = [];
  const types = new Set();
  t.parts.forEach((p, i) => {
    const where = `${t.id} part ${i + 1}`;
    if (p.n !== i + 1) errs.push(`${where}: n should be ${i + 1}`);
    const sp = new Set(p.speakers.map(s => s.id));
    for (const s of p.speakers) if (!VOICES.includes(s.voice)) errs.push(`${where}: speaker ${s.id} voice "${s.voice}" invalid`);
    const ids = new Set();
    for (const l of p.script) {
      if (ids.has(l.id)) errs.push(`${where}: duplicate line id ${l.id}`); ids.add(l.id);
      if (!sp.has(l.speaker)) errs.push(`${where}: line ${l.id} speaker ${l.speaker} not declared`);
      if (l.text.length > 400) errs.push(`${where}: line ${l.id} over 400 chars (split it for TTS)`);
    }
    const text = norm(p.script.map(l => l.text).join(' '));
    const wc = words(text).length;
    if (wc < 450) errs.push(`${where}: script only ${wc} words (want 550+)`);
    p.groups.forEach(g => types.add(g.type));
    const nums = checkGroups(p.groups, text, where, LISTENING_TYPES, errs);
    contiguous(nums, i * 10 + 1, i * 10 + 10, where, errs);
    all.push(...nums);
  });
  contiguous(all, 1, 40, t.id, errs);
  return types;
}

const args = process.argv.slice(2);
const files = args.length ? args : ['reading', 'listening'].flatMap(d => {
  const dir = join(root, 'content', d);
  return existsSync(dir) ? readdirSync(dir).filter(f => f.endsWith('.json')).map(f => join(dir, f)) : [];
});
let bad = 0;
const seen = { reading: new Set(), listening: new Set() };
for (const f of files) {
  const errs = [];
  let t;
  try { t = JSON.parse(readFileSync(f, 'utf8')); } catch (e) { console.log(`✗ ${f}: invalid JSON: ${e.message}`); bad++; continue; }
  const kind = t.parts ? 'listening' : 'reading';
  const types = kind === 'reading' ? reading(t, errs) : listening(t, errs);
  types?.forEach(x => seen[kind].add(x));
  if (errs.length) { bad++; console.log(`✗ ${f} (${errs.length} problems)`); errs.slice(0, 60).forEach(e => console.log('   ' + e)); }
  else console.log(`✓ ${f}`);
}
if (!args.length) {
  const missR = READING_TYPES.filter(x => !seen.reading.has(x));
  const missL = LISTENING_TYPES.filter(x => !seen.listening.has(x));
  if (seen.reading.size && missR.length) { console.log(`✗ Reading types never used: ${missR.join(', ')}`); bad++; }
  if (seen.listening.size && missL.length) { console.log(`✗ Listening types never used: ${missL.join(', ')}`); bad++; }
}
console.log(bad ? `\n${bad} file(s) failed.` : `\nAll ${files.length} file(s) valid.`);
process.exit(bad ? 1 : 0);
