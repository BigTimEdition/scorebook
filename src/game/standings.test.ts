import { describe, expect, it } from 'vitest';
import { setScore } from './logic';
import { rankTotals, scoredRoundCount, standings } from './standings';
import { makeGame, withRounds } from './testUtils';

const order = (rows: { playerId: string }[]) => rows.map((r) => r.playerId);

describe('rankTotals', () => {
  it('ranks highest first when high wins', () => {
    const ranked = rankTotals(['a', 'b', 'c'], { a: 5, b: 20, c: 10 }, 'high');
    expect(order(ranked)).toEqual(['b', 'c', 'a']);
    expect(ranked.map((r) => r.rank)).toEqual([1, 2, 3]);
  });

  it('ranks lowest first when low wins', () => {
    const ranked = rankTotals(['a', 'b', 'c'], { a: 5, b: 20, c: 10 }, 'low');
    expect(order(ranked)).toEqual(['a', 'c', 'b']);
  });

  it('gives ties the same rank and skips the next (1, 2, 2, 4)', () => {
    const ranked = rankTotals(['a', 'b', 'c', 'd'], { a: 30, b: 20, c: 20, d: 10 }, 'high');
    expect(ranked.map((r) => r.rank)).toEqual([1, 2, 2, 4]);
  });

  it('keeps column order among tied players', () => {
    const ranked = rankTotals(['a', 'b', 'c'], { a: 0, b: 0, c: 0 }, 'high');
    expect(order(ranked)).toEqual(['a', 'b', 'c']);
    expect(ranked.map((r) => r.rank)).toEqual([1, 1, 1]);
  });
});

describe('standings', () => {
  it('has no movement before a second round exists', () => {
    const s = standings(withRounds(makeGame(), [[10, 20, 5]]));
    expect(s.every((row) => row.movement === null)).toBe(true);
  });

  it('measures places gained and lost since the previous round', () => {
    // After round 1: a 10, b 20, c 5 → b, a, c
    // After round 2: a 40, b 21, c 6 → a, b, c
    const s = standings(
      withRounds(makeGame(), [
        [10, 20, 5],
        [30, 1, 1],
      ]),
    );
    expect(order(s)).toEqual(['a', 'b', 'c']);
    expect(Object.fromEntries(s.map((r) => [r.playerId, r.movement]))).toEqual({ a: 1, b: -1, c: 0 });
  });

  it('uses the low-score rule for both ranking and movement', () => {
    const s = standings(
      withRounds(makeGame({ winCondition: 'low' }), [
        [10, 20, 5],
        [30, 1, 1],
      ]),
    );
    // Totals a 40, b 21, c 6 → c, b, a. Before: c 5, a 10, b 20.
    expect(order(s)).toEqual(['c', 'b', 'a']);
    expect(Object.fromEntries(s.map((r) => [r.playerId, r.movement]))).toEqual({ c: 0, b: 1, a: -1 });
  });

  it('recomputes correctly after an earlier round is edited', () => {
    let g = withRounds(makeGame(), [
      [10, 20, 5],
      [30, 1, 1],
    ]);
    // Change round 1 so b was already behind a: no one moves in round 2… except c.
    g = setScore(g, 0, 'b', 0);
    g = setScore(g, 0, 'c', 50);
    // After round 1: c 50, a 10, b 0. After round 2: c 51, a 40, b 1.
    const s = standings(g);
    expect(order(s)).toEqual(['c', 'a', 'b']);
    expect(s.map((r) => r.movement)).toEqual([0, 0, 0]);
  });

  it('reports points behind the leader in either direction', () => {
    const high = standings(withRounds(makeGame(), [[30, 18, 30]]));
    expect(high.map((r) => r.behind)).toEqual([0, 0, 12]);
    const low = standings(withRounds(makeGame({ winCondition: 'low' }), [[30, 18, 30]]));
    expect(low.map((r) => [r.playerId, r.behind])).toEqual([
      ['b', 0],
      ['a', 12],
      ['c', 12],
    ]);
  });

  it('ignores rounds that have been emptied', () => {
    const g = withRounds(makeGame(), [
      [10, 20, 5],
      [30, 1, 1],
    ]);
    const emptied = { ...g, rounds: [...g.rounds, { number: 3, scores: { a: null, b: null, c: null } }] };
    expect(scoredRoundCount(emptied)).toBe(2);
    expect(standings(emptied)).toEqual(standings(g));
  });
});
