import { describe, expect, it } from 'vitest';
import { createRng, hashSeed, randInt, shuffle } from '../src/utils/prng.js';

describe('prng utilities', () => {
  it('produces identical sequences for identical seeds', () => {
    const a = createRng('homeschool-42');
    const b = createRng('homeschool-42');
    const seqA = Array.from({ length: 12 }, () => a());
    const seqB = Array.from({ length: 12 }, () => b());
    expect(seqA).toEqual(seqB);
  });

  it('produces divergent sequences for different seeds', () => {
    const a = createRng('seed-1');
    const b = createRng('seed-2');
    expect(hashSeed('seed-1')).not.toBe(hashSeed('seed-2'));
    const seqA = Array.from({ length: 8 }, () => a());
    const seqB = Array.from({ length: 8 }, () => b());
    expect(seqA).not.toEqual(seqB);
  });

  it('keeps randInt within inclusive bounds', () => {
    const rng = createRng('bounds');
    for (let i = 0; i < 200; i += 1) {
      const val = randInt(rng, 3, 9);
      expect(val).toBeGreaterThanOrEqual(3);
      expect(val).toBeLessThanOrEqual(9);
      expect(Number.isInteger(val)).toBe(true);
    }
  });

  it('shuffles without mutating or dropping elements', () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const rng = createRng('shuffle-test');
    const output = shuffle(rng, input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(output).toHaveLength(input.length);
    expect([...output].sort((x, y) => x - y)).toEqual(input);
  });
});
