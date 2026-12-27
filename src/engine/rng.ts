/**
 * Deterministic seeded PRNG (Mulberry32) so identical seeds and decisions
 * always produce byte-for-byte identical economic outcomes.
 */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function combineSeed(baseSeed: number, salt: string | number): number {
  const s = typeof salt === 'number' ? salt : hashString(salt);
  return ((baseSeed >>> 0) ^ Math.imul(s + 0x9e3779b9, 0x85ebca6b)) >>> 0;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
