// Lazy content loaders: each test is its own chunk, fetched when opened.
import type { ReadingTest, ListeningTest } from '../../shared/exam';

const R = import.meta.glob<{ default: ReadingTest }>('../../content/reading/*.json');
const L = import.meta.glob<{ default: ListeningTest }>('../../content/listening/*.json');
const idOf = (p: string) => p.split('/').pop()!.replace('.json', '');

export const readingIds = Object.keys(R).map(idOf).sort();
export const listeningIds = Object.keys(L).map(idOf).sort();
export const loadReading = async (id: string) => { const k = Object.keys(R).find(p => idOf(p) === id); return k ? (await R[k]()).default : null; };
export const loadListening = async (id: string) => { const k = Object.keys(L).find(p => idOf(p) === id); return k ? (await L[k]()).default : null; };
export const loadAllReading = () => Promise.all(readingIds.map(loadReading)).then(x => x.filter(Boolean) as ReadingTest[]);
export const loadAllListening = () => Promise.all(listeningIds.map(loadListening)).then(x => x.filter(Boolean) as ListeningTest[]);
