import { describe, expect, it } from 'vitest';
import { mirrorRowsForDuplex } from '../src/generators/printableFlashcards.js';
import {
  formatTimeDigital,
  formatTimeWords,
  generateClockProblems
} from '../src/interactive/clockStudio.js';
import { compareSpelling, parseSpellingList } from '../src/interactive/spellingStudio.js';
import { simplifyFraction, sumFractions } from '../src/interactive/mathManipulatives.js';
import { buildNatureQuizQuestion } from '../src/interactive/natureExplorer.js';
import { createRng } from '../src/utils/prng.js';
import plantsData from '../src/data/plants.json';
import birdsData from '../src/data/birds.json';

describe('phase 2 helpers', () => {
  it('mirrors flashcard rows per row for duplex printing, padding trailing slots', () => {
    const mirrored2 = mirrorRowsForDuplex(['A', 'B', 'C', 'D', 'E'], 2);
    expect(mirrored2).toEqual(['B', 'A', 'D', 'C', null, 'E']);

    const mirrored3 = mirrorRowsForDuplex([1, 2, 3, 4], 3);
    expect(mirrored3).toEqual([3, 2, 1, null, null, 4]);
  });

  it('formats analog times and generates deterministic clock drill problems', () => {
    expect(formatTimeDigital(3, 5)).toBe('3:05');
    expect(formatTimeWords(3, 0)).toBe("Three o'clock");
    expect(formatTimeWords(3, 15)).toBe('Quarter past three');
    expect(formatTimeWords(7, 30)).toBe('Half past seven');
    expect(formatTimeWords(12, 45)).toBe('Quarter to one');

    const a = generateClockProblems({ count: 12, stepMinutes: 15, seed: 'clk-1' });
    const b = generateClockProblems({ count: 12, stepMinutes: 15, seed: 'clk-1' });
    expect(a).toEqual(b);
    expect(a).toHaveLength(12);
    for (const item of a) {
      expect([0, 15, 30, 45]).toContain(item.minutes);
    }
  });

  it('parses spelling lists and compares attempts per letter', () => {
    const list = parseSpellingList('apple | Crisp red apple.\nbanana\nAPPLE | dup');
    expect(list).toHaveLength(2);
    expect(list[0].sentence).toBe('Crisp red apple.');
    expect(list[1].sentence).toBe('Spell the word banana.');

    const ok = compareSpelling('science', 'Science');
    expect(ok.isCorrect).toBe(true);

    const bad = compareSpelling('friend', 'freind');
    expect(bad.isCorrect).toBe(false);
    expect(bad.tokens[2].match).toBe(false);
    expect(bad.tokens[3].match).toBe(false);
    expect(bad.tokens[0].match).toBe(true);
  });

  it('simplifies and sums unit fractions accurately', () => {
    expect(simplifyFraction(6, 8)).toEqual({ num: 3, den: 4 });
    expect(sumFractions([2, 4, 4])).toEqual({
      num: 1,
      den: 1,
      text: '1',
      decimal: '1'
    });
    expect(sumFractions([3, 6])).toEqual({
      num: 1,
      den: 2,
      text: '1/2',
      decimal: '0.5'
    });
  });

  it('picks same-category distractors for trees/plants and never repeats consecutively', () => {
    const rng = createRng('nature-quiz-seed');
    const plantById = new Map(plantsData.map((p) => [p.id, p]));

    let prevPlantId = null;
    for (let i = 0; i < 60; i += 1) {
      const round = buildNatureQuizQuestion({
        pool: plantsData,
        previousTargetId: prevPlantId,
        rng
      });
      expect(round.targetId).not.toBe(prevPlantId);
      expect(new Set(round.choiceIds).size).toBe(4);
      expect(round.choiceIds).toContain(round.targetId);

      const targetCategory = plantById.get(round.targetId)?.category;
      const sameCatCount = round.choiceIds.filter(
        (id) => plantById.get(id)?.category === targetCategory
      ).length;
      expect(sameCatCount).toBeGreaterThanOrEqual(3);
      expect(sameCatCount).toBe(4);
      prevPlantId = round.targetId;
    }

    let prevBirdId = null;
    for (let i = 0; i < 60; i += 1) {
      const round = buildNatureQuizQuestion({
        pool: birdsData,
        previousTargetId: prevBirdId,
        rng
      });
      expect(round.targetId).not.toBe(prevBirdId);
      expect(new Set(round.choiceIds).size).toBe(4);
      expect(round.choiceIds).toContain(round.targetId);
      prevBirdId = round.targetId;
    }
  });
});
