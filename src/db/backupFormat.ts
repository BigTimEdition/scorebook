// Backup file format, validation and merge rules (SPEC.md §3.7).
// Pure functions only, so they can be unit-tested without IndexedDB.
import { parseRulesUrl } from '../game/templateDraft';
import { DEFAULT_STYLE, FONT_OPTIONS, INK_OPTIONS, PAPER_OPTIONS } from '../lib/style';
import type { AppSettings, CardStyle, Game, MiscRecord, Player, Round, Template } from './types';

export const BACKUP_FORMAT = 'scorebook-backup';
/** Bump when the file layout changes, and teach parseBackup to read older ones. */
export const BACKUP_VERSION = 1;

export interface BackupData {
  templates: Template[];
  players: Player[];
  games: Game[];
  records: MiscRecord[];
}

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: number;
  data: BackupData;
  settings?: AppSettings;
}

/** A problem with a backup file, worded for the player. */
export class BackupError extends Error {}

export function makeBackup(data: BackupData, settings: AppSettings | undefined, now: number): BackupFile {
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: now, data, settings };
}

/** e.g. scorebook-backup-2026-11-28.json (local date). */
export function backupFileName(time: number): string {
  const d = new Date(time);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `scorebook-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
}

// ---------- Reading a file ----------

type Obj = { [key: string]: unknown };
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function pick<T extends string>(value: unknown, options: { value: T }[], fallback: T): T {
  return options.some((o) => o.value === value) ? (value as T) : fallback;
}

/** Unknown style names (say, from a newer app version) fall back to the default look. */
function readStyle(v: unknown): CardStyle {
  const s = isObj(v) ? v : {};
  return {
    paper: pick(s.paper, PAPER_OPTIONS, DEFAULT_STYLE.paper),
    ink: pick(s.ink, INK_OPTIONS, DEFAULT_STYLE.ink),
    font: pick(s.font, FONT_OPTIONS, DEFAULT_STYLE.font),
  };
}

function readTemplate(v: unknown): Template | null {
  if (!isObj(v) || !isId(v.id) || typeof v.name !== 'string') return null;
  if (v.winCondition !== 'high' && v.winCondition !== 'low') return null;
  if (!Array.isArray(v.increments) || !v.increments.every(isNum)) return null;
  const template: Template = {
    id: v.id,
    name: v.name,
    winCondition: v.winCondition,
    increments: v.increments,
    allowNegative: v.allowNegative === true,
    style: readStyle(v.style),
    isBuiltIn: v.isBuiltIn === true,
    createdAt: isNum(v.createdAt) ? v.createdAt : 0,
    updatedAt: isNum(v.updatedAt) ? v.updatedAt : 0,
  };
  if (isNum(v.targetScore)) template.targetScore = v.targetScore;
  if (typeof v.rulesUrl === 'string') {
    const url = parseRulesUrl(v.rulesUrl);
    template.rulesUrl = url === 'invalid' ? '' : url;
  }
  if (typeof v.houseRules === 'string') template.houseRules = v.houseRules;
  return template;
}

function readPlayer(v: unknown): Player | null {
  if (!isObj(v) || !isId(v.id) || typeof v.name !== 'string' || !v.name.trim()) return null;
  const player: Player = { id: v.id, name: v.name, createdAt: isNum(v.createdAt) ? v.createdAt : 0 };
  if (typeof v.color === 'string') player.color = v.color;
  return player;
}

function readRound(v: unknown, index: number): Round | null {
  if (!isObj(v) || !isObj(v.scores)) return null;
  const scores: Round['scores'] = {};
  for (const [id, score] of Object.entries(v.scores)) {
    if (score !== null && !isNum(score)) return null;
    scores[id] = score;
  }
  const round: Round = { number: isNum(v.number) ? v.number : index + 1, scores };
  if (typeof v.note === 'string') round.note = v.note;
  return round;
}

function readGame(v: unknown): Game | null {
  if (!isObj(v) || !isId(v.id) || !isId(v.templateId)) return null;
  const templateSnapshot = readTemplate(v.templateSnapshot);
  if (!templateSnapshot) return null;
  if (!Array.isArray(v.playerIds) || !v.playerIds.every(isId)) return null;
  if (new Set(v.playerIds).size !== v.playerIds.length) return null;
  if (!Array.isArray(v.rounds)) return null;
  const rounds: Round[] = [];
  for (const [i, r] of v.rounds.entries()) {
    const round = readRound(r, i);
    if (!round) return null;
    rounds.push(round);
  }
  if (v.status !== 'active' && v.status !== 'finished') return null;
  if (!isNum(v.startedAt) || !isNum(v.updatedAt)) return null;
  const game: Game = {
    id: v.id,
    templateId: v.templateId,
    templateSnapshot,
    playerIds: v.playerIds,
    rounds,
    status: v.status,
    startedAt: v.startedAt,
    updatedAt: v.updatedAt,
  };
  if (Array.isArray(v.winnerIds) && v.winnerIds.every(isId)) game.winnerIds = v.winnerIds;
  if (isNum(v.finishedAt)) game.finishedAt = v.finishedAt;
  if (Array.isArray(v.doodle) && v.doodle.every((stroke) => Array.isArray(stroke) && stroke.every(isNum))) {
    game.doodle = v.doodle;
  }
  return game;
}

function readRecord(v: unknown): MiscRecord | null {
  if (!isObj(v) || !isId(v.id) || !isId(v.templateId) || !isId(v.playerId)) return null;
  if (typeof v.text !== 'string') return null;
  const record: MiscRecord = {
    id: v.id,
    templateId: v.templateId,
    playerId: v.playerId,
    text: v.text,
    createdAt: isNum(v.createdAt) ? v.createdAt : 0,
  };
  if (isId(v.gameId)) record.gameId = v.gameId;
  return record;
}

function readSettings(v: unknown): AppSettings | undefined {
  if (!isObj(v)) return undefined;
  const settings: AppSettings = { defaultStyle: readStyle(v.defaultStyle) };
  if (isNum(v.lastExportAt)) settings.lastExportAt = v.lastExportAt;
  if (isNum(v.backupReminderSnoozedUntil)) settings.backupReminderSnoozedUntil = v.backupReminderSnoozedUntil;
  return settings;
}

/** Read every row of one table. One bad row means the file is damaged. */
function readRows<T extends { id: string }>(
  rows: unknown,
  read: (v: unknown) => T | null,
  what: string,
): T[] {
  if (rows === undefined) return [];
  if (!Array.isArray(rows)) throw new BackupError(`This backup looks damaged: its ${what}s can’t be read.`);
  const byId = new Map<string, T>();
  rows.forEach((row, i) => {
    const value = read(row);
    if (!value) throw new BackupError(`This backup looks damaged: ${what} ${i + 1} of ${rows.length} can’t be read.`);
    byId.set(value.id, value);
  });
  return [...byId.values()];
}

/** Check a file's text and turn it into a backup, or throw a BackupError saying why not. */
export function parseBackup(text: string): BackupFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError('That file isn’t a Scorebook backup. Pick a file named like scorebook-backup-….json.');
  }
  if (!isObj(raw) || raw.format !== BACKUP_FORMAT || !isObj(raw.data)) {
    throw new BackupError('That file isn’t a Scorebook backup. Pick a file named like scorebook-backup-….json.');
  }
  if (!isNum(raw.version) || raw.version > BACKUP_VERSION) {
    throw new BackupError('This backup was made by a newer Scorebook. Update the app (close and reopen it), then try again.');
  }
  const data: BackupData = {
    templates: readRows(raw.data.templates, readTemplate, 'card'),
    players: readRows(raw.data.players, readPlayer, 'player'),
    games: readRows(raw.data.games, readGame, 'game'),
    records: readRows(raw.data.records, readRecord, 'record'),
  };
  return {
    format: BACKUP_FORMAT,
    version: raw.version,
    exportedAt: isNum(raw.exportedAt) ? raw.exportedAt : 0,
    data,
    settings: readSettings(raw.settings),
  };
}

// ---------- Merging into what's already here ----------

export interface MergeCounts {
  games: number;
  players: number;
  templates: number;
  records: number;
}

export interface MergePlan {
  /** Rows to write: new ones, plus newer copies of ones already here. */
  put: BackupData;
  added: MergeCounts;
  /** Games and cards already here that the backup has a newer copy of. */
  updated: Pick<MergeCounts, 'games' | 'templates'>;
  /** Backup players who turned out to be someone already here (same name). */
  matchedPlayers: number;
}

const nameKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase();

/** Rewrite player ids in a game (columns, scores, winners). */
function remapGame(game: Game, to: (id: string) => string): Game {
  if (!game.playerIds.some((id) => to(id) !== id)) return game;
  return {
    ...game,
    playerIds: game.playerIds.map(to),
    rounds: game.rounds.map((round) => ({
      ...round,
      scores: Object.fromEntries(Object.entries(round.scores).map(([id, v]) => [to(id), v])),
    })),
    winnerIds: game.winnerIds?.map(to),
  };
}

/**
 * Work out how to add a backup to this device without losing anything:
 * - Rows are matched by id. For games and cards, the newer copy wins.
 *   Players and records already here are kept as they are.
 * - A backup player with the same name as a player here ("Ann" made on the
 *   tablet, "Ann" on the phone) becomes that player, so records follow one
 *   person. Not when that would put one person in two columns of a game.
 */
export function planMerge(local: BackupData, incoming: BackupData): MergePlan {
  const localPlayers = new Map(local.players.map((p) => [p.id, p]));
  const localByName = new Map(local.players.map((p) => [nameKey(p.name), p.id]));

  // incoming player id -> id to use here
  const map = new Map<string, string>();
  for (const p of incoming.players) {
    if (localPlayers.has(p.id)) map.set(p.id, p.id);
    else map.set(p.id, localByName.get(nameKey(p.name)) ?? p.id);
  }

  // Undo matches that would merge two columns of one game.
  let changed = true;
  while (changed) {
    changed = false;
    for (const game of incoming.games) {
      const seen = new Map<string, string>();
      for (const id of game.playerIds) {
        const to = map.get(id) ?? id;
        const other = seen.get(to);
        if (other === undefined) {
          seen.set(to, id);
          continue;
        }
        for (const pid of [id, other]) {
          if ((map.get(pid) ?? pid) !== pid) {
            map.set(pid, pid);
            changed = true;
          }
        }
      }
    }
  }
  const to = (id: string) => map.get(id) ?? id;

  const put: BackupData = { templates: [], players: [], games: [], records: [] };
  const added: MergeCounts = { games: 0, players: 0, templates: 0, records: 0 };
  const updated = { games: 0, templates: 0 };
  let matchedPlayers = 0;

  for (const p of incoming.players) {
    if (localPlayers.has(p.id)) continue;
    if (to(p.id) !== p.id) {
      matchedPlayers++;
      continue;
    }
    put.players.push(p);
    added.players++;
  }

  const localTemplates = new Map(local.templates.map((t) => [t.id, t]));
  for (const t of incoming.templates) {
    const here = localTemplates.get(t.id);
    if (!here) {
      put.templates.push(t);
      added.templates++;
    } else if (t.updatedAt > here.updatedAt) {
      put.templates.push(t);
      updated.templates++;
    }
  }

  const localGames = new Map(local.games.map((g) => [g.id, g]));
  for (const g of incoming.games) {
    const here = localGames.get(g.id);
    if (!here) {
      put.games.push(remapGame(g, to));
      added.games++;
    } else if (g.updatedAt > here.updatedAt) {
      put.games.push(remapGame(g, to));
      updated.games++;
    }
  }

  const localRecords = new Set(local.records.map((r) => r.id));
  for (const r of incoming.records) {
    if (localRecords.has(r.id)) continue;
    put.records.push({ ...r, playerId: to(r.playerId) });
    added.records++;
  }

  return { put, added, updated, matchedPlayers };
}

// ---------- The "time to back up" reminder ----------

const DAY = 24 * 60 * 60 * 1000;
/** Nudge when games have gone this long without a backup. */
export const REMINDER_AFTER_MS = 14 * DAY;
/** "Later" hides the nudge for this long. */
export const REMINDER_SNOOZE_MS = 7 * DAY;

/**
 * Whether Home should suggest a backup.
 * `changedGames` are the games started or edited since the last backup.
 */
export function needsBackupReminder(
  settings: Pick<AppSettings, 'lastExportAt' | 'backupReminderSnoozedUntil'>,
  changedGames: Pick<Game, 'startedAt'>[],
  now: number,
): boolean {
  if (changedGames.length === 0) return false;
  if (now < (settings.backupReminderSnoozedUntil ?? 0)) return false;
  const since = settings.lastExportAt ?? Math.min(...changedGames.map((g) => g.startedAt));
  return now - since >= REMINDER_AFTER_MS;
}
