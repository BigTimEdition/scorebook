// Player roster maintenance (SPEC.md §3.7: rename, merge duplicates, delete).
import type { Game } from '../db/types';

/** Games where both players took part. Two columns of one game can't become one player. */
export function sharedGames(games: Game[], a: string, b: string): Game[] {
  return games.filter((g) => g.playerIds.includes(a) && g.playerIds.includes(b));
}

/**
 * Move one player's place in a game (column, scores, win) to another player.
 * The caller must make sure `toId` isn't already in this game.
 */
export function replacePlayerInGame(game: Game, fromId: string, toId: string): Game {
  if (!game.playerIds.includes(fromId)) return game;
  if (game.playerIds.includes(toId)) {
    throw new Error('Both players are in this game, so they can’t be merged.');
  }
  const swap = (id: string) => (id === fromId ? toId : id);
  return {
    ...game,
    playerIds: game.playerIds.map(swap),
    rounds: game.rounds.map((round) => ({
      ...round,
      scores: Object.fromEntries(Object.entries(round.scores).map(([id, v]) => [swap(id), v])),
    })),
    winnerIds: game.winnerIds?.map(swap),
  };
}
