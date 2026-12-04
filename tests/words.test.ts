import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { db } from '../src/db/db';
import { learnedBatches } from '../src/db/progress';
import { curriculum } from '../src/content';
import { newCard } from '../src/srs/fsrs';

describe('word book', () => {
  it('keeps every learned word, grouped by day (newest first, lesson order within a day)', async () => {
    const srs = newCard(new Date());
    const [a, b, c, d] = curriculum;
    await db.progress.bulkPut([
      { cardId: b.id, srs, introducedOn: '2026-12-01' },
      { cardId: a.id, srs, introducedOn: '2026-12-01' },
      { cardId: d.id, srs, introducedOn: '2026-12-03' },
      { cardId: c.id, srs, introducedOn: '2026-12-03' },
    ]);
    const batches = await learnedBatches(curriculum);
    expect(batches).toEqual([
      { day: '2026-12-03', ids: [c.id, d.id] },
      { day: '2026-12-01', ids: [a.id, b.id] },
    ]);
  });
});
