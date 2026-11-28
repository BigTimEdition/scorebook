// Leaderboard maths for Display Mode (SPEC.md §3.4).
// Always recomputed from the rounds, never patched, so edits to earlier
// rounds give correct ranks and movement (SPEC.md §6).
import type { Game, Round, WinCondition } from '../db/types';
import { isRoundEmpty } from './logic';

export interface Ranked {
  playerId: string;
  total: number;
  /** Competition ranking: ties share a rank, the next rank skips (1, 2, 2, 4). */
  rank: number;
}

export interface Standing extends Ranked {
  /** Points between this player and the leader (0 for the leader and anyone tied). */
  behind: number;
  /**
   * Places gained since the standings after the previous round:
   * positive = moved up, negative = moved down, 0 = no change,
   * null = nothing to compare against yet (fewer than two scored rounds).
   */
  movement: number | null;
}

function sumRounds(playerIds: string[], rounds: Round[]): Record<string, number> {
  const sums: Record<string, number> = Object.fromEntries(playerIds.map((id) => [id, 0]));
  for (const round of rounds) {
    for (const id of playerIds) {
      const v = round.scores[id];
      if (typeof v === 'number') sums[id] += v;
    }
  }
  return sums;
}

/**
 * Order players best first by the win rule. Players on equal totals share
 * a rank and keep their column order, so the list doesn't shuffle on ties.
 */
export function rankTotals(
  playerIds: string[],
  totals: Record<string, number>,
  winCondition: WinCondition,
): Ranked[] {
  const rows = playerIds.map((playerId, column) => ({ playerId, total: totals[playerId] ?? 0, column }));
  rows.sort((a, b) => {
    const byScore = winCondition === 'high' ? b.total - a.total : a.total - b.total;
    return byScore || a.column - b.column;
  });
  let rank = 1;
  return rows.map((row, i) => {
    if (i > 0 && row.total !== rows[i - 1].total) rank = i + 1;
    return { playerId: row.playerId, total: row.total, rank };
  });
}

/** Current standings, with movement against the standings one round earlier. */
export function standings(game: Game): Standing[] {
  const win = game.templateSnapshot.winCondition;
  // Rounds with nothing written in them don't count as a round played.
  const scored = game.rounds.filter((r) => !isRoundEmpty(r));
  const current = rankTotals(game.playerIds, sumRounds(game.playerIds, scored), win);

  const previousRank =
    scored.length >= 2
      ? new Map(
          rankTotals(game.playerIds, sumRounds(game.playerIds, scored.slice(0, -1)), win).map((r) => [
            r.playerId,
            r.rank,
          ]),
        )
      : null;

  const leaderTotal = current[0]?.total ?? 0;
  return current.map((row) => ({
    ...row,
    behind: Math.abs(row.total - leaderTotal),
    movement: previousRank ? (previousRank.get(row.playerId) ?? row.rank) - row.rank : null,
  }));
}

/** How many rounds have at least one score written in them. */
export function scoredRoundCount(game: Game): number {
  return game.rounds.filter((r) => !isRoundEmpty(r)).length;
}
