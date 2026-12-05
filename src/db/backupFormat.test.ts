import { describe, expect, it } from 'vitest';
import { makeGame, withRounds } from '../game/testUtils';
import {
  BackupError,
  backupFileName,
  makeBackup,
  needsBackupReminder,
  parseBackup,
  planMerge,
  REMINDER_AFTER_MS,
  type BackupData,
} from './backupFormat';
import type { Game, MiscRecord, Player, Template } from './types';

const DAY = 24 * 60 * 60 * 1000;

function player(id: string, name: string): Player {
  return { id, name, createdAt: 1 };
}

function game(id: string, playerIds: string[], updatedAt = 10, rows: (number | null)[][] = [[5, 7]]): Game {
  const base = withRounds({ ...makeGame({}, playerIds), id }, rows.map((r) => r.slice(0, playerIds.length)));
  return { ...base, updatedAt, winnerIds: [playerIds[0]] };
}

function record(id: string, playerId: string): MiscRecord {
  return { id, templateId: 't', playerId, text: 'Went out first', createdAt: 3 };
}

function data(partial: Partial<BackupData>): BackupData {
  return { templates: [], players: [], games: [], records: [], ...partial };
}

describe('backup files', () => {
  it('round-trips through JSON', () => {
    const original = data({
      templates: [makeGame().templateSnapshot],
      players: [player('a', 'Ann'), player('b', 'Bob')],
      games: [game('g1', ['a', 'b'])],
      records: [record('r1', 'a')],
    });
    const file = makeBackup(original, { defaultStyle: { paper: 'graph', ink: 'red-pen', font: 'kalam' } }, 1234);
    const parsed = parseBackup(JSON.stringify(file));
    expect(parsed.exportedAt).toBe(1234);
    expect(parsed.data).toEqual(original);
    expect(parsed.settings?.defaultStyle.paper).toBe('graph');
  });

  it('keeps rule book links, house rules and doodles', () => {
    const card = { ...makeGame().templateSnapshot, rulesUrl: 'https://www.pagat.com/rummy/rummy.html', houseRules: 'Aces high' };
    const doodled = { ...game('g1', ['a', 'b']), doodle: [[0.1, 0.2, 0.3, 0.4], [0.5, 0.5]] };
    const file = makeBackup(data({ templates: [card], games: [doodled] }), undefined, 1);
    const parsed = parseBackup(JSON.stringify(file));
    expect(parsed.data.templates[0]).toMatchObject({ rulesUrl: card.rulesUrl, houseRules: 'Aces high' });
    expect(parsed.data.games[0].doodle).toEqual(doodled.doodle);
  });

  it('drops a rule link that is not a web page', () => {
    const card = { ...makeGame().templateSnapshot, rulesUrl: 'javascript:alert(1)' };
    const parsed = parseBackup(JSON.stringify(makeBackup(data({ templates: [card] }), undefined, 1)));
    expect(parsed.data.templates[0].rulesUrl).toBe('');
  });

  it('rejects files that are not Scorebook backups', () => {
    expect(() => parseBackup('not json')).toThrow(BackupError);
    expect(() => parseBackup('{"hello": 1}')).toThrow(/isn’t a Scorebook backup/);
  });

  it('rejects backups from a newer version', () => {
    const file = { ...makeBackup(data({}), undefined, 1), version: 99 };
    expect(() => parseBackup(JSON.stringify(file))).toThrow(/newer Scorebook/);
  });

  it('names the damaged row', () => {
    const file = makeBackup(data({ games: [game('g1', ['a', 'b'])] }), undefined, 1);
    const raw = JSON.parse(JSON.stringify(file));
    raw.data.games[0].rounds[0].scores.a = 'lots';
    expect(() => parseBackup(JSON.stringify(raw))).toThrow(/game 1 of 1/);
  });

  it('falls back to the default look for unknown styles', () => {
    const file = makeBackup(data({ templates: [makeGame().templateSnapshot] }), undefined, 1);
    const raw = JSON.parse(JSON.stringify(file));
    raw.data.templates[0].style.paper = 'papyrus';
    const parsed = parseBackup(JSON.stringify(raw));
    expect(parsed.data.templates[0].style.paper).toBe('lined');
  });

  it('uses the local date in the file name', () => {
    expect(backupFileName(new Date(2026, 10, 5, 23, 30).getTime())).toBe('scorebook-backup-2026-11-05.json');
  });
});

