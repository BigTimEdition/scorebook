import type { CardStyle, FontStyle, InkStyle, PaperStyle } from '../db/types';

/** Ink colors from SPEC.md §4. */
export const INK_COLORS: Record<InkStyle, string> = {
  pencil: '#4a4a4a',
  'blue-pen': '#1f3a93',
  'black-pen': '#1a1a1a',
  'red-pen': '#c0392b',
  marker: '#2d2d2d',
};

/** Rough.js stroke width per ink. Marker draws thicker lines. */
export const INK_STROKE: Record<InkStyle, number> = {
  pencil: 1.3,
  'blue-pen': 1.5,
  'black-pen': 1.5,
  'red-pen': 1.5,
  marker: 3,
};

export const FONT_FAMILIES: Record<FontStyle, string> = {
  'patrick-hand': "'Patrick Hand', cursive",
  caveat: "'Caveat', cursive",
  kalam: "'Kalam', cursive",
  'gochi-hand': "'Gochi Hand', cursive",
  'architects-daughter': "'Architects Daughter', cursive",
};

export const PAPER_OPTIONS: { value: PaperStyle; label: string }[] = [
  { value: 'lined', label: 'Lined' },
  { value: 'graph', label: 'Graph' },
  { value: 'dot', label: 'Dot grid' },
  { value: 'legal-yellow', label: 'Legal pad' },
  { value: 'kraft', label: 'Kraft' },
  { value: 'index-card', label: 'Index card' },
  { value: 'blank', label: 'Blank' },
];

export const INK_OPTIONS: { value: InkStyle; label: string }[] = [
  { value: 'pencil', label: 'Pencil' },
  { value: 'blue-pen', label: 'Blue pen' },
  { value: 'black-pen', label: 'Black pen' },
  { value: 'red-pen', label: 'Red pen' },
  { value: 'marker', label: 'Marker' },
];

export const FONT_OPTIONS: { value: FontStyle; label: string }[] = [
  { value: 'patrick-hand', label: 'Patrick Hand' },
  { value: 'caveat', label: 'Caveat' },
  { value: 'kalam', label: 'Kalam' },
  { value: 'gochi-hand', label: 'Gochi Hand' },
  { value: 'architects-daughter', label: 'Architects Daughter' },
];

export const DEFAULT_STYLE: CardStyle = {
  paper: 'lined',
  ink: 'blue-pen',
  font: 'patrick-hand',
};

/** CSS classes that apply a card style (see styles/paper.css). */
export function styleClasses(style: CardStyle): string {
  return `paper paper-${style.paper} ink-${style.ink} font-${style.font}`;
}
