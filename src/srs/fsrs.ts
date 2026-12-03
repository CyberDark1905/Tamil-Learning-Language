import { createEmptyCard, fsrs, generatorParameters, Rating, type Card, type Grade } from 'ts-fsrs';

export { Rating };
export type { Card, Grade };

// Day-based scheduling (no minute-level learning steps): this is a once-a-day app, and
// same-session repetition of missed items is handled by the session queue instead.
const scheduler = fsrs(generatorParameters({ enable_fuzz: true, request_retention: 0.9, enable_short_term: false }));

export function newCard(now: Date): Card {
  return createEmptyCard(now);
}

/** Apply a grade and return the updated card (with its next due date). */
export function grade(card: Card, rating: Grade, now: Date): Card {
  return scheduler.next(card, now, rating).card;
}

export function isDue(card: Card, by: Date): boolean {
  return new Date(card.due).getTime() <= by.getTime();
}
