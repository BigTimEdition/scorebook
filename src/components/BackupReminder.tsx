import { useId, useState } from 'react';
import { saveBackup, snoozeBackupReminder } from '../db/backup';
import type { BackupStatus } from '../db/hooks';
import { plural, timeAgo } from '../lib/format';
import { roughSeed } from '../lib/hash';
import { SaveIcon } from './Icons';
import { RoughFrame } from './RoughFrame';
import { SketchButton } from './SketchButton';

interface BackupReminderProps {
  status: BackupStatus;
  /** Report the outcome (e.g. in a toast). */
  onResult: (message: string) => void;
}

/**
 * The gentle "time to back up" note on Home (SPEC.md §3.7). It shows when
 * games have gone two weeks without a backup; "Later" hides it for a week.
 */
export function BackupReminder({ status, onResult }: BackupReminderProps) {
  const titleId = useId();
  const [busy, setBusy] = useState(false);
  const n = status.changedGames;

  const save = async () => {
    setBusy(true);
    try {
      const name = await saveBackup();
      onResult(`Saved ${name} to your downloads.`);
    } catch {
      onResult('The backup couldn’t be saved. Try again from Settings.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside className="sticky-note backup-reminder" aria-labelledby={titleId}>
      <RoughFrame seed={roughSeed('backup-reminder')} strokeWidth={1.3} inset={3} />
      <h2 id={titleId} className="sticky-note__title">
        Time for a backup?
      </h2>
      <p>
        {status.lastExportAt
          ? `Your last backup was ${timeAgo(status.lastExportAt)}, and ${plural(n, 'game')} ${n === 1 ? 'has' : 'have'} changed since.`
          : `${plural(n, 'game')} ${n === 1 ? 'isn’t' : 'aren’t'} backed up yet.`}{' '}
        A backup file keeps your scores safe if the browser’s data is ever cleared.
      </p>
      <div className="sticky-note__actions">
        <SketchButton seedKey="reminder-save" variant="primary" disabled={busy} onClick={() => void save()}>
          <SaveIcon /> Save backup
        </SketchButton>
        <SketchButton seedKey="reminder-later" disabled={busy} onClick={() => void snoozeBackupReminder()}>
          Later
        </SketchButton>
      </div>
    </aside>
  );
}
