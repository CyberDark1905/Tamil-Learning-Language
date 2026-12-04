import { db, getSettings, saveSettings, type DayRecord } from './db';
import { isScriptCard } from '../content';
import { addDays, computeStreak, dayKey, longestStreak } from '../lib/day';
import { grade, newCard, type Card, type Grade } from '../srs/fsrs';

export const XP = { newCard: 10, reviewRight: 5, reviewWrong: 2, story: 20 };

async function bumpDay(today: string, patch: { xp: number; newLearned?: number; reviews?: number }) {
  const settings = await getSettings();
  const d: DayRecord = (await db.days.get(today)) ?? { date: today, xp: 0, newLearned: 0, reviews: 0, goalMet: false };
  d.xp += patch.xp;
  d.newLearned += patch.newLearned ?? 0;
  d.reviews += patch.reviews ?? 0;
  const justMet = !d.goalMet && d.xp >= settings.dailyGoal;
  if (justMet) d.goalMet = true;
  await db.days.put(d);
  if (justMet) await maybeGrantFreeze(today);
}

/** Record an answer for a card. New cards get their first FSRS state here. */
export async function recordAnswer(cardId: string, rating: Grade, isNew: boolean, now = new Date()) {
  const today = dayKey(now);
  const existing = await db.progress.get(cardId);
  const base: Card = existing?.srs ?? newCard(now);
  const next = grade(base, rating, now);
  await db.progress.put({ cardId, srs: next, introducedOn: existing?.introducedOn ?? today });
  await db.logs.add({ cardId, rating, at: now });
  const right = rating >= 3;
  await bumpDay(today, {
    xp: isNew ? XP.newCard : right ? XP.reviewRight : XP.reviewWrong,
    newLearned: isNew && !existing ? 1 : 0,
    reviews: isNew ? 0 : 1,
  });
}

export async function markStoryRead(unitId: string, now = new Date()) {
  const s = await getSettings();
  if (s.storiesRead.includes(unitId)) return;
  await saveSettings({ storiesRead: [...s.storiesRead, unitId] });
  await bumpDay(dayKey(now), { xp: XP.story });
}

/** One streak freeze per 7-day streak milestone, holding at most 2. */
async function maybeGrantFreeze(today: string) {
  const { streak } = await getStreakInfo(today);
  const s = await getSettings();
  if (streak > 0 && streak % 7 === 0 && s.lastFreezeGrant !== today && s.freezes < 2) {
    await saveSettings({ freezes: s.freezes + 1, lastFreezeGrant: today });
  }
}

/**
 * Called on app open: if exactly yesterday was missed and a freeze is available,
 * spend it so the streak survives. Returns true if a freeze was used.
 */
export async function applyFreezeIfNeeded(today = dayKey()): Promise<boolean> {
  const s = await getSettings();
  if (s.freezes <= 0) return false;
  const yesterday = addDays(today, -1);
  const before = addDays(today, -2);
  const [y, b] = await Promise.all([db.days.get(yesterday), db.days.get(before)]);
  const keptBefore = b?.goalMet || s.frozenDays.includes(before);
  if (!y?.goalMet && !s.frozenDays.includes(yesterday) && keptBefore) {
    await saveSettings({ freezes: s.freezes - 1, frozenDays: [...s.frozenDays, yesterday] });
    return true;
  }
  return false;
}

export async function getStreakInfo(today = dayKey()) {
  const s = await getSettings();
  const days = await db.days.toArray();
  const goalDays = new Set(days.filter((d) => d.goalMet).map((d) => d.date));
  const frozen = new Set(s.frozenDays);
  return {
    streak: computeStreak(goalDays, today, frozen),
    longest: longestStreak(goalDays),
    goalDays,
    frozen,
  };
}

export async function loadProgressMap(): Promise<Map<string, Card>> {
  const rows = await db.progress.toArray();
  return new Map(rows.map((r) => [r.cardId, r.srs]));
}

/** How many new phrases / script letters were introduced on a given day. */
export async function introducedOn(day: string) {
  const rows = await db.progress.where('introducedOn').equals(day).toArray();
  const ids = rows.map((r) => r.cardId);
  const script = ids.filter(isScriptCard);
  return { ids, main: ids.length - script.length, script: script.length };
}

/** Everything ever learned, grouped by the day it was learned (newest day first, lesson order within a day). */
export async function learnedBatches(order: { id: string }[]): Promise<{ day: string; ids: string[] }[]> {
  const rows = await db.progress.toArray();
  const pos = new Map(order.map((c, i) => [c.id, i]));
  const byDay = new Map<string, string[]>();
  for (const r of rows) {
    if (!pos.has(r.cardId)) continue;
    byDay.set(r.introducedOn, [...(byDay.get(r.introducedOn) ?? []), r.cardId]);
  }
  return [...byDay.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([day, ids]) => ({ day, ids: ids.sort((a, b) => pos.get(a)! - pos.get(b)!) }));
}

/**
 * After the daily goal changes: if today's XP already reaches the new goal, count today
 * toward the streak right away (instead of waiting for the next answer). Never un-counts a day.
 */
export async function refreshTodayGoal(today = dayKey()) {
  const s = await getSettings();
  const d = await db.days.get(today);
  if (d && !d.goalMet && d.xp >= s.dailyGoal) {
    await db.days.put({ ...d, goalMet: true });
    await maybeGrantFreeze(today);
  }
}
