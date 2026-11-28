// Records screen data (SPEC.md §3.6): grouped by game type, then by player.
import type { CardStyle, Game, MiscRecord, Template, WinCondition } from '../db/types';
import { DEFAULT_STYLE } from '../lib/style';
import { computeTemplateRecords, type TemplateRecords } from './records';

export interface RecordGroup {
  templateId: string;
  name: string;
  style: CardStyle;
  winCondition: WinCondition;
  records: TemplateRecords;
  /** Free-text records for this game type, newest first. */
  misc: MiscRecord[];
  /** Players to list: those with finished games (most wins first), then anyone with only misc records. */
  playerIds: string[];
  /** Ids of every game of this type that still exists, for "from this game" links. */
  gameIds: Set<string>;
  lastActivity: number;
}

/**
 * One group per game type that has a finished game or a free-text record.
 * The card's current name, style and rule are used; if the card was deleted,
 * the most recent game's copy of it stands in. Most recently active first.
 */
export function buildRecordGroups(games: Game[], records: MiscRecord[], templates: Template[]): RecordGroup[] {
  const ids = new Set([...games.map((g) => g.templateId), ...records.map((r) => r.templateId)]);
  const groups: RecordGroup[] = [];

  for (const templateId of ids) {
    const template = templates.find((t) => t.id === templateId);
    const gamesOf = games
      .filter((g) => g.templateId === templateId)
      .sort((a, b) => b.updatedAt - a.updatedAt);
    const snapshot = gamesOf[0]?.templateSnapshot;
    const winCondition = template?.winCondition ?? snapshot?.winCondition ?? 'high';
    const stats = computeTemplateRecords(gamesOf, winCondition);
    const misc = records
      .filter((r) => r.templateId === templateId)
      .sort((a, b) => b.createdAt - a.createdAt);
    if (stats.finishedGames === 0 && misc.length === 0) continue;

    const playerIds = stats.players.map((p) => p.playerId);
    for (const r of misc) if (!playerIds.includes(r.playerId)) playerIds.push(r.playerId);

    groups.push({
      templateId,
      name: template?.name ?? snapshot?.name ?? 'Deleted card',
      style: template?.style ?? snapshot?.style ?? DEFAULT_STYLE,
      winCondition,
      records: stats,
      misc,
      playerIds,
      gameIds: new Set(gamesOf.map((g) => g.id)),
      lastActivity: Math.max(0, ...gamesOf.map((g) => g.updatedAt), ...misc.map((r) => r.createdAt)),
    });
  }

  return groups.sort((a, b) => b.lastActivity - a.lastActivity);
}
