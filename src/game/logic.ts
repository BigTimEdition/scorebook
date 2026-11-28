// Pure game-state helpers. They never mutate: each returns a new Game
// (or the same object when nothing changed, so React can skip work).
import type { Game, Round } from '../db/types';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 12;
/** Largest score magnitude a cell accepts (7 digits). */
export const MAX_SCORE = 9_999_999;

export function scoreAt(game: Game, roundIndex: number, playerId: string): number | null {
  return game.rounds[roundIndex]?.scores[playerId] ?? null;
}

function emptyScores(playerIds: string[]): Record<string, number | null> {
  return Object.fromEntries(playerIds.map((id) => [id, null]));
}

/** Keep Round.number equal to its 1-based position. */
function renumber(rounds: Round[]): Round[] {
  return rounds.map((r, i) => (r.number === i + 1 ? r : { ...r, number: i + 1 }));
}

export function isRoundEmpty(round: Round): boolean {
  return Object.values(round.scores).every((v) => v === null || v === undefined);
}

/** Keep a score inside the allowed range for this game. */
export function clampScore(value: number, allowNegative: boolean): number {
  const min = allowNegative ? -MAX_SCORE : 0;
  return Math.min(MAX_SCORE, Math.max(min, Math.trunc(value)));
}

/**
 * Set one score. `roundIndex === rounds.length` means "the next, not yet
 * created round": it is appended only when a real value is written, so
 * opening the entry sheet and closing it again leaves no empty round behind.
 */
export function setScore(
  game: Game,
  roundIndex: number,
  playerId: string,
  value: number | null,
): Game {
  if (roundIndex < 0 || roundIndex > game.rounds.length) return game;
  if (!game.playerIds.includes(playerId)) return game;

  if (roundIndex === game.rounds.length) {
    if (value === null) return game;
    const round: Round = {
      number: roundIndex + 1,
      scores: { ...emptyScores(game.playerIds), [playerId]: value },
    };
    return { ...game, rounds: [...game.rounds, round] };
  }

  const round = game.rounds[roundIndex];
  if ((round.scores[playerId] ?? null) === value) return game;
  const rounds = game.rounds.slice();
  rounds[roundIndex] = { ...round, scores: { ...round.scores, [playerId]: value } };
  return { ...game, rounds };
}

/**
 * Undo a score change. If the change had created the round and putting the
 * old value back leaves that (last) round empty, the round is removed too.
 */
export function revertScore(
  game: Game,
  roundIndex: number,
  playerId: string,
  before: number | null,
  roundWasNew: boolean,
): Game {
  const next = setScore(game, roundIndex, playerId, before);
  const last = next.rounds.length - 1;
  if (roundWasNew && roundIndex === last && isRoundEmpty(next.rounds[last])) {
    return { ...next, rounds: next.rounds.slice(0, -1) };
  }
  return next;
}

/**
 * Append a whole round at once (Display Mode's "Add Round Scores").
 * Players missing from `scores` get a blank. An all-blank round is not added.
 */
export function addRound(game: Game, scores: Record<string, number | null>): Game {
  const values: Record<string, number | null> = Object.fromEntries(
    game.playerIds.map((id) => [id, scores[id] ?? null]),
  );
  if (Object.values(values).every((v) => v === null)) return game;
  return { ...game, rounds: [...game.rounds, { number: game.rounds.length + 1, scores: values }] };
}

export function deleteRound(game: Game, roundIndex: number): Game {
  if (roundIndex < 0 || roundIndex >= game.rounds.length) return game;
  const rounds = game.rounds.filter((_, i) => i !== roundIndex);
  return { ...game, rounds: renumber(rounds) };
}

/** Put a round back at `roundIndex` (used to undo a delete). */
export function insertRound(game: Game, roundIndex: number, round: Round): Game {
  const index = Math.max(0, Math.min(roundIndex, game.rounds.length));
  const rounds = [...game.rounds.slice(0, index), round, ...game.rounds.slice(index)];
  return { ...game, rounds: renumber(rounds) };
}

/** Sum of each player's entered scores. Blank cells count as 0. */
export function totals(game: Game): Record<string, number> {
  const result: Record<string, number> = Object.fromEntries(game.playerIds.map((id) => [id, 0]));
  for (const round of game.rounds) {
    for (const id of game.playerIds) {
      const v = round.scores[id];
      if (typeof v === 'number') result[id] += v;
    }
  }
  return result;
}

export function hasAnyScore(game: Game): boolean {
  return game.rounds.some((r) => !isRoundEmpty(r));
}

/**
 * Who is winning right now, by the template's high/low rule.
 * An array because ties share the lead. Empty before any score is entered.
 */
export function leaderIds(game: Game): string[] {
  if (game.playerIds.length === 0 || !hasAnyScore(game)) return [];
  const t = totals(game);
  const values = game.playerIds.map((id) => t[id]);
  const best =
    game.templateSnapshot.winCondition === 'high' ? Math.max(...values) : Math.min(...values);
  return game.playerIds.filter((id) => t[id] === best);
}

/**
 * Finish Game (SPEC.md §3.3): the winner(s) are the leaders by the win
 * rule, so ties produce several winners. A game with no scores can't finish.
 */
export function finishGame(game: Game, now = Date.now()): Game {
  if (!hasAnyScore(game)) return game;
  return { ...game, status: 'finished', winnerIds: leaderIds(game), finishedAt: now };
}

/** Reopen a finished game for more scoring. Finishing again re-decides the winner. */
export function reopenGame(game: Game): Game {
  if (game.status !== 'finished') return game;
  return { ...game, status: 'active', winnerIds: undefined, finishedAt: undefined };
}

/** Players whose total has reached the template's target score, if it has one. */
export function targetReachedBy(game: Game): string[] {
  const target = game.templateSnapshot.targetScore;
  if (!target || !hasAnyScore(game)) return [];
  const t = totals(game);
  return game.playerIds.filter((id) => t[id] >= target);
}
