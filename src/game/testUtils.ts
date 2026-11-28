// Helpers for unit tests only.
import type { Game, Template } from '../db/types';
import { setScore } from './logic';

export function makeGame(overrides: Partial<Template> = {}, playerIds = ['a', 'b', 'c']): Game {
  const template: Template = {
    id: 't',
    name: 'Test',
    winCondition: 'high',
    increments: [1, 5],
    allowNegative: false,
    style: { paper: 'lined', ink: 'blue-pen', font: 'patrick-hand' },
    isBuiltIn: false,
    createdAt: 0,
    updatedAt: 0,
    ...overrides,
  };
  return {
    id: 'g',
    templateId: 't',
    templateSnapshot: template,
    playerIds,
    rounds: [],
    status: 'active',
    startedAt: 0,
    updatedAt: 0,
  };
}

/** Enter whole rounds quickly: one row of scores per round, in player order. */
export function withRounds(game: Game, rows: (number | null)[][]): Game {
  let g = game;
  rows.forEach((row, r) => {
    row.forEach((v, p) => {
      g = setScore(g, r, g.playerIds[p], v);
    });
  });
  return g;
}
