import { describe, expect, it } from 'vitest';
import { BUILT_IN_IDS, builtInUpgrades, createBuiltInTemplates, isBuiltInModified } from './builtins';
import type { Template } from './types';

describe('built-in cards', () => {
  it('ships Skull King, Hand and Foot and Mexican Train with rule links', () => {
    const all = createBuiltInTemplates(0);
    for (const name of ['Skull King', 'Hand and Foot', 'Mexican Train']) {
      const card = all.find((t) => t.name === name);
      expect(card?.rulesUrl).toMatch(/^https:\/\//);
    }
    expect(all.find((t) => t.name === 'Skull King')?.allowNegative).toBe(true);
    expect(all.find((t) => t.name === 'Mexican Train')?.winCondition).toBe('low');
    expect(all.every((t) => !isBuiltInModified(t))).toBe(true);
  });

  it('upgrades an older database: adds new cards, fills missing links, keeps removed ones', () => {
    const old = createBuiltInTemplates(0).map((t): Template => ({ ...t, rulesUrl: undefined }));
    const existing = BUILT_IN_IDS.map((id) => old.find((t) => t.id === id && !id.includes('skull') && !id.includes('train') && !id.includes('foot')));
    // The player removed the Hearts link on purpose.
    const hearts = existing.find((t) => t?.id === 'builtin-hearts');
    if (hearts) hearts.rulesUrl = '';
    const { add, links } = builtInUpgrades(existing, 100);
    expect(add.map((t) => t.id)).toEqual(['builtin-skull-king', 'builtin-hand-and-foot', 'builtin-mexican-train']);
    expect(links.some((l) => l.id === 'builtin-rummy')).toBe(true);
    expect(links.some((l) => l.id === 'builtin-hearts')).toBe(false);
    expect(links.some((l) => l.id === 'builtin-generic-high')).toBe(false);
  });

  it('counts a changed rule link as an edit, but not house rules', () => {
    const rummy = createBuiltInTemplates(0).find((t) => t.id === 'builtin-rummy')!;
    expect(isBuiltInModified({ ...rummy, houseRules: 'Aces high or low' })).toBe(false);
    expect(isBuiltInModified({ ...rummy, rulesUrl: 'https://example.com/rummy' })).toBe(true);
  });
});
