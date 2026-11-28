import { describe, expect, it } from 'vitest';
import {
  applyIncrement,
  entryDisplay,
  entryFromValue,
  entryValue,
  pressBackspace,
  pressClear,
  pressDigit,
  toggleSign,
} from './entry';

describe('number pad entry', () => {
  it('replaces the existing value on the first digit, then appends', () => {
    let e = entryFromValue(40);
    e = pressDigit(e, '5');
    expect(entryValue(e)).toBe(5);
    e = pressDigit(e, '2');
    expect(entryValue(e)).toBe(52);
  });

  it('the first digit also drops a negative sign from the old value', () => {
    expect(entryValue(pressDigit(entryFromValue(-40), '5'))).toBe(5);
  });

  it('± before typing gives a negative number', () => {
    let e = toggleSign(entryFromValue(null));
    expect(entryDisplay(e)).toBe('−');
    expect(entryValue(e)).toBeNull();
    e = pressDigit(e, '7');
    expect(entryValue(e)).toBe(-7);
  });

  it('does not build leading zeros or -0', () => {
    let e = pressDigit(entryFromValue(null), '0');
    e = pressDigit(e, '0');
    expect(e.digits).toBe('0');
    e = pressDigit(e, '3');
    expect(e.digits).toBe('3');
    expect(Object.is(entryValue(toggleSign(entryFromValue(0))), -0)).toBe(false);
  });

  it('caps at 7 digits', () => {
    let e = entryFromValue(null);
    for (let i = 0; i < 10; i++) e = pressDigit(e, '9');
    expect(entryValue(e)).toBe(9_999_999);
  });

  it('backspace and clear', () => {
    let e = pressBackspace(entryFromValue(123));
    expect(entryValue(e)).toBe(12);
    e = pressBackspace(pressBackspace(e));
    expect(entryValue(e)).toBeNull();
    expect(entryValue(pressClear())).toBeNull();
  });

  it('backspace removes digits first, then the sign', () => {
    let e = pressDigit(toggleSign(entryFromValue(null)), '5');
    e = pressBackspace(e);
    expect(entryDisplay(e)).toBe('−');
    e = pressBackspace(e);
    expect(entryDisplay(e)).toBe('');
  });

  it('increments add to the current value and respect allowNegative', () => {
    expect(entryValue(applyIncrement(entryFromValue(null), 5, false))).toBe(5);
    expect(entryValue(applyIncrement(entryFromValue(40), -5, false))).toBe(35);
    expect(entryValue(applyIncrement(entryFromValue(3), -5, false))).toBe(0);
    expect(entryValue(applyIncrement(entryFromValue(3), -5, true))).toBe(-2);
  });

  it('after an increment, digits append rather than replace', () => {
    const e = pressDigit(applyIncrement(entryFromValue(null), 5, false), '0');
    expect(entryValue(e)).toBe(50);
  });
});
