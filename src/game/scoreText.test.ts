import { describe, expect, it } from 'vitest';
import { parseScoreText, sanitizeScoreText } from './scoreText';

describe('sanitizeScoreText', () => {
  it('keeps digits only', () => {
    expect(sanitizeScoreText('1a2 3.4', false)).toBe('1234');
  });

  it('keeps a leading minus only when negatives are allowed', () => {
    expect(sanitizeScoreText('-15', true)).toBe('-15');
    expect(sanitizeScoreText('−15', true)).toBe('-15');
    expect(sanitizeScoreText('-15', false)).toBe('15');
    expect(sanitizeScoreText('1-5', true)).toBe('15');
  });

  it('drops leading zeros and caps the length', () => {
    expect(sanitizeScoreText('007', false)).toBe('7');
    expect(sanitizeScoreText('0', false)).toBe('0');
    expect(sanitizeScoreText('123456789', false)).toBe('1234567');
  });
});

describe('parseScoreText', () => {
  it('reads blanks as null and signs correctly', () => {
    expect(parseScoreText('')).toBeNull();
    expect(parseScoreText('-')).toBeNull();
    expect(parseScoreText('42')).toBe(42);
    expect(parseScoreText('-42')).toBe(-42);
    expect(Object.is(parseScoreText('-0'), 0)).toBe(true);
  });
});
