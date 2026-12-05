// The Build a Card form (SPEC.md §3.2): editable draft, validation, and
// conversion to/from a saved Template.
import type { CardStyle, Template, WinCondition } from '../db/types';
import { MAX_SCORE } from './logic';

export const MAX_NAME_LENGTH = 32;
/** Quick-tap buttons per card. More won't fit the entry sheet nicely. */
export const MAX_INCREMENTS = 4;
export const DEFAULT_INCREMENTS = [1, 5, 10];
export const MAX_HOUSE_RULES_LENGTH = 2000;

export interface TemplateDraft {
  name: string;
  winCondition: WinCondition;
  /** Raw text of the optional target score ("" = none). */
  targetText: string;
  increments: number[];
  allowNegative: boolean;
  style: CardStyle;
  /** Raw text of the rule book link ("" = none). */
  rulesUrl: string;
  houseRules: string;
}

export interface DraftErrors {
  name?: string;
  target?: string;
  rulesUrl?: string;
}

/** The fields a draft fills in on a Template. */
export type TemplateFields = Pick<
  Template,
  'name' | 'winCondition' | 'targetScore' | 'increments' | 'allowNegative' | 'style' | 'rulesUrl' | 'houseRules'
>;

export function newDraft(style: CardStyle): TemplateDraft {
  return {
    name: '',
    winCondition: 'high',
    targetText: '',
    increments: [...DEFAULT_INCREMENTS],
    allowNegative: false,
    style: { ...style },
    rulesUrl: '',
    houseRules: '',
  };
}

export function draftFromTemplate(template: Template, nameSuffix = ''): TemplateDraft {
  return {
    name: (template.name + nameSuffix).slice(0, MAX_NAME_LENGTH),
    winCondition: template.winCondition,
    targetText: template.targetScore ? String(template.targetScore) : '',
    increments: [...template.increments],
    allowNegative: template.allowNegative,
    style: { ...template.style },
    rulesUrl: template.rulesUrl ?? '',
    houseRules: template.houseRules ?? '',
  };
}

export function cleanTemplateName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

/** "" → undefined (no target). Anything else must be a whole number 1…MAX_SCORE. */
export function parseTarget(text: string): number | undefined | 'invalid' {
  const trimmed = text.trim().replace(/[,\s]/g, '');
  if (!trimmed) return undefined;
  if (!/^\d+$/.test(trimmed)) return 'invalid';
  const n = Number.parseInt(trimmed, 10);
  return n >= 1 && n <= MAX_SCORE ? n : 'invalid';
}

/**
 * "" → "" (no link). A bare address like pagat.com/rummy gets https:// added.
 * Anything that isn't an http(s) web address is 'invalid'.
 */
export function parseRulesUrl(text: string): string | 'invalid' {
  const trimmed = text.trim();
  if (!trimmed) return '';
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return 'invalid';
    if (!url.hostname.includes('.')) return 'invalid';
    return url.href;
  } catch {
    return 'invalid';
  }
}

export function validateDraft(draft: TemplateDraft): DraftErrors {
  const errors: DraftErrors = {};
  if (!cleanTemplateName(draft.name)) errors.name = 'Give the card a name.';
  if (parseTarget(draft.targetText) === 'invalid') {
    errors.target = `Use a whole number from 1 to ${MAX_SCORE.toLocaleString()}, or leave it blank.`;
  }
  if (parseRulesUrl(draft.rulesUrl) === 'invalid') {
    errors.rulesUrl = 'That doesn’t look like a web address. Paste the whole link, like https://www.pagat.com/…';
  }
  return errors;
}

export function isDraftValid(draft: TemplateDraft): boolean {
  return Object.keys(validateDraft(draft)).length === 0;
}

function rulesUrlOrEmpty(text: string): string {
  const url = parseRulesUrl(text);
  return url === 'invalid' ? '' : url;
}

export function fieldsFromDraft(draft: TemplateDraft): TemplateFields {
  const target = parseTarget(draft.targetText);
  return {
    name: cleanTemplateName(draft.name).slice(0, MAX_NAME_LENGTH),
    winCondition: draft.winCondition,
    targetScore: typeof target === 'number' ? target : undefined,
    increments: [...draft.increments],
    allowNegative: draft.allowNegative,
    style: { ...draft.style },
    rulesUrl: rulesUrlOrEmpty(draft.rulesUrl),
    houseRules: draft.houseRules.trim().slice(0, MAX_HOUSE_RULES_LENGTH),
  };
}

/**
 * Add a quick-tap value. Returns the new list, or a reason it can't be added.
 * The list stays sorted and free of duplicates.
 */
export function addIncrement(list: number[], text: string): number[] | string {
  const trimmed = text.trim().replace(/[,\s+]/g, '');
  if (!/^\d+$/.test(trimmed)) return 'Use a whole number, like 5.';
  const n = Number.parseInt(trimmed, 10);
  if (n < 1 || n > MAX_SCORE) return `Use a number from 1 to ${MAX_SCORE.toLocaleString()}.`;
  if (list.includes(n)) return `+${n} is already there.`;
  if (list.length >= MAX_INCREMENTS) return `Up to ${MAX_INCREMENTS} quick buttons.`;
  return [...list, n].sort((a, b) => a - b);
}

/** True when two drafts would save the same template (used to spot unsaved changes). */
export function sameDraft(a: TemplateDraft, b: TemplateDraft): boolean {
  return JSON.stringify(fieldsFromDraftLoose(a)) === JSON.stringify(fieldsFromDraftLoose(b));
}

function fieldsFromDraftLoose(d: TemplateDraft) {
  return {
    ...d,
    name: cleanTemplateName(d.name),
    targetText: d.targetText.trim(),
    rulesUrl: d.rulesUrl.trim(),
    houseRules: d.houseRules.trim(),
  };
}
