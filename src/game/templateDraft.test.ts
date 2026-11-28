import { describe, expect, it } from 'vitest';
import type { Template } from '../db/types';
import {
  addIncrement,
  draftFromTemplate,
  fieldsFromDraft,
  MAX_INCREMENTS,
  newDraft,
  parseTarget,
  sameDraft,
  validateDraft,
} from './templateDraft';

const style = { paper: 'graph', ink: 'pencil', font: 'kalam' } as const;

describe('parseTarget', () => {
  it('treats blank as "no target"', () => {
    expect(parseTarget('')).toBeUndefined();
    expect(parseTarget('   ')).toBeUndefined();
  });

  it('accepts whole numbers, with or without thousands separators', () => {
    expect(parseTarget('500')).toBe(500);
    expect(parseTarget('10,000')).toBe(10_000);
  });

  it('rejects zero, negatives, decimals, words and huge numbers', () => {
    for (const bad of ['0', '-5', '2.5', 'ten', '99999999']) expect(parseTarget(bad)).toBe('invalid');
  });
});

describe('validateDraft', () => {
  it('needs a name', () => {
    expect(validateDraft(newDraft(style)).name).toBeDefined();
    expect(validateDraft({ ...newDraft(style), name: '  Uno ' }).name).toBeUndefined();
  });

  it('flags a bad target', () => {
    expect(validateDraft({ ...newDraft(style), name: 'Uno', targetText: 'abc' }).target).toBeDefined();
  });
});

describe('fieldsFromDraft', () => {
  it('cleans the name and turns the target text into a number', () => {
    const fields = fieldsFromDraft({ ...newDraft(style), name: '  Family   Rummy ', targetText: '500' });
    expect(fields.name).toBe('Family Rummy');
    expect(fields.targetScore).toBe(500);
  });

  it('leaves the target off when blank', () => {
    expect(fieldsFromDraft({ ...newDraft(style), name: 'X' }).targetScore).toBeUndefined();
  });
});

describe('draftFromTemplate', () => {
  it('round-trips a template, with an optional name suffix for copies', () => {
    const t: Template = {
      id: 't',
      name: 'Hearts',
      winCondition: 'low',
      targetScore: 100,
      increments: [1, 13],
      allowNegative: false,
      style: { paper: 'legal-yellow', ink: 'black-pen', font: 'caveat' },
      isBuiltIn: true,
      createdAt: 0,
      updatedAt: 0,
    };
    const draft = draftFromTemplate(t, ' (copy)');
    expect(draft.name).toBe('Hearts (copy)');
    expect(draft.targetText).toBe('100');
    expect(fieldsFromDraft(draftFromTemplate(t))).toEqual({
      name: 'Hearts',
      winCondition: 'low',
      targetScore: 100,
      increments: [1, 13],
      allowNegative: false,
      style: t.style,
    });
  });
});

describe('addIncrement', () => {
  it('adds, sorts and de-duplicates', () => {
    expect(addIncrement([5, 10], '1')).toEqual([1, 5, 10]);
    expect(addIncrement([5], '+25')).toEqual([5, 25]);
    expect(typeof addIncrement([5], '5')).toBe('string');
  });

  it('rejects bad values and too many buttons', () => {
    expect(typeof addIncrement([], '0')).toBe('string');
    expect(typeof addIncrement([], 'x')).toBe('string');
    expect(typeof addIncrement([1, 2, 3, 4].slice(0, MAX_INCREMENTS), '9')).toBe('string');
  });
});

describe('sameDraft', () => {
  it('ignores spacing differences in the name and target', () => {
    const a = { ...newDraft(style), name: 'Uno', targetText: '500' };
    expect(sameDraft(a, { ...a, name: ' Uno  ', targetText: ' 500 ' })).toBe(true);
    expect(sameDraft(a, { ...a, allowNegative: true })).toBe(false);
  });
});
