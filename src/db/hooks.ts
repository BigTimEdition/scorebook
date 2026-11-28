import { useLiveQuery } from 'dexie-react-hooks';
import { getSettings } from './actions';
import { needsBackupReminder } from './backupFormat';
import { db } from './db';
import type { AppSettings, Game, MiscRecord, Player, Template } from './types';

/** App settings, with defaults filled in. undefined while loading. */
export function useSettings(): AppSettings | undefined {
  return useLiveQuery(() => getSettings(), []);
}

/** Everything the History, Records and Players screens need, kept live. */
export interface LibraryData {
  games: Game[];
  players: Player[];
  records: MiscRecord[];
  templates: Template[];
  playerName: (id: string) => string;
}

export function useLibrary(): LibraryData | undefined {
  return useLiveQuery(async () => {
    const [games, players, records, templates] = await Promise.all([
      db.games.orderBy('updatedAt').reverse().toArray(),
      db.players.toArray(),
      db.records.orderBy('createdAt').reverse().toArray(),
      db.templates.toArray(),
    ]);
    const names = new Map(players.map((p) => [p.id, p.name]));
    return { games, players, records, templates, playerName: (id: string) => names.get(id) ?? 'Unknown player' };
  }, []);
}

/** Free-text records added during one game, oldest first. */
export function useGameRecords(gameId: string | undefined): MiscRecord[] | undefined {
  return useLiveQuery(
    () => (gameId ? db.records.where('gameId').equals(gameId).sortBy('createdAt') : []),
    [gameId],
  );
}

// Convention for single-item hooks:
//   undefined → still loading
//   null      → loaded, but not found

/**
 * All templates for the Home grid: your own cards first (newest first, so a
 * card you just built is right there), then the built-ins in their usual order.
 */
export function useTemplates(): Template[] | undefined {
  return useLiveQuery(async () => {
    const all = await db.templates.orderBy('createdAt').toArray();
    const mine = all.filter((t) => !t.isBuiltIn).reverse();
    const builtIn = all.filter((t) => t.isBuiltIn);
    return [...mine, ...builtIn];
  }, []);
}

export function useTemplate(id: string | undefined): Template | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.templates.get(id)) ?? null) : null), [id]);
}

export function useGame(id: string | undefined): Game | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.games.get(id)) ?? null) : null), [id]);
}

/** The most recently updated game, for the Home "Last Game" button. */
export function useLastGame(): Game | null | undefined {
  return useLiveQuery(async () => (await db.games.orderBy('updatedAt').last()) ?? null, []);
}

/** Every game, newest activity first. */
export function useGames(): Game[] | undefined {
  return useLiveQuery(() => db.games.orderBy('updatedAt').reverse().toArray(), []);
}

/** Players for the given ids, in the same order. A deleted player comes back undefined. */
export function usePlayers(ids: string[] | undefined): (Player | undefined)[] | undefined {
  const key = ids?.join('|') ?? '';
  return useLiveQuery(() => (ids ? db.players.bulkGet(ids) : []), [key]);
}

export interface RosterInfo {
  /** Saved players, most recently played first, then never-played A–Z. */
  players: Player[];
  /** Lineup of the most recent game of this template (or of any game), for "same as last time". */
  lastLineup: Player[];
}

export function useRoster(templateId: string | undefined): RosterInfo | undefined {
  return useLiveQuery(async () => {
    const [players, games] = await Promise.all([
      db.players.toArray(),
      db.games.orderBy('updatedAt').reverse().toArray(),
    ]);
    const byId = new Map(players.map((p) => [p.id, p]));

    const recentIds: string[] = [];
    const seen = new Set<string>();
    for (const g of games) {
      for (const id of g.playerIds) {
        if (!seen.has(id) && byId.has(id)) {
          seen.add(id);
          recentIds.push(id);
        }
      }
    }
    const neverPlayed = players
      .filter((p) => !seen.has(p.id))
      .sort((a, b) => a.name.localeCompare(b.name));
    const ordered = [...recentIds.map((id) => byId.get(id)!), ...neverPlayed];

    const last = games.find((g) => g.templateId === templateId) ?? games[0];
    const lastLineup = (last?.playerIds ?? [])
      .map((id) => byId.get(id))
      .filter((p): p is Player => Boolean(p));

    return { players: ordered, lastLineup: lastLineup.length >= 2 ? lastLineup : [] };
  }, [templateId]);
}

export interface BackupStatus {
  lastExportAt?: number;
  /** Games started or edited since the last backup (all games if never). */
  changedGames: number;
  /** Home should show the gentle "back up now?" note. */
  remind: boolean;
}

/** How up to date the last backup is (SPEC.md §3.7 reminder). */
export function useBackupStatus(): BackupStatus | undefined {
  return useLiveQuery(async () => {
    const settings = await getSettings();
    const changed = await db.games.where('updatedAt').above(settings.lastExportAt ?? 0).toArray();
    return {
      lastExportAt: settings.lastExportAt,
      changedGames: changed.length,
      remind: needsBackupReminder(settings, changed, Date.now()),
    };
  }, []);
}
