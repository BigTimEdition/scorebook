// Backup export / import against the real database (SPEC.md §3.7).
// The file format and merge rules are in backupFormat.ts.
import { discardUnsavedJournals } from '../game/useGameEditor';
import { getSettings, updateSettings } from './actions';
import {
  backupFileName,
  makeBackup,
  planMerge,
  REMINDER_SNOOZE_MS,
  type BackupData,
  type BackupFile,
  type MergePlan,
} from './backupFormat';
import { createBuiltInTemplates } from './builtins';
import { db } from './db';
import type { AppSettings } from './types';

const TABLES = () => [db.templates, db.players, db.games, db.records, db.settings];

/** Everything on this device, read in one consistent transaction. */
export interface Snapshot {
  data: BackupData;
  settings: AppSettings;
}

export async function readEverything(): Promise<Snapshot> {
  return db.transaction('r', TABLES(), async () => {
    const [templates, players, games, records, settings] = await Promise.all([
      db.templates.toArray(),
      db.players.toArray(),
      db.games.toArray(),
      db.records.toArray(),
      getSettings(),
    ]);
    return { data: { templates, players, games, records }, settings };
  });
}

/** Wipe the tables and write `data` in their place, in one transaction. */
async function writeEverything(data: BackupData, settings: AppSettings) {
  await db.transaction('rw', TABLES(), async () => {
    await Promise.all([db.templates.clear(), db.players.clear(), db.games.clear(), db.records.clear()]);
    // A backup always has the built-in cards, but never leave Home without them.
    const have = new Set(data.templates.map((t) => t.id));
    const builtIns = createBuiltInTemplates().filter((t) => !have.has(t.id));
    await db.templates.bulkAdd([...data.templates, ...builtIns]);
    await db.players.bulkAdd(data.players);
    await db.games.bulkAdd(data.games);
    await db.records.bulkAdd(data.records);
    await db.settings.put({ key: 'app', value: settings });
  });
  discardUnsavedJournals();
}

// ---------- Export ----------

export interface PreparedBackup {
  file: File;
  exportedAt: number;
}

export async function prepareBackup(now = Date.now()): Promise<PreparedBackup> {
  const { data, settings } = await readEverything();
  const backup = makeBackup(data, { ...settings, lastExportAt: now }, now);
  const file = new File([JSON.stringify(backup, null, 1)], backupFileName(now), { type: 'application/json' });
  return { file, exportedAt: now };
}

/** Download the backup (Android Chrome saves it to Downloads). */
export async function saveBackup(): Promise<string> {
  const { file, exportedAt } = await prepareBackup();
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  // Give the download a moment to start before releasing the data.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  await updateSettings({ lastExportAt: exportedAt });
  return file.name;
}

/** Whether this browser can hand a backup file to the share sheet (Drive, email…). */
export function canShareBackup(): boolean {
  try {
    const probe = new File(['{}'], 'scorebook-backup.json', { type: 'application/json' });
    return typeof navigator.canShare === 'function' && navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

/** Send the backup to another app. Resolves false if the player backed out. */
export async function shareBackup(): Promise<boolean> {
  const { file, exportedAt } = await prepareBackup();
  try {
    await navigator.share({ files: [file], title: 'Scorebook backup' });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return false;
    throw err;
  }
  await updateSettings({ lastExportAt: exportedAt });
  return true;
}

export async function snoozeBackupReminder(now = Date.now()) {
  await updateSettings({ backupReminderSnoozedUntil: now + REMINDER_SNOOZE_MS });
}

// ---------- Import ----------

export type ImportMode = 'merge' | 'replace';

export interface ImportResult {
  mode: ImportMode;
  /** Only for merge. */
  plan?: MergePlan;
  /** Everything as it was before, for Undo. */
  before: Snapshot;
}

export async function importBackup(backup: BackupFile, mode: ImportMode): Promise<ImportResult> {
  const before = await readEverything();

  if (mode === 'replace') {
    const settings: AppSettings = {
      ...before.settings,
      ...backup.settings,
      // This device now holds exactly what that file holds.
      lastExportAt: backup.exportedAt || undefined,
    };
    await writeEverything(backup.data, settings);
    return { mode, before };
  }

  let plan: MergePlan | undefined;
  await db.transaction('rw', TABLES(), async () => {
    // Plan inside the transaction, so nothing can change between read and write.
    const [templates, players, games, records] = await Promise.all([
      db.templates.toArray(),
      db.players.toArray(),
      db.games.toArray(),
      db.records.toArray(),
    ]);
    plan = planMerge({ templates, players, games, records }, backup.data);
    const { put } = plan;
    await Promise.all([
      db.templates.bulkPut(put.templates),
      db.players.bulkPut(put.players),
      db.games.bulkPut(put.games),
      db.records.bulkPut(put.records),
    ]);
  });
  return { mode, plan, before };
}

/** Put everything back exactly as it was (Undo after an import). */
export async function restoreSnapshot(snapshot: Snapshot) {
  await writeEverything(snapshot.data, snapshot.settings);
}
