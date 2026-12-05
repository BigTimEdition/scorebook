import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { ActionMenu, type MenuAction } from '../components/ActionMenu';
import { BackupReminder } from '../components/BackupReminder';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { BookIcon, ClockIcon, GearIcon, TrophyIcon } from '../components/Icons';
import { ScribbleUnderline } from '../components/ScribbleUnderline';
import { SketchButton, SketchLink } from '../components/SketchButton';
import { LoadingNote } from '../components/StatusNote';
import { BuildCardTile, TemplateCard } from '../components/TemplateCard';
import { Toast } from '../components/Toast';
import { useCardRules } from '../components/useCardRules';
import { deleteTemplate, putTemplate, restoreBuiltIn } from '../db/actions';
import { builtInOriginal, isBuiltInModified } from '../db/builtins';
import { useBackupStatus, useLastGame, useTemplates } from '../db/hooks';
import type { Template } from '../db/types';
import { useStrike } from '../lib/useStrike';

interface ToastState {
  id: number;
  message: string;
  undo?: () => void;
}

/** SPEC.md §3.1 */
export function HomeScreen() {
  const navigate = useNavigate();
  const templates = useTemplates();
  const lastGame = useLastGame();
  const backupStatus = useBackupStatus();

  const [menuFor, setMenuFor] = useState<Template | null>(null);
  const [deleting, setDeleting] = useState<Template | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastId = useRef(0);
  const showToast = (message: string, undo?: () => void) =>
    setToast({ id: ++toastId.current, message, undo });
  const { strike, isStriking } = useStrike();
  const cardRules = useCardRules();

  const menuActions = (t: Template): MenuAction[] => {
    const actions: MenuAction[] = [
      { label: 'Start a game', onSelect: () => navigate(`/play/${t.id}`) },
      ...cardRules.actionsFor(t, t.id),
      { label: 'Edit', onSelect: () => navigate(`/templates/${t.id}/edit`) },
      { label: 'Duplicate', onSelect: () => navigate(`/templates/new?from=${encodeURIComponent(t.id)}`) },
    ];
    if (isBuiltInModified(t)) {
      actions.push({
        label: 'Restore original',
        onSelect: async () => {
          const edited = await restoreBuiltIn(t.id);
          const originalName = builtInOriginal(t.id)?.name ?? t.name;
          if (edited) showToast(`${originalName} restored to original`, () => void putTemplate(edited));
        },
      });
    }
    if (!t.isBuiltIn) {
      actions.push({ label: 'Delete', destructive: true, onSelect: () => setDeleting(t) });
    }
    return actions;
  };

  const confirmDelete = () => {
    const t = deleting;
    setDeleting(null);
    if (!t) return;
    strike(t.id, async () => {
      const removed = await deleteTemplate(t.id);
      if (removed) showToast(`${removed.name} deleted`, () => void putTemplate(removed));
    });
  };

  return (
    <div className="screen home-screen">
      <nav className="home-topbar" aria-label="Main">
        <SketchButton
          seedKey="nav-last-game"
          disabled={!lastGame}
          onClick={() => lastGame && navigate(`/games/${lastGame.id}`)}
          title={lastGame ? `Open ${lastGame.templateSnapshot.name}` : 'No games yet'}
        >
          <ClockIcon /> Last Game
        </SketchButton>
        <SketchLink to="/history" seedKey="nav-history">
          <BookIcon /> History
        </SketchLink>
        <SketchLink to="/records" seedKey="nav-records">
          <TrophyIcon /> Records
        </SketchLink>
        <SketchLink to="/settings" seedKey="nav-settings" round aria-label="Settings" className="home-topbar__settings">
          <GearIcon />
        </SketchLink>
      </nav>

      <header className="home-title">
        <h1>
          Scorebook
          <ScribbleUnderline />
        </h1>
        <p className="home-title__hint">Tap a card to start a new game. Press and hold for more.</p>
      </header>

      {backupStatus?.remind ? <BackupReminder status={backupStatus} onResult={(message) => showToast(message)} /> : null}

      {templates === undefined ? (
        <LoadingNote />
      ) : (
        <section className="template-grid" aria-label="Game templates">
          <BuildCardTile />
          {templates.map((t) => (
            <TemplateCard key={t.id} template={t} onMenu={setMenuFor} striking={isStriking(t.id)} />
          ))}
        </section>
      )}

      <ActionMenu
        open={menuFor !== null}
        title={menuFor?.name ?? ''}
        actions={menuFor ? menuActions(menuFor) : []}
        note={menuFor?.isBuiltIn ? 'Built-in cards can be edited and copied, but not deleted.' : undefined}
        onClose={() => setMenuFor(null)}
      />

      {cardRules.dialogs}

      <ConfirmDialog
        open={deleting !== null}
        title={`Delete ${deleting?.name ?? 'this card'}?`}
        confirmLabel="Delete card"
        destructive
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleting(null)}
      >
        <p>Games you’ve already played with it stay in History.</p>
      </ConfirmDialog>

      {toast ? (
        <Toast
          placement="bottom"
          message={toast.message}
          actionLabel={toast.undo ? 'Undo' : undefined}
          onAction={
            toast.undo
              ? () => {
                  toast.undo?.();
                  setToast(null);
                }
              : undefined
          }
          onDismiss={() => setToast(null)}
          resetKey={toast.id}
        />
      ) : null}
    </div>
  );
}
