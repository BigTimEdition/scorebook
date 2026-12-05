// Data model. See SPEC.md §2.
// Timestamps are epoch milliseconds (Date.now()).

export type WinCondition = 'high' | 'low';

export type PaperStyle =
  | 'lined'
  | 'graph'
  | 'dot'
  | 'legal-yellow'
  | 'kraft'
  | 'blank'
  | 'index-card';

export type InkStyle = 'pencil' | 'blue-pen' | 'black-pen' | 'red-pen' | 'marker';

export type FontStyle =
  | 'patrick-hand'
  | 'caveat'
  | 'kalam'
  | 'gochi-hand'
  | 'architects-daughter';

export interface CardStyle {
  paper: PaperStyle;
  ink: InkStyle;
  font: FontStyle;
}

/** The rules and style for a kind of game. Home cards are templates. */
export interface Template {
  id: string;
  name: string;
  winCondition: WinCondition;
  /** Game ends when someone reaches or passes this. */
  targetScore?: number;
  /** Quick-tap buttons, e.g. [1, 5, 10]. */
  increments: number[];
  allowNegative: boolean;
  style: CardStyle;
  /** Link to the official rules. Empty string: the player removed it. */
  rulesUrl?: string;
  /** How this table plays it differently, in the player's own words. */
  houseRules?: string;
  isBuiltIn: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Saved roster entry, so records and stats follow a person across games. */
export interface Player {
  id: string;
  name: string;
  color?: string;
  createdAt: number;
}

export interface Round {
  number: number;
  /** Keyed by player id. `null` means "not entered yet". */
  scores: Record<string, number | null>;
  note?: string;
}

export type GameStatus = 'active' | 'finished';

/** One actual play session, started from a template. */
export interface Game {
  id: string;
  templateId: string;
  /** Rules copied at start, so later template edits don't rewrite history. */
  templateSnapshot: Template;
  /** Column order. */
  playerIds: string[];
  rounds: Round[];
  status: GameStatus;
  /** Set when finished. An array to allow ties. */
  winnerIds?: string[];
  startedAt: number;
  updatedAt: number;
  finishedAt?: number;
  /** Easter-egg drawing under the leaderboard (see DoodlePad). */
  doodle?: DoodleStroke[];
}

/**
 * One pen stroke as flat [x0, y0, x1, y1, …], both divided by the drawing
 * area's width, so the doodle keeps its shape on any screen.
 */
export type DoodleStroke = number[];

/**
 * A free-text record ("Went out on the first hand").
 * Named MiscRecord so it doesn't shadow TypeScript's built-in Record<K, V>.
 */
export interface MiscRecord {
  id: string;
  templateId: string;
  playerId: string;
  gameId?: string;
  text: string;
  createdAt: number;
}

/** App-wide settings, stored as a single row. */
export interface AppSettings {
  /** Style used when building a new template. */
  defaultStyle: CardStyle;
  /** When the last backup was exported, for the gentle reminder. */
  lastExportAt?: number;
  /** "Later" on the backup reminder hides it until this time. */
  backupReminderSnoozedUntil?: number;
}
