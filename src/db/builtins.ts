import type { CardStyle, Template, WinCondition } from './types';

interface BuiltInDef {
  /** Stable id, so later app versions can find and upgrade built-ins. */
  id: string;
  name: string;
  winCondition: WinCondition;
  targetScore?: number;
  increments: number[];
  style: CardStyle;
}

/** Starter set from SPEC.md §3.1, in display order. */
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
  },
  {
    id: 'builtin-hearts',
    name: 'Hearts',
    winCondition: 'low',
    targetScore: 100,
    increments: [1, 13],
    style: { paper: 'legal-yellow', ink: 'black-pen', font: 'caveat' },
  },
  {
    id: 'builtin-golf',
    name: 'Golf (cards)',
    winCondition: 'low',
    increments: [1, 5],
    style: { paper: 'dot', ink: 'blue-pen', font: 'architects-daughter' },
  },
  {
    id: 'builtin-five-crowns',
    name: 'Five Crowns',
    winCondition: 'low',
    increments: [1, 5, 10],
    style: { paper: 'kraft', ink: 'black-pen', font: 'gochi-hand' },
  },
  {
    id: 'builtin-farkle',
    name: 'Farkle',
    winCondition: 'high',
    targetScore: 10_000,
    increments: [50, 100, 500],
    style: { paper: 'graph', ink: 'marker', font: 'kalam' },
  },
  {
    id: 'builtin-rummy',
    name: 'Rummy',
    winCondition: 'high',
    targetScore: 500,
    increments: [5, 10],
    style: { paper: 'legal-yellow', ink: 'blue-pen', font: 'caveat' },
  },
  {
    id: 'builtin-cribbage',
    name: 'Cribbage',
    winCondition: 'high',
    targetScore: 121,
    increments: [1, 2, 5],
    style: { paper: 'index-card', ink: 'pencil', font: 'architects-daughter' },
  },
];

/** The original rules and style of a built-in, or undefined for other ids. */
export function builtInOriginal(id: string): BuiltInDef | undefined {
  return BUILT_INS.find((b) => b.id === id);
}

/** True when a built-in card has been edited away from how it shipped. */
export function isBuiltInModified(template: Template): boolean {
  const original = builtInOriginal(template.id);
  if (!template.isBuiltIn || !original) return false;
  return (
    template.name !== original.name ||
    template.winCondition !== original.winCondition ||
    (template.targetScore ?? null) !== (original.targetScore ?? null) ||
    template.allowNegative !== false ||
    template.increments.join(',') !== original.increments.join(',') ||
    template.style.paper !== original.style.paper ||
    template.style.ink !== original.style.ink ||
    template.style.font !== original.style.font
  );
}

/**
 * Built-in templates ready to insert. `createdAt` steps by 1 ms so that
 * sorting by createdAt keeps the spec's order, with user-made cards after.
 */
export function createBuiltInTemplates(now = Date.now()): Template[] {
  return BUILT_INS.map((def, index) => ({
    ...def,
    allowNegative: false,
    isBuiltIn: true,
    createdAt: now + index,
    updatedAt: now + index,
  }));
}
