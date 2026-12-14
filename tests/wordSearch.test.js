import { describe, expect, it } from 'vitest';
import { generateWordSearch, parseWordList } from '../src/generators/wordSearch.js';

describe('wordSearch generator', () => {
  it('is deterministic for a given seed and fills every cell', () => {
    const opts = {
      words: 'PLANET\nCOMET\nORBIT\nGALAXY\nSTAR',
      gridSize: 12,
      difficulty: 'medium',
      seed: 'space-1'
    };
    const a = generateWordSearch(opts);
    const b = generateWordSearch(opts);

    expect(a).toEqual(b);
    expect(a.grid).toHaveLength(12);
    for (const row of a.grid) {
      expect(row).toHaveLength(12);
      for (const cell of row) {
        expect(cell).toMatch(/^[A-Z]$/);
      }
    }
  });

  it('verifies every placed word matches grid cells along its vector', () => {
    const result = generateWordSearch({
      words: 'EARTH, MARS, VENUS, JUPITER, SATURN, NEPTUNE',
      gridSize: 14,
      difficulty: 'hard',
      seed: 'planets-99'
    });

    expect(result.placed.length).toBeGreaterThanOrEqual(5);
    for (const item of result.placed) {
      for (let i = 0; i < item.word.length; i += 1) {
        const r = item.row + i * item.dr;
        const c = item.col + i * item.dc;
        expect(result.grid[r][c]).toBe(item.word[i]);
      }
    }
  });

  it('reports words longer than gridSize as unplaced without crashing', () => {
    const parsed = parseWordList('CAT\nCONSTELLATION\nDOG');
    const result = generateWordSearch({
      words: parsed,
      gridSize: 8,
      difficulty: 'easy',
      seed: 'too-long'
    });

    expect(result.unplaced.map((w) => w.clean)).toContain('CONSTELLATION');
    expect(result.placed.map((w) => w.word)).toContain('CAT');
    expect(result.placed.map((w) => w.word)).toContain('DOG');
  });
});
