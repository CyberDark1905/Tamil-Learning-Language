import { describe, expect, it } from 'vitest';
import { buildSession } from '../src/features/session/buildSession';
import { curriculum, units } from '../src/content';
import { grade, newCard, Rating, type Card } from '../src/srs/fsrs';

const now = new Date('2026-12-03T02:00:00Z');
const base = { curriculum, units, dueBy: now, storiesRead: [] as string[], rand: () => 0.3 };

describe('buildSession', () => {
  it('day one: only new cards, in curriculum order, capped by newPerDay', () => {
    const items = buildSession({ ...base, progress: new Map(), newToday: 0, newPerDay: 6 });
    const intros = items.filter((i) => i.type === 'intro');
    expect(intros.map((i) => i.cardId)).toEqual(curriculum.slice(0, 6).map((c) => c.id));
    expect(items.filter((i) => i.type === 'exercise')).toHaveLength(6);
    expect(items.some((i) => i.type === 'story')).toBe(false);
  });

  it('no new cards once the daily limit is used (forces coming back tomorrow)', () => {
    const items = buildSession({ ...base, progress: new Map(), newToday: 6, newPerDay: 6 });
    expect(items).toHaveLength(0);
  });

  it('due reviews come first, not-yet-due cards are skipped', () => {
    const due: Card = { ...newCard(now), due: new Date('2026-12-02T00:00:00Z') };
    const later = grade(newCard(now), Rating.Easy, now); // due days from now
    const progress = new Map([[curriculum[0].id, due], [curriculum[1].id, later]]);
    const items = buildSession({ ...base, progress, newToday: 0, newPerDay: 2 });
    expect(items[0]).toMatchObject({ type: 'exercise', cardId: curriculum[0].id, isNew: false });
    expect(items.filter((i) => i.cardId === curriculum[1].id)).toHaveLength(0);
  });

  it('story unlocks when every card of the unit has been introduced', () => {
    const later = grade(newCard(now), Rating.Easy, now);
    const progress = new Map(units[0].cards.map((c) => [c.id, later]));
    const items = buildSession({ ...base, progress, newToday: 0, newPerDay: 0 });
    expect(items).toEqual([{ type: 'story', unitId: units[0].id }]);
  });
});

describe('FSRS scheduling', () => {
  it('Again schedules sooner than Good, Good sooner than Easy', () => {
    const c = newCard(now);
    const t = (r: typeof Rating.Again) => new Date(grade(c, r, now).due).getTime();
    expect(t(Rating.Again)).toBeLessThan(t(Rating.Good));
    expect(t(Rating.Good)).toBeLessThan(t(Rating.Easy));
  });
});

describe('buildRevision', () => {
  it('quizzes every phrase learned today exactly once', async () => {
    const { buildRevision } = await import('../src/features/session/buildSession');
    const today = curriculum.slice(0, 6);
    const items = buildRevision(today, () => 0.4);
    expect(items.map((i) => i.cardId).sort()).toEqual(today.map((c) => c.id).sort());
    expect(items.every((i) => i.type === 'exercise')).toBe(true);
  });
});

describe('script track + keep learning', () => {
  it('adds script letters with their own daily allowance', async () => {
    const { scriptCurriculum } = await import('../src/content');
    const items = buildSession({ ...base, progress: new Map(), newToday: 6, newPerDay: 6,
      scriptTrack: { cards: scriptCurriculum, newToday: 0, perDay: 4 } });
    const intros = items.filter((i) => i.type === 'intro').map((i) => i.cardId);
    expect(intros).toEqual(scriptCurriculum.slice(0, 4).map((c) => c.id));
  });
  it('a fresh allowance (keep learning) continues where the learner left off', () => {
    const later = grade(newCard(now), Rating.Easy, now);
    const progress = new Map(curriculum.slice(0, 6).map((c) => [c.id, later]));
    const items = buildSession({ ...base, progress, newToday: 0, newPerDay: 6 });
    expect(items.filter((i) => i.type === 'intro').map((i) => i.cardId)).toEqual(curriculum.slice(6, 12).map((c) => c.id));
  });
  it('script cards never get sentence tiles', async () => {
    const { scriptCurriculum } = await import('../src/content');
    const { buildRevision } = await import('../src/features/session/buildSession');
    expect(buildRevision(scriptCurriculum, () => 0.99).some((i) => i.type === 'exercise' && i.kind === 'tiles')).toBe(false);
  });
});
