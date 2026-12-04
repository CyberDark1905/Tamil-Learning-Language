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

describe('settings take effect', () => {
  it('lowering the daily goal counts today right away if XP already reaches it', async () => {
    const { refreshTodayGoal, getStreakInfo } = await import('../src/db/progress');
    const { saveSettings } = await import('../src/db/db');
    const { dayKey } = await import('../src/lib/day');
    const today = dayKey();
    await db.days.put({ date: today, xp: 40, newLearned: 4, reviews: 0, goalMet: false });
    await saveSettings({ dailyGoal: 60 });
    await refreshTodayGoal(today);
    expect((await db.days.get(today))!.goalMet).toBe(false);
    await saveSettings({ dailyGoal: 30 });
    await refreshTodayGoal(today);
    expect((await db.days.get(today))!.goalMet).toBe(true);
    expect((await getStreakInfo(today)).streak).toBe(1);
  });
});
