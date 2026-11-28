import { describe, expect, it } from 'vitest';
import type { Game } from '../db/types';
import { finishGame, reopenGame } from './logic';
import { replacePlayerInGame, sharedGames } from './players';
import { computeTemplateRecords } from './records';
import { makeGame, withRounds } from './testUtils';

/** A finished game with these rounds, finished at time `t`. */
function played(rows: (number | null)[][], t: number, opts: { low?: boolean; ids?: string[]; id?: string } = {}): Game {
  const base = makeGame({ winCondition: opts.low ? 'low' : 'high' }, opts.ids ?? ['a', 'b', 'c']);
  return finishGame({ ...withRounds(base, rows), id: opts.id ?? `g${t}` }, t);
}

describe('finishGame / reopenGame', () => {
  it('sets the leaders as winners, ties included', () => {
    const g = finishGame(withRounds(makeGame(), [[10, 10, 3]]), 99);
    expect(g.status).toBe('finished');
    expect(g.winnerIds).toEqual(['a', 'b']);
    expect(g.finishedAt).toBe(99);
  });

  it('picks the lowest total when low wins', () => {
    expect(finishGame(withRounds(makeGame({ winCondition: 'low' }), [[10, 4, 7]])).winnerIds).toEqual(['b']);
  });

  it('refuses to finish a game with no scores', () => {
    const g = makeGame();
    expect(finishGame(g)).toBe(g);
  });

  it('reopening clears the result', () => {
    const g = reopenGame(finishGame(withRounds(makeGame(), [[1, 2, 3]])));
    expect(g.status).toBe('active');
    expect(g.winnerIds).toBeUndefined();
    expect(g.finishedAt).toBeUndefined();
  });
});

describe('computeTemplateRecords', () => {
  const games = [
    played([[50, 30, 10], [20, 10, 5]], 1), // a 70 wins, margin 30 over b 40
    played([[10, 90, 0]], 2), // b 90 wins, margin 80
    played([[40, 60, 100]], 3), // c 100 wins
    played([[5, 200, 1]], 4), // b 200 wins
    played([[300, 1, 2]], 5), // a 300 wins, margin 298 over c
  ];

  it('counts wins and finds the most', () => {
    const r = computeTemplateRecords(games, 'high');
    expect(r.finishedGames).toBe(5);
    expect(r.mostWins).toEqual({ value: 2, holders: [{ playerId: 'a' }, { playerId: 'b' }] });
  });

  it('finds the best game and best round with where they happened', () => {
    const r = computeTemplateRecords(games, 'high');
    expect(r.bestGame).toEqual({ value: 300, holders: [{ playerId: 'a', gameId: 'g5' }] });
    expect(r.bestRound).toEqual({ value: 300, holders: [{ playerId: 'a', gameId: 'g5', round: 1 }] });
  });

  it('measures the biggest margin of victory against the runner-up', () => {
    const r = computeTemplateRecords(games, 'high');
    expect(r.biggestMargin).toEqual({ value: 298, holders: [{ playerId: 'a', gameId: 'g5' }] });
  });

  it('finds the longest win streak in time order, not array order', () => {
    const streaky = [
      played([[1, 9, 0]], 30), // b
      played([[9, 1, 0]], 10), // a
      played([[1, 9, 0]], 20), // b
      played([[1, 9, 0]], 40), // b
    ];
    const r = computeTemplateRecords(streaky, 'high');
    expect(r.longestStreak).toEqual({ value: 3, holders: [{ playerId: 'b' }] });
  });

  it('uses lowest-is-best for low-score games', () => {
    const low = [played([[10, 3, 7], [2, 0, 9]], 1, { low: true })]; // totals a 12, b 3, c 16 → b wins
    const r = computeTemplateRecords(low, 'low');
    expect(r.bestGame?.value).toBe(3);
    expect(r.bestRound).toEqual({ value: 0, holders: [{ playerId: 'b', gameId: 'g1', round: 2 }] });
    expect(r.biggestMargin?.value).toBe(9); // b 3 vs runner-up a 12
  });

  it('skips the margin when the winners tied, and ignores unfinished games', () => {
    const tie = played([[10, 10, 0]], 1);
    const active = { ...withRounds(makeGame(), [[999, 0, 0]]), id: 'live' };
    const r = computeTemplateRecords([tie, active], 'high');
    expect(r.biggestMargin).toBeNull();
    expect(r.finishedGames).toBe(1);
    expect(r.bestGame?.value).toBe(10);
  });

  it('gives per-player stats, most wins first', () => {
    const r = computeTemplateRecords(games, 'high');
    const a = r.players.find((p) => p.playerId === 'a');
    expect(a).toEqual({ playerId: 'a', games: 5, wins: 2, bestGame: 300, bestRound: 300, longestStreak: 1 });
    expect(r.players.map((p) => p.wins)).toEqual([2, 2, 1]);
  });

  it('returns empty records when nothing is finished', () => {
    const r = computeTemplateRecords([], 'high');
    expect(r.mostWins).toBeNull();
    expect(r.bestGame).toBeNull();
    expect(r.players).toEqual([]);
  });
});

describe('merging players', () => {
  it('moves the column, scores and win to the other player', () => {
    const g = played([[5, 9, 1]], 1, { ids: ['a', 'dup', 'c'] });
    const merged = replacePlayerInGame(g, 'dup', 'b');
    expect(merged.playerIds).toEqual(['a', 'b', 'c']);
    expect(merged.rounds[0].scores).toEqual({ a: 5, b: 9, c: 1 });
    expect(merged.winnerIds).toEqual(['b']);
  });

  it('refuses when both players are in the same game', () => {
    const g = played([[5, 9, 1]], 1);
    expect(sharedGames([g], 'a', 'b')).toHaveLength(1);
    expect(() => replacePlayerInGame(g, 'a', 'b')).toThrow();
  });

  it('leaves games without that player alone', () => {
    const g = played([[5, 9, 1]], 1);
    expect(replacePlayerInGame(g, 'zz', 'b')).toBe(g);
  });
});
