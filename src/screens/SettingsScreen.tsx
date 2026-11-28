import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { BackIcon, InstallIcon, OpenFileIcon, SaveIcon, ShareIcon } from '../components/Icons';
import { ImportBackupDialog } from '../components/ImportBackupDialog';
import { PlayerManager } from '../components/PlayerManager';
import { ScreenHeader } from '../components/ScreenHeader';
import { SketchButton, SketchLink } from '../components/SketchButton';
import { StylePicker } from '../components/StylePicker';
import { TemplatePreview } from '../components/TemplatePreview';
import { Toast } from '../components/Toast';
import { updateSettings } from '../db/actions';
import {
  canShareBackup,
  importBackup,
  restoreSnapshot,
  saveBackup,
  shareBackup,
  type ImportMode,
  type ImportResult,
} from '../db/backup';
import { BackupError, parseBackup, type BackupFile } from '../db/backupFormat';
import { db } from '../db/db';
import { useBackupStatus, useLibrary, useSettings, type BackupStatus } from '../db/hooks';
import { formatDate, plural, timeAgo } from '../lib/format';
import { promptInstall, useInstallState, type InstallState } from '../lib/install';

interface ToastState {
  id: number;
  message: string;
  undo?: () => void;
}

function listJoin(parts: string[]): string {
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/** What an import did, in one line. */
function importMessage(result: ImportResult, backup: BackupFile): string {
  const { data } = backup;
  if (result.mode === 'replace') {
    return `Backup restored: ${plural(data.games.length, 'game')}, ${plural(data.players.length, 'player')}.`;
  }
  const { added, updated, matchedPlayers } = result.plan!;
  const addedParts = [
    added.games && plural(added.games, 'game'),
    added.players && plural(added.players, 'player'),
    added.templates && plural(added.templates, 'card'),
    added.records && plural(added.records, 'record'),
  ].filter(Boolean) as string[];
  const changed = updated.games + updated.templates;
  if (!addedParts.length && !changed) return 'Nothing new: this device already has everything in that backup.';
  const sentences: string[] = [];
  if (addedParts.length) sentences.push(`Added ${listJoin(addedParts)}.`);
  if (changed) sentences.push(`Updated ${plural(changed, 'newer copy', 'newer copies')}.`);
  if (matchedPlayers) sentences.push(`${plural(matchedPlayers, 'player')} matched by name.`);
  return sentences.join(' ');
}

function backupStatusText(status: BackupStatus): string {
  const { lastExportAt, changedGames } = status;
  if (lastExportAt) {
    const since = changedGames ? `${plural(changedGames, 'game')} changed since.` : 'Nothing has changed since.';
    return `Last backup: ${formatDate(lastExportAt)} (${timeAgo(lastExportAt)}). ${since}`;
  }
  return changedGames ? `No backup yet. ${plural(changedGames, 'game')} not backed up.` : 'No backup yet.';
}

function installText(install: InstallState): string {
  if (install.standalone) return 'Installed: Scorebook opens from its own icon, full screen, and works offline.';
  if (install.justInstalled) return 'Installed. Open Scorebook from your home screen.';
  if (install.canInstall) return 'Install Scorebook to open it from your home screen, full screen, without the browser bar.';
  return 'To install, open Chrome’s ⋮ menu and tap “Add to Home screen” (or “Install app”).';
}

/** SPEC.md §3.7. Route: /settings */
export function SettingsScreen() {
  const settings = useSettings();
  const library = useLibrary();
  const backupStatus = useBackupStatus();
  const install = useInstallState();
  const counts = useLiveQuery(async () => {
    const [templates, players, games, records] = await Promise.all([
      db.templates.count(),
      db.players.count(),
      db.games.count(),
      db.records.count(),
    ]);
    return { templates, players, games, records };
  }, []);

  const [persisted, setPersisted] = useState<boolean | null>(null);
  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted, () => setPersisted(false));
  }, [install.justInstalled]);

  const [canShare] = useState(canShareBackup);
  const fileInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<BackupFile | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastId = useRef(0);
  const showToast = (message: string, undo?: () => void) => setToast({ id: ++toastId.current, message, undo });

  const save = async () => {
    setError(null);
    try {
      const name = await saveBackup();
      showToast(`Saved ${name} to your downloads.`);
    } catch {
      setError('The backup couldn’t be saved. Try again in a moment.');
    }
  };

  const share = async () => {
    setError(null);
    try {
      if (await shareBackup()) showToast('Backup shared.');
    } catch {
      setError('The backup couldn’t be shared. Use “Save backup file” instead.');
    }
  };

  const readFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // so picking the same file again still fires
    if (!file) return;
    setError(null);
    try {
      setPending(parseBackup(await file.text()));
    } catch (err) {
      setError(err instanceof BackupError ? err.message : 'That file couldn’t be opened.');
    }
  };

  const choose = async (mode: ImportMode) => {
    const backup = pending;
    if (!backup) return;
    setBusy(true);
    try {
      const result = await importBackup(backup, mode);
      setPending(null);
      showToast(importMessage(result, backup), () => {
        void restoreSnapshot(result.before).then(() => showToast('Restore undone.'));
      });
    } catch {
      setPending(null);
      setError('That backup couldn’t be restored. Nothing on this device was changed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen settings-screen">
      <ScreenHeader
        title="Settings"
        left={
          <SketchLink to="/" seedKey="settings-home">
            <BackIcon /> Home
          </SketchLink>
        }
      />

      <section className="settings-section" aria-labelledby="settings-backup">
        <h2 id="settings-backup">Backup</h2>
        <p className="settings-hint">
          Your scores are kept in this browser on this device only. Clearing Chrome’s site data or uninstalling the
          app erases them, so save a backup file now and then. A backup also moves your games to another device.
        </p>
        {backupStatus ? <p className="backup-status">{backupStatusText(backupStatus)}</p> : null}
        <div className="settings-actions">
          <SketchButton seedKey="backup-save" variant="primary" onClick={() => void save()}>
            <SaveIcon /> Save backup file
          </SketchButton>
          {canShare ? (
            <SketchButton seedKey="backup-share" onClick={() => void share()}>
              <ShareIcon /> Share backup…
            </SketchButton>
          ) : null}
          <SketchButton seedKey="backup-restore" onClick={() => fileInput.current?.click()}>
            <OpenFileIcon /> Restore from backup…
          </SketchButton>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => void readFile(e)}
        />
        {error ? (
          <p className="settings-error" role="alert">
            {error}
          </p>
        ) : null}
      </section>

      <section className="settings-section" aria-labelledby="settings-style">
        <h2 id="settings-style">Style for new cards</h2>
        <p className="settings-hint">Build a Card starts with this look. You can still change it per card.</p>
        {settings ? (
          <div className="settings-style">
            <div className="settings-style__preview">
              <TemplatePreview
                name="New card"
                winCondition="high"
                increments={[1, 5, 10]}
                allowNegative={false}
                style={settings.defaultStyle}
              />
            </div>
            <StylePicker
              value={settings.defaultStyle}
              onChange={(defaultStyle) => void updateSettings({ defaultStyle })}
              name="default-style"
            />
          </div>
        ) : null}
      </section>

      <section className="settings-section" aria-labelledby="settings-players">
        <h2 id="settings-players">Players</h2>
        <p className="settings-hint">Rename players, merge duplicates (“Ann” and “Annie”), or remove ones never used.</p>
        {library ? <PlayerManager library={library} /> : null}
      </section>

      <section className="settings-section" aria-labelledby="settings-device">
        <h2 id="settings-device">On this device</h2>
        {counts ? (
          <p className="settings-counts">
            {plural(counts.templates, 'card')} · {plural(counts.players, 'player')} ·{' '}
            {plural(counts.games, 'game')} · {plural(counts.records, 'record')}
          </p>
        ) : null}
        <p className="settings-hint">{installText(install)}</p>
        {install.canInstall ? (
          <div className="settings-actions">
            <SketchButton seedKey="install" onClick={() => void promptInstall()}>
              <InstallIcon /> Install Scorebook
            </SketchButton>
          </div>
        ) : null}
        <p className="settings-hint">
          {persisted === null
            ? 'Checking storage…'
            : persisted
              ? 'Storage is marked persistent, so the browser won’t clear it on its own.'
              : 'Storage is not marked persistent yet. Installing the app usually fixes this. Back up now and then either way.'}
        </p>
      </section>

      <ImportBackupDialog
        backup={pending}
        gamesHere={counts?.games ?? 0}
        busy={busy}
        onChoose={(mode) => void choose(mode)}
        onCancel={() => setPending(null)}
      />

      {toast ? (
        <Toast
          message={toast.message}
          actionLabel={toast.undo ? 'Undo' : undefined}
          onAction={
            toast.undo
              ? () => {
                  const undo = toast.undo;
                  setToast(null);
                  undo?.();
                }
              : undefined
          }
          onDismiss={() => setToast(null)}
          resetKey={toast.id}
          durationMs={toast.undo ? 12000 : 6000}
          placement="bottom"
        />
      ) : null}
    </div>
  );
}
