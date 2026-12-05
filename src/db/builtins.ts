import type { CardStyle, Template, WinCondition } from './types';

interface BuiltInDef {
  /** Stable id, so later app versions can find and upgrade built-ins. */
  id: string;
  name: string;
  winCondition: WinCondition;
  targetScore?: number;
  increments: number[];
  allowNegative?: boolean;
  style: CardStyle;
  /**
   * The official rules: the publisher's own where there is one, otherwise
   * Pagat (card and domino games) or Wikipedia. Checked 2026-12-05.
   */
  rulesUrl?: string;
}

/** Starter set from SPEC.md §3.1, in display order. Newer additions go at the end. */
const BUILT_INS: BuiltInDef[] = [
  {
    id: 'builtin-generic-high',
    name: 'Generic (high)',
    winCondition: 'high',
    increments: [1, 5, 10],
    style: { paper: 'lined', ink: 'blue-pen', font: 'patrick-hand' },
  },
  {
    id: 'builtin-generic-low',
    name: 'Generic (low)',
    winCondition: 'low',
    increments: [1, 5, 10],
    style: { paper: 'graph', ink: 'pencil', font: 'patrick-hand' },
  },
  {
    id: 'builtin-phase-10',
    name: 'Phase 10',
    winCondition: 'low',
    increments: [5, 10, 25],
    style: { paper: 'index-card', ink: 'red-pen', font: 'kalam' },
    rulesUrl:
      'https://service.mattel.com/instruction-sheets/files/FFY05%20Phase%2010%20%5BEnglish_French_German_Italian_Dutch%5D%20%5B5LD%5D.PDF',
  },
  {
    id: 'builtin-hearts',
    name: 'Hearts',
    winCondition: 'low',
    targetScore: 100,
    increments: [1, 13],
    style: { paper: 'legal-yellow', ink: 'black-pen', font: 'caveat' },
    rulesUrl: 'https://www.pagat.com/reverse/hearts.html',
  },
  {
    id: 'builtin-golf',
    name: 'Golf (cards)',
    winCondition: 'low',
    increments: [1, 5],
    style: { paper: 'dot', ink: 'blue-pen', font: 'architects-daughter' },
    rulesUrl: 'https://www.pagat.com/draw/golf.html',
  },
  {
    id: 'builtin-five-crowns',
    name: 'Five Crowns',
    winCondition: 'low',
    increments: [1, 5, 10],
    style: { paper: 'kraft', ink: 'black-pen', font: 'gochi-hand' },
    rulesUrl: 'https://www.playmonster.com/wp-content/uploads/2019/09/5Crowns_RULES.pdf',
  },
  {
    id: 'builtin-farkle',
    name: 'Farkle',
    winCondition: 'high',
    targetScore: 10_000,
    increments: [50, 100, 500],
    style: { paper: 'graph', ink: 'marker', font: 'kalam' },
    rulesUrl: 'https://en.wikipedia.org/wiki/Farkle',
  },
  {
    id: 'builtin-rummy',
    name: 'Rummy',
    winCondition: 'high',
    targetScore: 500,
    increments: [5, 10],
    style: { paper: 'legal-yellow', ink: 'blue-pen', font: 'caveat' },
    rulesUrl: 'https://www.pagat.com/rummy/rummy.html',
  },
  {
    id: 'builtin-cribbage',
    name: 'Cribbage',
    winCondition: 'high',
    targetScore: 121,
    increments: [1, 2, 5],
    style: { paper: 'index-card', ink: 'pencil', font: 'architects-daughter' },
    rulesUrl: 'https://www.pagat.com/adders/crib6.html',
  },
  {
    // Ten rounds of bidding; a missed bid costs points.
    id: 'builtin-skull-king',
    name: 'Skull King',
    winCondition: 'high',
    increments: [10, 20, 30],
    allowNegative: true,
    style: { paper: 'kraft', ink: 'marker', font: 'caveat' },
    rulesUrl: 'https://www.grandpabecksgames.com/pages/skull-king',
  },
  {
    // Cards left in hand count against you, so a round can go negative.
    id: 'builtin-hand-and-foot',
    name: 'Hand and Foot',
    winCondition: 'high',
    increments: [5, 10, 100],
    allowNegative: true,
    style: { paper: 'lined', ink: 'red-pen', font: 'kalam' },
    rulesUrl: 'https://www.pagat.com/rummy/handfoot.html',
  },
  {
    // Thirteen rounds (double-12 down to double-blank); pips left are your score.
    id: 'builtin-mexican-train',
    name: 'Mexican Train',
    winCondition: 'low',
    increments: [1, 5, 10],
    style: { paper: 'dot', ink: 'black-pen', font: 'patrick-hand' },
    rulesUrl: 'https://www.pagat.com/domino/train.html',
  },
];

/** The original rules and style of a built-in, or undefined for other ids. */
export function builtInOriginal(id: string): BuiltInDef | undefined {
  return BUILT_INS.find((b) => b.id === id);
}

/**
 * True when a built-in card has been edited away from how it shipped.
 * House rules don't count: they're the table's own notes, not the card's rules.
 */
export function isBuiltInModified(template: Template): boolean {
  const original = builtInOriginal(template.id);
  if (!template.isBuiltIn || !original) return false;
  return (
    template.name !== original.name ||
    template.winCondition !== original.winCondition ||
    (template.targetScore ?? null) !== (original.targetScore ?? null) ||
    template.allowNegative !== (original.allowNegative ?? false) ||
    template.increments.join(',') !== original.increments.join(',') ||
    template.style.paper !== original.style.paper ||
    template.style.ink !== original.style.ink ||
    template.style.font !== original.style.font ||
    (template.rulesUrl ?? '') !== (original.rulesUrl ?? '')
  );
}

/** A built-in's fields as it shipped, ready to save over an edited copy. */
export function originalFields(def: BuiltInDef) {
  return {
    name: def.name,
    winCondition: def.winCondition,
    targetScore: def.targetScore,
    increments: [...def.increments],
    allowNegative: def.allowNegative ?? false,
    style: { ...def.style },
    rulesUrl: def.rulesUrl ?? '',
  };
}

function toTemplate(def: BuiltInDef, createdAt: number): Template {
  return { id: def.id, ...originalFields(def), isBuiltIn: true, createdAt, updatedAt: createdAt };
}

/**
 * Built-in templates ready to insert. `createdAt` steps by 1 ms so that
 * sorting by createdAt keeps the spec's order, with user-made cards after.
 */
export function createBuiltInTemplates(now = Date.now()): Template[] {
  return BUILT_INS.map((def, index) => toTemplate(def, now + index));
}

/**
 * What an existing database needs so it matches this app version's built-ins:
 * cards added since it was created, and rule links for older built-ins that
 * never had one. A link the player removed ('') is left alone.
 */
export function builtInUpgrades(
  existing: (Template | undefined)[],
  now = Date.now(),
): { add: Template[]; links: { id: string; rulesUrl: string }[] } {
  const add: Template[] = [];
  const links: { id: string; rulesUrl: string }[] = [];
  BUILT_INS.forEach((def, index) => {
    const here = existing[index];
    if (!here) add.push(toTemplate(def, now + index));
    else if (here.rulesUrl === undefined && def.rulesUrl) links.push({ id: def.id, rulesUrl: def.rulesUrl });
  });
  return { add, links };
}

export const BUILT_IN_IDS = BUILT_INS.map((b) => b.id);
