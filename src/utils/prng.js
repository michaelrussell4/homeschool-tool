/**
 * Seeded pseudorandom number generation utilities (Mulberry32 + FNV-1a).
 */

/**
 * Hash an arbitrary string or number into an unsigned 32-bit integer seed.
 * @param {string | number} seed
 * @returns {number}
 */
export function hashSeed(seed) {
  const str = String(seed ?? '0');
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Create a deterministic PRNG function returning floats in [0, 1).
 * @param {string | number} seed
 * @returns {() => number}
 */
export function createRng(seed) {
  let state = hashSeed(seed) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Return a deterministic integer in [min, max] inclusive.
 * @param {() => number} rng
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function randInt(rng, min, max) {
  const lo = Math.ceil(Math.min(min, max));
  const hi = Math.floor(Math.max(min, max));
  return Math.floor(rng() * (hi - lo + 1)) + lo;
}

/**
 * Return a new array shuffled deterministically using Fisher-Yates.
 * @template T
 * @param {() => number} rng
 * @param {readonly T[]} items
 * @returns {T[]}
 */
export function shuffle(rng, items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Generate a friendly 6-digit numeric seed string.
 * @returns {string}
 */
export function randomSeedString() {
  return String(Math.floor(100000 + Math.random() * 900000));
}
