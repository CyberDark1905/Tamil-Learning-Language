import { describe, expect, it } from 'vitest';
import { addDays, computeStreak, dayKey, longestStreak } from '../src/lib/day';

describe('dayKey (Malaysia time)', () => {
  it('rolls over at midnight UTC+8, not UTC', () => {
    expect(dayKey(new Date('2026-12-03T15:59:00Z'))).toBe('2026-12-03'); // 23:59 MYT
    expect(dayKey(new Date('2026-12-03T16:00:00Z'))).toBe('2026-12-04'); // 00:00 MYT
  });
  it('addDays crosses month/year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('streaks', () => {
  const s = (...d: string[]) => new Set(d);
  it('counts consecutive days ending today', () => {
    expect(computeStreak(s('2026-12-01', '2026-12-02', '2026-12-03'), '2026-12-03')).toBe(3);
  });
  it('stays alive when today is not done yet', () => {
    expect(computeStreak(s('2026-12-01', '2026-12-02'), '2026-12-03')).toBe(2);
  });
  it('breaks after a missed day', () => {
    expect(computeStreak(s('2026-12-01'), '2026-12-03')).toBe(0);
  });
  it('a frozen day bridges the gap without adding to the count', () => {
    expect(computeStreak(s('2026-12-01', '2026-12-03'), '2026-12-03', s('2026-12-02'))).toBe(2);
  });
  it('longest streak', () => {
    expect(longestStreak(s('2026-11-01', '2026-11-02', '2026-11-03', '2026-11-10'))).toBe(3);
  });
});
