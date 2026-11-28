import { describe, expect, it } from 'vitest';
import {
  addRound,
  clampScore,
  deleteRound,
  insertRound,
  leaderIds,
  revertScore,
  scoreAt,
  setScore,
  targetReachedBy,
  totals,
} from './logic';
import { makeGame, withRounds } from './testUtils';

describe('addRound', () => {
  it('appends a full round, with blanks for missing players', () => {
    const g = addRound(withRounds(makeGame(), [[1, 2, 3]]), { a: 10, c: -4 });
    expect(g.rounds[1]).toEqual({ number: 2, scores: { a: 10, b: null, c: -4 } });
  });

  it('ignores an all-blank round', () => {
    const g = makeGame();
    expect(addRound(g, { a: null })).toBe(g);
  });
});

describe('setScore', () => {
  it('creates the next round only when a real value is written', () => {
    const g = makeGame();
    expect(setScore(g, 0, 'a', null)).toBe(g);
    const g1 = setScore(g, 0, 'a', 10);
    expect(g1.rounds).toHaveLength(1);
    expect(g1.rounds[0]).toEqual({ number: 1, scores: { a: 10, b: null, c: null } });
  });

  it('ignores out-of-range rounds and unknown players', () => {
    const g = makeGame();
    expect(setScore(g, 1, 'a', 5)).toBe(g);
    expect(setScore(g, -1, 'a', 5)).toBe(g);
    expect(setScore(g, 0, 'zz', 5)).toBe(g);
  });

  it('returns the same object when the value is unchanged', () => {
    const g = setScore(makeGame(), 0, 'a', 10);
    expect(setScore(g, 0, 'a', 10)).toBe(g);
  });

  it('does not mutate the original game', () => {
    const g = setScore(makeGame(), 0, 'a', 10);
    const snapshot = structuredClone(g);
    setScore(g, 0, 'b', 3);
    expect(g).toEqual(snapshot);
  });
});

describe('revertScore', () => {
  it('removes a round that the undone change created', () => {
    const g = setScore(makeGame(), 0, 'a', 10);
    expect(revertScore(g, 0, 'a', null, true).rounds).toHaveLength(0);
  });

  it('keeps the round when other scores are still in it', () => {
    let g = setScore(makeGame(), 0, 'a', 10);
    g = setScore(g, 0, 'b', 4);
    const reverted = revertScore(g, 0, 'b', null, false);
    expect(reverted.rounds).toHaveLength(1);
    expect(scoreAt(reverted, 0, 'b')).toBeNull();
  });

  it('restores the previous value of an edited cell', () => {
    let g = setScore(makeGame(), 0, 'a', 10);
    g = setScore(g, 0, 'a', 25);
    expect(scoreAt(revertScore(g, 0, 'a', 10, false), 0, 'a')).toBe(10);
  });
});

describe('deleteRound / insertRound', () => {
  it('renumbers rounds after a delete and restores them on insert', () => {
    const g = withRounds(makeGame(), [
      [1, 2, 3],
      [4, 5, 6],
      [7, 8, 9],
    ]);
    const deleted = deleteRound(g, 1);
    expect(deleted.rounds.map((r) => r.number)).toEqual([1, 2]);
    expect(scoreAt(deleted, 1, 'a')).toBe(7);

    const restored = insertRound(deleted, 1, g.rounds[1]);
    expect(restored.rounds).toEqual(g.rounds);
  });
});

describe('totals and leaders', () => {
  it('sums entered scores and treats blanks as 0', () => {
    const g = withRounds(makeGame(), [
      [10, null, 5],
      [3, 7, null],
    ]);
    expect(totals(g)).toEqual({ a: 13, b: 7, c: 5 });
  });

  it('has no leader before any score is entered', () => {
    expect(leaderIds(makeGame())).toEqual([]);
  });

  it('leads with the highest total when high wins', () => {
    const g = withRounds(makeGame({ winCondition: 'high' }), [[10, 20, 5]]);
    expect(leaderIds(g)).toEqual(['b']);
  });

  it('leads with the lowest total when low wins', () => {
    const g = withRounds(makeGame({ winCondition: 'low' }), [[10, 20, 5]]);
    expect(leaderIds(g)).toEqual(['c']);
  });

  it('shares the lead on a tie', () => {
    const g = withRounds(makeGame({ winCondition: 'high' }), [[20, 20, 5]]);
    expect(leaderIds(g)).toEqual(['a', 'b']);
  });
});

describe('targetReachedBy', () => {
  it('is empty without a target', () => {
    expect(targetReachedBy(withRounds(makeGame(), [[500, 0, 0]]))).toEqual([]);
  });

  it('lists everyone at or past the target', () => {
    const g = withRounds(makeGame({ targetScore: 100 }), [
      [60, 99, 100],
      [45, 0, 1],
    ]);
    expect(targetReachedBy(g)).toEqual(['a', 'c']);
  });
});

describe('clampScore', () => {
  it('blocks negatives unless allowed and caps the size', () => {
    expect(clampScore(-5, false)).toBe(0);
    expect(clampScore(-5, true)).toBe(-5);
    expect(clampScore(123_456_789, true)).toBe(9_999_999);
    expect(clampScore(-123_456_789, true)).toBe(-9_999_999);
  });
});
