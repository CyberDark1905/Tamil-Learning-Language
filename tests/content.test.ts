import { describe, expect, it } from 'vitest';
import { curriculum, units } from '../src/content';

describe('curriculum', () => {
  it('loads every unit file in order', () => {
    expect(units.map((u) => u.order)).toEqual(units.map((_, i) => i + 1));
    expect(units[0].id).toBe('u1');
  });
  it('card ids are unique and every card has a pronunciation guide', () => {
    expect(new Set(curriculum.map((c) => c.id)).size).toBe(curriculum.length);
    expect(curriculum.every((c) => c.pronunciation.trim().length > 0)).toBe(true);
  });
  it('every unit has a story', () => {
    expect(units.every((u) => u.story.lines.length >= 4)).toBe(true);
  });
});

describe('example sentences', () => {
  it('every phrase has an example sentence with meaning and usage', () => {
    for (const c of curriculum) {
      expect(c.example?.tamilRoman, c.id).toBeTruthy();
      expect(c.example?.english, c.id).toBeTruthy();
      expect(c.example?.usage, c.id).toBeTruthy();
      expect(/[஀-௿]/.test(c.example!.tamilScript), c.id).toBe(true);
    }
  });
});

describe('script track', () => {
  it('has letter cards, in order, with examples and no stories required', async () => {
    const { scriptUnits, scriptCurriculum, isScriptCard } = await import('../src/content');
    expect(scriptUnits.map((u) => u.order)).toEqual(scriptUnits.map((_, i) => i + 1));
    expect(scriptCurriculum.every((c) => c.kind === 'letter' && isScriptCard(c.id))).toBe(true);
    expect(scriptCurriculum.every((c) => /[஀-௿]/.test(c.tamilScript) && c.example)).toBe(true);
    // letters with the same sound must be told apart by their label (e.g. the three n's)
    expect(new Set(scriptCurriculum.map((c) => c.tamilRoman)).size).toBe(scriptCurriculum.length);
  });
  it('A2 units follow A1', () => {
    expect(units.filter((u) => u.stage === 'A2').map((u) => u.order)).toEqual([13, 14, 15, 16, 17]);
  });
});
