// Auto records (SPEC.md §3.6): computed from finished games, never stored.
import type { Game, WinCondition } from '../db/types';
import { totals } from './logic';

export interface GameHolder {
  playerId: string;
  gameId: string;
}

export interface RoundHolder extends GameHolder {
  /** 1-based round number. */
  round: number;
}

export interface RecordValue<H> {
  value: number;
  /** Everyone who shares the record, earliest first. */
  holders: H[];
}

export interface PlayerStats {
  playerId: string;
  games: number;
  wins: number;
  bestGame: number | null;
  bestRound: number | null;
  longestStreak: number;
}

export interface TemplateRecords {
  finishedGames: number;
  mostWins: RecordValue<{ playerId: string }> | null;
  /** Highest final total (or lowest, when low wins). */
  bestGame: RecordValue<GameHolder> | null;
  /** Highest single-round score (or lowest, when low wins). */
  bestRound: RecordValue<RoundHolder> | null;
  /** Largest gap between a sole winner and the runner-up. */
  biggestMargin: RecordValue<GameHolder> | null;
  /** Most consecutive wins in the games a player played. Ties count as wins. */
  longestStreak: RecordValue<{ playerId: string }> | null;
  /** Everyone who finished a game of this kind: most wins first. */
  players: PlayerStats[];
}

/** Track the best value seen and everyone who reached it. */
function consider<H>(current: RecordValue<H> | null, value: number, holder: H, better: (a: number, b: number) => boolean) {
  if (!current || better(value, current.value)) return { value, holders: [holder] };
  if (value === current.value) current.holders.push(holder);
  return current;
}

/**
 * Records for one game type. Pass that template's finished games (any order)
 * and its win rule.
 */
export function computeTemplateRecords(games: Game[], winCondition: WinCondition): TemplateRecords {
  const better = winCondition === 'high' ? (a: number, b: number) => a > b : (a: number, b: number) => a < b;
  const bigger = (a: number, b: number) => a > b;

  const finished = games
    .filter((g) => g.status === 'finished')
    .sort((a, b) => (a.finishedAt ?? a.updatedAt) - (b.finishedAt ?? b.updatedAt));

  const stats = new Map<string, PlayerStats & { run: number }>();
  let bestGame: RecordValue<GameHolder> | null = null;
  let bestRound: RecordValue<RoundHolder> | null = null;
  let biggestMargin: RecordValue<GameHolder> | null = null;

  for (const game of finished) {
    const sums = totals(game);
    const winners = new Set(game.winnerIds ?? []);

    for (const playerId of game.playerIds) {
      let s = stats.get(playerId);
      if (!s) {
        s = { playerId, games: 0, wins: 0, bestGame: null, bestRound: null, longestStreak: 0, run: 0 };
        stats.set(playerId, s);
      }
      s.games += 1;
      if (winners.has(playerId)) {
        s.wins += 1;
        s.run += 1;
        s.longestStreak = Math.max(s.longestStreak, s.run);
      } else {
        s.run = 0;
      }

      const total = sums[playerId];
      if (s.bestGame === null || better(total, s.bestGame)) s.bestGame = total;
      bestGame = consider(bestGame, total, { playerId, gameId: game.id }, better);

      for (const round of game.rounds) {
        const v = round.scores[playerId];
        if (typeof v !== 'number') continue;
        if (s.bestRound === null || better(v, s.bestRound)) s.bestRound = v;
        bestRound = consider(bestRound, v, { playerId, gameId: game.id, round: round.number }, better);
      }
    }

    if (winners.size === 1) {
      const [winner] = winners;
      const others = game.playerIds.filter((id) => id !== winner).map((id) => sums[id]);
      if (others.length > 0) {
        const runnerUp = bestOf(winCondition, others);
        const margin = Math.abs(sums[winner] - runnerUp);
        if (margin > 0) biggestMargin = consider(biggestMargin, margin, { playerId: winner, gameId: game.id }, bigger);
      }
    }
  }

  const players: PlayerStats[] = [...stats.values()]
    .map((s) => ({
      playerId: s.playerId,
      games: s.games,
      wins: s.wins,
      bestGame: s.bestGame,
      bestRound: s.bestRound,
      longestStreak: s.longestStreak,
    }))
    .sort((a, b) => b.wins - a.wins || b.games - a.games);

  const maxWins = Math.max(0, ...players.map((p) => p.wins));
  const maxStreak = Math.max(0, ...players.map((p) => p.longestStreak));

  return {
    finishedGames: finished.length,
    mostWins:
      maxWins > 0
        ? { value: maxWins, holders: players.filter((p) => p.wins === maxWins).map((p) => ({ playerId: p.playerId })) }
        : null,
    bestGame,
    bestRound,
    biggestMargin,
    longestStreak:
      maxStreak > 0
        ? {
            value: maxStreak,
            holders: players.filter((p) => p.longestStreak === maxStreak).map((p) => ({ playerId: p.playerId })),
          }
        : null,
    players,
  };
}

/** The best of the other players' totals: the runner-up. */
function bestOf(winCondition: WinCondition, values: number[]) {
  return winCondition === 'high' ? Math.max(...values) : Math.min(...values);
}
