import Dexie, { type EntityTable } from 'dexie';
import { createBuiltInTemplates } from './builtins';
import type { AppSettings, Game, MiscRecord, Player, Template } from './types';

/** Key-value row for app settings. Only one key ('app') for now. */
export interface SettingsRow {
  key: 'app';
  value: AppSettings;
}

export type ScorebookDB = Dexie & {
  templates: EntityTable<Template, 'id'>;
  players: EntityTable<Player, 'id'>;
  games: EntityTable<Game, 'id'>;
  records: EntityTable<MiscRecord, 'id'>;
  settings: EntityTable<SettingsRow, 'key'>;
};

export const db = new Dexie('scorebook') as ScorebookDB;

// Only indexed fields are listed; every other field is still stored.
// `*playerIds` is a multi-entry index: find every game a player was in.
db.version(1).stores({
  templates: 'id, isBuiltIn, createdAt, updatedAt',
  players: 'id, name, createdAt',
  games: 'id, templateId, status, startedAt, updatedAt, *playerIds',
  records: 'id, templateId, playerId, gameId, createdAt',
  settings: 'key',
});

// Runs once, inside the transaction that first creates the database.
db.on('populate', (tx) => {
  void tx.table('templates').bulkAdd(createBuiltInTemplates());
});
