// Score text boxes (Display Mode's whole-round entry).
import { MAX_SCORE } from './logic';

const MAX_DIGITS = String(MAX_SCORE).length;

/**
 * Keep only digits, plus a leading minus when negatives are allowed.
 * Accepts "-" or the typographic "−". Drops leading zeros, caps at 7 digits.
 */
export function sanitizeScoreText(raw: string, allowNegative: boolean): string {
  const negative = allowNegative && /^\s*[-−]/.test(raw);
  const digits = raw
    .replace(/\D/g, '')
    .replace(/^0+(?=\d)/, '')
    .slice(0, MAX_DIGITS);
  return negative ? `-${digits}` : digits;
}

/** "" or "-" → null (blank); "-0" → 0. */
export function parseScoreText(text: string): number | null {
  const digits = text.replace('-', '');
  if (!digits) return null;
  const n = Number.parseInt(digits, 10);
  return text.startsWith('-') && n !== 0 ? -n : n;
}
