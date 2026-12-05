import { replacePlayerInGame } from '../game/players';
import type { TemplateFields } from '../game/templateDraft';
import { newId } from '../lib/ids';
import { DEFAULT_STYLE } from '../lib/style';
import { BUILT_IN_IDS, builtInOriginal, builtInUpgrades, originalFields } from './builtins';
import { db } from './db';
import type { AppSettings, Game, MiscRecord, Player, Template } from './types';

/** Save a new user-made card. Returns its id. */
export async function createTemplate(fields: TemplateFields): Promise<string> {
  const now = Date.now();
  const template: Template = { ...fields, id: newId(), isBuiltIn: false, createdAt: now, updatedAt: now };
  await db.templates.add(template);
  return template.id;
}

/**
 * Save edits to an existing card. Games already played keep their own copy
 * of the rules (Game.templateSnapshot), so history isn't rewritten.
 */
export async function updateTemplate(id: string, fields: TemplateFields): Promise<void> {
  const existing = await db.templates.get(id);
  if (!existing) throw new Error('That card no longer exists.');
  // put (not update) so a cleared target score is really removed.
  await db.templates.put({ ...existing, ...fields, targetScore: fields.targetScore, updatedAt: Date.now() });
}

/** Delete a user-made card. Returns it so the deletion can be undone. Built-ins can't be deleted. */
export async function deleteTemplate(id: string): Promise<Template | undefined> {
  const template = await db.templates.get(id);
  if (!template || template.isBuiltIn) return undefined;
  await db.templates.delete(id);
  return template;
}

/** Put a card back exactly as it was (undo for delete, edit or restore). */
export async function putTemplate(template: Template): Promise<void> {
  await db.templates.put(template);
}

/** Reset an edited built-in to how it shipped. Returns the edited version, for undo. */
export async function restoreBuiltIn(id: string): Promise<Template | undefined> {
  const current = await db.templates.get(id);
  const original = builtInOriginal(id);
  if (!current || !original) return undefined;
  // House rules are the table's own notes, so they stay.
  await db.templates.put({ ...current, ...originalFields(original), updatedAt: Date.now() });
  return current;
}

/**
 * Bring an existing database up to this version's built-in cards: add new
 * ones (e.g. Skull King) and give older built-ins their rule book links.
 * Safe to run on every start.
 */
export async function ensureBuiltIns(): Promise<void> {
  await db.transaction('rw', db.templates, async () => {
    const existing = await db.templates.bulkGet(BUILT_IN_IDS);
    const { add, links } = builtInUpgrades(existing);
    if (add.length) await db.templates.bulkAdd(add);
    for (const { id, rulesUrl } of links) await db.templates.update(id, { rulesUrl });
  });
}

/** Save a card's house rules (from the game menu or Home). Empty text clears them. */
export async function setHouseRules(id: string, text: string): Promise<void> {
  await db.templates.update(id, { houseRules: text.trim(), updatedAt: Date.now() });
}

/** Save a card's rule book link. Empty clears it. */
export async function setRulesUrl(id: string, url: string): Promise<void> {
  await db.templates.update(id, { rulesUrl: url, updatedAt: Date.now() });
}

// ---------- Games ----------

export interface DeletedGame {
  game: Game;
  records: MiscRecord[];
}

/** Delete a game and the free-text records made during it. Returns both, for undo. */
export async function deleteGame(id: string): Promise<DeletedGame | null> {
  return db.transaction('rw', db.games, db.records, async () => {
    const game = await db.games.get(id);
    if (!game) return null;
    const records = await db.records.where('gameId').equals(id).toArray();
    await db.records.bulkDelete(records.map((r) => r.id));
    await db.games.delete(id);
    return { game, records };
  });
}

export async function restoreGame({ game, records }: DeletedGame): Promise<void> {
  await db.transaction('rw', db.games, db.records, async () => {
    await db.games.put(game);
    await db.records.bulkPut(records);
  });
}

// ---------- Free-text records ----------

export async function updateRecord(id: string, patch: Pick<MiscRecord, 'playerId' | 'text'>): Promise<void> {
  await db.records.update(id, patch);
}

/** Returns the deleted record, for undo. */
export async function deleteRecord(id: string): Promise<MiscRecord | undefined> {
  const record = await db.records.get(id);
  if (record) await db.records.delete(id);
  return record;
}

export async function putRecord(record: MiscRecord): Promise<void> {
  await db.records.put(record);
}

// ---------- Players (SPEC.md §3.7) ----------

/** Rename a player everywhere (games and records refer to the id). Returns the old version. */
export async function renamePlayer(id: string, name: string): Promise<Player | undefined> {
  const player = await db.players.get(id);
  if (!player) return undefined;
  await db.players.update(id, { name });
  return player;
}

export async function putPlayer(player: Player): Promise<void> {
  await db.players.put(player);
}

