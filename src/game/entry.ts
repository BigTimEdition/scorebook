// Number-pad state for the score entry sheet.
//
// `fresh` means "the sheet just opened on this cell": the first digit typed
// replaces the existing value (like a selected field) instead of appending.
import { clampScore, MAX_SCORE } from './logic';

export interface Entry {
  digits: string;
  negative: boolean;
  fresh: boolean;
}

const MAX_DIGITS = String(MAX_SCORE).length;

export function entryFromValue(value: number | null, fresh = true): Entry {
  if (value === null) return { digits: '', negative: false, fresh };
  return { digits: String(Math.abs(value)), negative: value < 0, fresh };
}

export function entryValue(entry: Entry): number | null {
  if (!entry.digits) return null;
  const n = Number.parseInt(entry.digits, 10);
  if (n === 0) return 0; // never -0
  return entry.negative ? -n : n;
}

/** What the sheet shows: "45", "−45", "−" (sign chosen, no digits yet) or "". */
export function entryDisplay(entry: Entry): string {
  return `${entry.negative ? '−' : ''}${entry.digits}`;
}

export function pressDigit(entry: Entry, digit: string): Entry {
  if (!/^\d$/.test(digit)) return entry;
  if (entry.fresh) return { digits: digit, negative: false, fresh: false };
  const base = entry.digits === '0' ? '' : entry.digits;
  if (base.length >= MAX_DIGITS) return entry;
  return { ...entry, digits: base + digit, fresh: false };
}

/** Remove the last digit; with no digits left, remove the sign. "−5" → "−" → "". */
export function pressBackspace(entry: Entry): Entry {
  if (!entry.digits) return { digits: '', negative: false, fresh: false };
  return { ...entry, digits: entry.digits.slice(0, -1), fresh: false };
}

export function pressClear(): Entry {
  return { digits: '', negative: false, fresh: false };
}

export function toggleSign(entry: Entry): Entry {
  return { ...entry, negative: !entry.negative, fresh: false };
}

/** Add a quick-tap increment (+5, −10…) to the current value. Blank counts as 0. */
export function applyIncrement(entry: Entry, delta: number, allowNegative: boolean): Entry {
  const next = clampScore((entryValue(entry) ?? 0) + delta, allowNegative);
  return entryFromValue(next, false);
}
