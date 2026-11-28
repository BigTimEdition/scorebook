import { useEffect, useId, useRef } from 'react';
import type { BackupFile } from '../db/backupFormat';
import type { ImportMode } from '../db/backup';
import { formatDate, plural } from '../lib/format';
import { roughSeed } from '../lib/hash';
import { RoughFrame } from './RoughFrame';
import { SketchButton } from './SketchButton';

interface ImportBackupDialogProps {
  backup: BackupFile | null;
  /** Games on this device now, to say what Replace would delete. */
  gamesHere: number;
  busy: boolean;
  onChoose: (mode: ImportMode) => void;
  onCancel: () => void;
}

/** Describe a backup and ask whether to add it to this device or replace everything. */
export function ImportBackupDialog({ backup, gamesHere, busy, onChoose, onCancel }: ImportBackupDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const open = backup !== null;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const cancel = () => {
    if (!busy) onCancel();
  };

  const data = backup?.data;
  const ownCards = data ? data.templates.filter((t) => !t.isBuiltIn).length : 0;

  return (
    <dialog
      ref={ref}
      className="confirm-dialog import-dialog paper paper-index-card ink-black-pen font-patrick-hand"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        cancel();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) cancel();
      }}
    >
      {backup && data ? (
        <div className="confirm-dialog__body">
          <RoughFrame seed={roughSeed('import-backup')} strokeWidth={1.5} inset={4} />
          <h2 id={titleId}>Restore from backup</h2>
          <div className="confirm-dialog__text">
            <p>
              Backup {backup.exportedAt ? `from ${formatDate(backup.exportedAt)}` : 'file'}:{' '}
              <span className="import-dialog__counts">
                {plural(data.games.length, 'game')}, {plural(data.players.length, 'player')}
                {ownCards ? `, ${plural(ownCards, 'card')} of your own` : ''}
                {data.records.length ? `, ${plural(data.records.length, 'record')}` : ''}
              </span>
              .
            </p>
          </div>

          <ul className="import-choices">
            <li>
              <SketchButton
                seedKey="import-merge"
                variant="primary"
                disabled={busy}
                onClick={() => onChoose('merge')}
                autoFocus
              >
                Add to this device
              </SketchButton>
              <p>Keeps everything here and adds what’s new. If a game is in both, the newer copy wins.</p>
            </li>
            <li>
              <SketchButton seedKey="import-replace" variant="danger" disabled={busy} onClick={() => onChoose('replace')}>
                Replace everything
              </SketchButton>
              <p>
                {gamesHere > 0
                  ? `Deletes the ${plural(gamesHere, 'game')} on this device and puts the backup in their place.`
                  : 'Makes this device an exact copy of the backup.'}
              </p>
            </li>
          </ul>

          <div className="confirm-dialog__actions">
            <SketchButton seedKey="import-cancel" disabled={busy} onClick={cancel}>
              Cancel
            </SketchButton>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
