import { describe, expect, it } from 'vitest';
import { createDefaultState, generateMathProblems } from '../src/generators/mathDrill.js';

describe('mathDrill generator', () => {
  it('generates the exact requested number of problems deterministically', () => {
    const state = { ...createDefaultState(), count: 30, seed: 'abc123' };
    const first = generateMathProblems(state);
    const second = generateMathProblems(state);
    expect(first).toHaveLength(30);
    expect(first).toEqual(second);
  });

  it('enforces non-negative subtraction answers when noNegatives is true', () => {
    const state = {
      ...createDefaultState(),
      operation: 'sub',
      min: 0,
      max: 25,
      count: 60,
      noNegatives: true,
      seed: 'sub-check'
    };
    const problems = generateMathProblems(state);
    for (const p of problems) {
      expect(p.a).toBeGreaterThanOrEqual(p.b);
      expect(p.answer).toBe(p.a - p.b);
      expect(p.answer).toBeGreaterThanOrEqual(0);
    }
  });

  it('produces exact whole-number division with no divide-by-zero even when min is 0', () => {
    const state = {
      ...createDefaultState(),
      operation: 'div',
      min: 0,
      max: 10,
      count: 50,
      seed: 'div-zero-safe'
    };
    const problems = generateMathProblems(state);
    for (const p of problems) {
      expect(p.b).toBeGreaterThanOrEqual(1);
      expect(p.a % p.b).toBe(0);
      expect(p.answer).toBe(p.a / p.b);
      expect(Number.isInteger(p.answer)).toBe(true);
    }
  });

  it('filters mixed operations according to mixedOps flags', () => {
    const state = {
      ...createDefaultState(),
      operation: 'mixed',
      mixedOps: { add: true, sub: false, mul: true, div: false },
      count: 40,
      seed: 'mixed-filter'
    };
    const problems = generateMathProblems(state);
    const opsUsed = new Set(problems.map((p) => p.op));
    expect(opsUsed.has('sub')).toBe(false);
    expect(opsUsed.has('div')).toBe(false);
    for (const op of opsUsed) {
      expect(['add', 'mul']).toContain(op);
    }
  });
});