describe('planMerge', () => {
  it('adds new rows and keeps the newer copy of a game', () => {
    const local = data({
      players: [player('a', 'Ann'), player('b', 'Bob')],
      games: [game('g1', ['a', 'b'], 50), game('g2', ['a', 'b'], 10)],
    });
    const incoming = data({
      players: [player('a', 'Ann'), player('b', 'Bob'), player('c', 'Cat')],
      games: [game('g1', ['a', 'b'], 20), game('g2', ['a', 'b'], 90), game('g3', ['a', 'c'], 5)],
    });
    const plan = planMerge(local, incoming);
    expect(plan.put.games.map((g) => g.id).sort()).toEqual(['g2', 'g3']);
    expect(plan.added).toMatchObject({ games: 1, players: 1 });
    expect(plan.updated.games).toBe(1);
    expect(plan.put.players.map((p) => p.id)).toEqual(['c']);
  });

  it('treats a same-name player from another device as the same person', () => {
    const local = data({ players: [player('a', 'Ann'), player('b', 'Bob')] });
    const incoming = data({
      players: [player('x', ' ann '), player('y', 'Yuki')],
      games: [game('g9', ['x', 'y'])],
      records: [record('r9', 'x')],
    });
    const plan = planMerge(local, incoming);
    expect(plan.matchedPlayers).toBe(1);
    expect(plan.put.players.map((p) => p.id)).toEqual(['y']);
    const g = plan.put.games[0];
    expect(g.playerIds).toEqual(['a', 'y']);
    expect(Object.keys(g.rounds[0].scores).sort()).toEqual(['a', 'y']);
    expect(g.winnerIds).toEqual(['a']);
    expect(plan.put.records[0].playerId).toBe('a');
  });

  it('never merges two columns of one game into one player', () => {
    // On the tablet someone added "Ann" twice-over as "ann"; both played game g9.
    const local = data({ players: [player('a', 'Ann')] });
    const incoming = data({
      players: [player('a', 'Ann'), player('x', 'ann')],
      games: [game('g9', ['a', 'x'])],
    });
    const plan = planMerge(local, incoming);
    expect(plan.matchedPlayers).toBe(0);
    expect(plan.put.players.map((p) => p.id)).toEqual(['x']);
    expect(plan.put.games[0].playerIds).toEqual(['a', 'x']);
  });

  it('keeps cards and records already here', () => {
    const t: Template = { ...makeGame().templateSnapshot, id: 'builtin-rummy', updatedAt: 5 };
    const local = data({ templates: [t], records: [record('r1', 'a')] });
    const incoming = data({
      templates: [{ ...t, name: 'Old Rummy', updatedAt: 1 }],
      records: [{ ...record('r1', 'a'), text: 'changed' }],
    });
    const plan = planMerge(local, incoming);
    expect(plan.put.templates).toEqual([]);
    expect(plan.put.records).toEqual([]);
  });
});

describe('needsBackupReminder', () => {
  const now = 100 * DAY;

  it('stays quiet with nothing to back up', () => {
    expect(needsBackupReminder({}, [], now)).toBe(false);
  });

  it('nudges two weeks after the first unsaved game', () => {
    expect(needsBackupReminder({}, [{ startedAt: now - 13 * DAY }], now)).toBe(false);
    expect(needsBackupReminder({}, [{ startedAt: now - REMINDER_AFTER_MS }], now)).toBe(true);
  });

  it('counts from the last backup', () => {
    const changed = [{ startedAt: now - 1 * DAY }];
    expect(needsBackupReminder({ lastExportAt: now - 3 * DAY }, changed, now)).toBe(false);
    expect(needsBackupReminder({ lastExportAt: now - 20 * DAY }, changed, now)).toBe(true);
  });

  it('respects Later', () => {
    const changed = [{ startedAt: 0 }];
    expect(needsBackupReminder({ backupReminderSnoozedUntil: now + DAY }, changed, now)).toBe(false);
    expect(needsBackupReminder({ backupReminderSnoozedUntil: now - DAY }, changed, now)).toBe(true);
  });
});