/** What a merge changed, so it can be undone. */
export interface MergeUndo {
  player: Player;
  games: Game[];
  records: MiscRecord[];
}

/**
 * Merge a duplicate (`fromId`) into another player (`toId`): their games,
 * wins and records move over and the duplicate is removed. Refuses if the two
 * played in the same game. Game dates are left alone so History keeps its order.
 */
export async function mergePlayers(fromId: string, toId: string): Promise<MergeUndo> {
  return db.transaction('rw', db.players, db.games, db.records, async () => {
    const player = await db.players.get(fromId);
    if (!player || !(await db.players.get(toId))) throw new Error('One of those players no longer exists.');
    const games = await db.games.where('playerIds').equals(fromId).toArray();
    if (games.some((g) => g.playerIds.includes(toId))) {
      throw new Error('They played in the same game, so they can’t be merged.');
    }
    const records = await db.records.where('playerId').equals(fromId).toArray();
    await db.games.bulkPut(games.map((g) => replacePlayerInGame(g, fromId, toId)));
    await db.records.bulkPut(records.map((r) => ({ ...r, playerId: toId })));
    await db.players.delete(fromId);
    return { player, games, records };
  });
}

export async function undoMerge({ player, games, records }: MergeUndo): Promise<void> {
  await db.transaction('rw', db.players, db.games, db.records, async () => {
    await db.players.put(player);
    await db.games.bulkPut(games);
    await db.records.bulkPut(records);
  });
}

export interface DeletedPlayer {
  player: Player;
  records: MiscRecord[];
}

/**
 * Delete a player who isn't in any game (and their records).
 * Players with games must be merged instead, so no game loses a column.
 */
export async function deletePlayer(id: string): Promise<DeletedPlayer | null> {
  return db.transaction('rw', db.players, db.games, db.records, async () => {
    const player = await db.players.get(id);
    if (!player) return null;
    if ((await db.games.where('playerIds').equals(id).count()) > 0) {
      throw new Error('This player is in saved games. Merge them into someone instead.');
    }
    const records = await db.records.where('playerId').equals(id).toArray();
    await db.records.bulkDelete(records.map((r) => r.id));
    await db.players.delete(id);
    return { player, records };
  });
}

export async function restorePlayer({ player, records }: DeletedPlayer): Promise<void> {
  await db.transaction('rw', db.players, db.records, async () => {
    await db.players.put(player);
    await db.records.bulkPut(records);
  });
}

/** Save a free-text record against a player, this game and its template. */
export async function addRecord(game: Game, playerId: string, text: string): Promise<MiscRecord> {
  const record: MiscRecord = {
    id: newId(),
    templateId: game.templateId,
    playerId,
    gameId: game.id,
    text,
    createdAt: Date.now(),
  };
  await db.records.add(record);
  return record;
}

/** A player chosen in the picker. `isNew` ones are added to the roster on start. */
export interface LineupPlayer {
  id: string;
  name: string;
  isNew: boolean;
}

/** Tidy a typed name: trim and collapse runs of spaces. */
export function cleanName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

/**
 * Start a game: save any new names to the roster, then create the game,
 * in one transaction so a failure leaves nothing half-written.
 */
export async function startGame(template: Template, lineup: LineupPlayer[]): Promise<string> {
  return db.transaction('rw', db.players, db.games, async () => {
    const now = Date.now();
    const newPlayers: Player[] = lineup
      .filter((p) => p.isNew)
      .map((p) => ({ id: p.id, name: p.name, createdAt: now }));
    if (newPlayers.length > 0) await db.players.bulkAdd(newPlayers);
    return createGame(template, lineup.map((p) => p.id));
  });
}

/** Start a fresh game from a template. Returns the new game's id. */
export async function createGame(template: Template, playerIds: string[]): Promise<string> {
  const now = Date.now();
  const game: Game = {
    id: newId(),
    templateId: template.id,
    // Deep copy so later edits to the template can't rewrite this game.
    templateSnapshot: structuredClone(template),
    playerIds: [...playerIds],
    rounds: [],
    status: 'active',
    startedAt: now,
    updatedAt: now,
  };
  await db.games.add(game);
  return game.id;
}

const DEFAULT_SETTINGS: AppSettings = { defaultStyle: DEFAULT_STYLE };

export async function getSettings(): Promise<AppSettings> {
  const row = await db.settings.get('app');
  return { ...DEFAULT_SETTINGS, ...row?.value };
}

export async function updateSettings(patch: Partial<AppSettings>): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const current = await getSettings();
    await db.settings.put({ key: 'app', value: { ...current, ...patch } });
  });
}

/**
 * Ask the browser not to evict our data under storage pressure.
 * Chrome usually grants this for installed PWAs. A backup export is still
 * the real safety net (SPEC.md §3.7).
 */
export async function requestPersistentStorage(): Promise<boolean> {
  if (!navigator.storage?.persist) return false;
  try {
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
