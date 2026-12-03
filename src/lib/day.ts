/** Days roll over at midnight Malaysia time (UTC+8), regardless of device timezone. */
export const TZ = 'Asia/Kuala_Lumpur';

const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });

/** YYYY-MM-DD in Malaysia time. */
export function dayKey(d: Date = new Date()): string {
  return fmt.format(d);
}

export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

/** End of the given Malaysia day as a Date — used so "due today" includes cards due later today. */
export function endOfDay(key: string): Date {
  return new Date(`${addDays(key, 1)}T00:00:00+08:00`);
}

/**
 * Current streak: consecutive goal-met days ending today, or ending yesterday
 * if today isn't done yet (the streak is still alive until midnight).
 * `frozen` days count as kept without adding to the number.
 */
export function computeStreak(goalDays: Set<string>, today: string, frozen: Set<string> = new Set()): number {
  let cursor = goalDays.has(today) ? today : addDays(today, -1);
  let streak = 0;
  for (;;) {
    if (goalDays.has(cursor)) streak++;
    else if (!frozen.has(cursor)) break;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function longestStreak(goalDays: Set<string>): number {
  const sorted = [...goalDays].sort();
  let best = 0;
  let run = 0;
  let prev = '';
  for (const d of sorted) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}
