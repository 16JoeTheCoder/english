// Band conversion, overall rounding and answer normalisation shared by browser and server.

export const roundHalf = (x: number) => Math.floor(x * 2 + 0.5) / 2; // .25 -> .5, .75 -> next whole

// Raw score floors (out of 40) for each band, Academic Reading and Listening.
const READING: [number, number][] = [[39, 9], [37, 8.5], [35, 8], [33, 7.5], [30, 7], [27, 6.5], [23, 6], [19, 5.5], [15, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [2, 2], [1, 1]];
const LISTENING: [number, number][] = [[39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [26, 6.5], [23, 6], [18, 5.5], [16, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [2, 2], [1, 1]];

export function rawToBand(skill: 'reading' | 'listening', raw: number, max = 40) {
  const scaled = max === 40 ? raw : Math.round((raw / Math.max(1, max)) * 40);
  for (const [floor, band] of skill === 'reading' ? READING : LISTENING) if (scaled >= floor) return band;
  return 0;
}
export const bandTable = (skill: 'reading' | 'listening') => (skill === 'reading' ? READING : LISTENING);

export type SkillKey = 'reading' | 'listening' | 'writing' | 'speaking';
export const SKILLS: SkillKey[] = ['reading', 'listening', 'writing', 'speaking'];

/** Overall band from whatever skills have an estimate. Four skills: official rounding. Fewer: labelled estimate. */
export function overall(b: Partial<Record<SkillKey, number | null | undefined>>) {
  const have = SKILLS.filter(s => typeof b[s] === 'number') as SkillKey[];
  if (!have.length) return { band: null as number | null, count: 0, label: 'No estimate yet' };
  const band = roundHalf(have.reduce((a, s) => a + (b[s] as number), 0) / have.length);
  return { band, count: have.length, label: have.length === 4 ? 'Overall band' : `${have.length}-skill estimate` };
}

export const speakingBand = (fc: number, lr: number, gra: number, p: number) => roundHalf((fc + lr + gra + p) / 4);

/** Rolling estimate: mean of the latest three bands, rounded to the half. */
export const rolling = (bands: number[]) => (bands.length ? roundHalf(bands.slice(0, 3).reduce((a, b) => a + b, 0) / Math.min(3, bands.length)) : null);

/** Next rung above a band, and progress toward it from the rung below (0..1). */
export function rung(band: number | null) {
  if (band == null) return { next: 5.5, progress: 0 };
  const next = Math.min(9, Math.floor(band * 2) / 2 + 0.5);
  return { next, progress: band >= 9 ? 1 : (band - (next - 0.5)) / 0.5 };
}

// ---- Answer normalisation ----
const UKUS: [string, string][] = [
  ['colour', 'color'], ['centre', 'center'], ['programme', 'program'], ['organise', 'organize'], ['organisation', 'organization'],
  ['analyse', 'analyze'], ['behaviour', 'behavior'], ['labour', 'labor'], ['metre', 'meter'], ['litre', 'liter'], ['theatre', 'theater'],
  ['favour', 'favor'], ['honour', 'honor'], ['neighbour', 'neighbor'], ['harbour', 'harbor'], ['defence', 'defense'], ['licence', 'license'],
  ['travelling', 'traveling'], ['travelled', 'traveled'], ['modelling', 'modeling'], ['catalogue', 'catalog'], ['dialogue', 'dialog'],
  ['grey', 'gray'], ['tyre', 'tire'], ['aluminium', 'aluminum'], ['fibre', 'fiber'], ['realise', 'realize'], ['recognise', 'recognize'],
  ['minimise', 'minimize'], ['maximise', 'maximize'], ['prioritise', 'prioritize'], ['optimise', 'optimize'], ['specialise', 'specialize'],
  ['fertiliser', 'fertilizer'], ['enrolment', 'enrollment'], ['jewellery', 'jewelry'], ['practise', 'practice'], ['cheque', 'check'],
  ['mould', 'mold'], ['plough', 'plow'], ['sceptical', 'skeptical'], ['paediatric', 'pediatric'], ['oestrogen', 'estrogen'], ['vapour', 'vapor'],
];
const NUMS: Record<string, string> = {
  zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10',
  eleven: '11', twelve: '12', thirteen: '13', fourteen: '14', fifteen: '15', sixteen: '16', seventeen: '17', eighteen: '18',
  nineteen: '19', twenty: '20', thirty: '30', forty: '40', fifty: '50', sixty: '60', seventy: '70', eighty: '80', ninety: '90',
  hundred: '100', first: '1st', second: '2nd', third: '3rd', fourth: '4th', fifth: '5th',
};
const US2UK = new Map<string, string>();
for (const [uk, us] of UKUS) { US2UK.set(us, uk); US2UK.set(us + 's', uk + 's'); US2UK.set(us + 'd', uk + 'd'); US2UK.set(us + 'ed', uk + 'ed'); }

/** Lower-case, drop punctuation except internal digits' separators, collapse spaces, map US spellings and number words to one form. */
export function normalize(s: string) {
  return String(s || '').toLowerCase()
    .replace(/[‘’]/g, "'").replace(/[“”"]/g, '')
    .replace(/(\d),(\d{3})/g, '$1$2')
    .replace(/[^a-z0-9.%'£$€/: -]/g, ' ')
    .replace(/\s+/g, ' ').trim()
    .replace(/[.]$/, '')
    .split(' ').map(w => NUMS[w] ?? US2UK.get(w) ?? w)
    .filter(w => !['a', 'an', 'the'].includes(w) || false)
    .join(' ');
}

export const countWords = (s: string) => (String(s).trim().match(/[^\s]+/g) || []).filter(w => !/^\d[\d.,:/%]*$/.test(w)).length;
export const countNumbers = (s: string) => (String(s).trim().match(/[^\s]+/g) || []).filter(w => /^\d[\d.,:/%]*$/.test(w)).length;

export type WordLimit = { words: number; number?: boolean };
export const limitText = (l?: WordLimit) => !l ? '' :
  `${l.words === 1 ? 'ONE WORD' : `NO MORE THAN ${['', 'ONE', 'TWO', 'THREE', 'FOUR'][l.words] || l.words} WORDS`}${l.number ? ' AND/OR A NUMBER' : ' ONLY'}`;

/** True when the typed answer fits the limit (words, plus at most one number if allowed). */
export function withinLimit(answer: string, l?: WordLimit) {
  if (!l) return true;
  const w = countWords(answer), n = countNumbers(answer);
  return w <= l.words && (l.number ? n <= 1 : n === 0 || w + n <= l.words);
}

/** Typed answer vs accepted variants. Articles are ignored in comparison, as examiners do for gap fills. */
export function matches(given: string, accepted: string[], limit?: WordLimit) {
  if (!String(given || '').trim() || !withinLimit(given, limit)) return false;
  const g = normalize(given);
  return accepted.some(a => normalize(a) === g);
}
