import type { ContentCard, Unit } from '../../content/types';
import type { Card } from '../../srs/fsrs';

export type ExerciseKind = 'recall' | 'choiceEn' | 'choiceTa' | 'tiles';

export type SessionItem =
  | { type: 'intro'; cardId: string }
  | { type: 'exercise'; cardId: string; kind: ExerciseKind; isNew: boolean }
  | { type: 'story'; unitId: string };

export interface BuildInput {
  curriculum: ContentCard[];
  units: Unit[];
  progress: Map<string, Card>;
  dueBy: Date;
  newToday: number; // already introduced today
  newPerDay: number;
  maxReviews?: number;
  storiesRead: string[];
  /** Optional second track (Tamil script letters) with its own daily allowance. */
  scriptTrack?: { cards: ContentCard[]; newToday: number; perDay: number };
  rand?: () => number;
}

export const isMultiWord = (c: ContentCard) => c.tamilRoman.replace(/[?!.,]/g, '').trim().split(/\s+/).length >= 2;

function pickKind(card: ContentCard, rand: () => number, isNew: boolean): ExerciseKind {
  // New cards get recognition first (easier); reviews mostly get production (stronger memory).
  const pool: ExerciseKind[] = isNew ? ['choiceEn', 'choiceTa'] : ['recall', 'recall', 'choiceTa', 'choiceEn'];
  if (isMultiWord(card) && card.kind !== 'letter') pool.push('tiles', 'tiles');
  return pool[Math.floor(rand() * pool.length)];
}

export function buildSession(input: BuildInput): SessionItem[] {
  const rand = input.rand ?? Math.random;
  const script = input.scriptTrack;
  const byId = new Map([...input.curriculum, ...(script?.cards ?? [])].map((c) => [c.id, c]));

  const due = [...input.progress.entries()]
    .filter(([, c]) => new Date(c.due).getTime() <= input.dueBy.getTime())
    .sort((a, b) => new Date(a[1].due).getTime() - new Date(b[1].due).getTime())
    .slice(0, input.maxReviews ?? 30)
    .filter(([id]) => byId.has(id));

  const reviews: SessionItem[] = due.map(([id]) => ({
    type: 'exercise',
    cardId: id,
    kind: pickKind(byId.get(id)!, rand, false),
    isNew: false,
  }));

  const slots = Math.max(0, input.newPerDay - input.newToday);
  const freshMain = input.curriculum.filter((c) => !input.progress.has(c.id)).slice(0, slots);
  const freshScript = script
    ? script.cards.filter((c) => !input.progress.has(c.id)).slice(0, Math.max(0, script.perDay - script.newToday))
    : [];
  const fresh = [...freshMain, ...freshScript];

  // Learn in pairs: intro A, intro B, then practise A and B — a short delay strengthens recall.
  const learning: SessionItem[] = [];
  for (let i = 0; i < fresh.length; i += 2) {
    const pair = fresh.slice(i, i + 2);
    pair.forEach((c) => learning.push({ type: 'intro', cardId: c.id }));
    pair.forEach((c) => learning.push({ type: 'exercise', cardId: c.id, kind: pickKind(c, rand, true), isNew: true }));
  }

  // Story unlocks once every card in its unit has been introduced (including today's).
  const known = new Set([...input.progress.keys(), ...fresh.map((c) => c.id)]);
  const stories: SessionItem[] = input.units
    .filter((u) => u.story && !input.storiesRead.includes(u.id) && u.cards.every((c) => known.has(c.id)))
    .map((u) => ({ type: 'story', unitId: u.id }));

  return [...reviews, ...learning, ...stories];
}

/**
 * Same-day revision of the phrases learned today: one mixed exercise each, shuffled.
 * Practice only — answers here don't change the spaced-repetition schedule.
 */
export function buildRevision(cards: ContentCard[], rand: () => number = Math.random): SessionItem[] {
  return shuffle(cards, rand).map((c) => {
    const pool: ExerciseKind[] = ['recall', 'choiceEn', 'choiceTa'];
    if (isMultiWord(c) && c.kind !== 'letter') pool.push('tiles');
    return { type: 'exercise', cardId: c.id, kind: pool[Math.floor(rand() * pool.length)], isNew: false };
  });
}

/** Pick `n` distractors, preferring cards the learner has seen, never the answer itself. */
export function distractors(answer: ContentCard, pool: ContentCard[], n: number, rand: () => number = Math.random): ContentCard[] {
  const candidates = pool.filter((c) => c.id !== answer.id && c.english !== answer.english && c.tamilRoman !== answer.tamilRoman);
  const shuffled = [...candidates].sort(() => rand() - 0.5);
  return shuffled.slice(0, n);
}

export function shuffle<T>(arr: T[], rand: () => number = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
