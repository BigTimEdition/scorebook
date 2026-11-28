/** Small, fast, stable string hash (FNV-1a, 32-bit). */
export function hashString(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** A Rough.js seed for this key. Rough.js treats 0 as "random", so never return 0. */
export function roughSeed(key: string): number {
  return (hashString(key) % 2_147_483_646) + 1;
}

/**
 * Stable "laid on the page" tilt for a card: ±0.5–1.5°, never flat.
 * Same id gives the same tilt on every render and every visit.
 */
export function stableTilt(key: string): number {
  const h = hashString(`tilt:${key}`);
  const magnitude = 0.5 + (h % 1000) / 1000; // 0.5 .. 1.5
  return h & 1 ? magnitude : -magnitude;
}

/** Stable yes/no for a key, true roughly `chance` of the time. */
export function stableChance(key: string, chance: number): boolean {
  return hashString(`chance:${key}`) % 1000 < chance * 1000;
}
