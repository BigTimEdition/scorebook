import { useRef, useState } from 'react';
import {
  cleanName,
  deletePlayer,
  mergePlayers,
  putPlayer,
  renamePlayer,
  restorePlayer,
  undoMerge,
} from '../db/actions';
import type { LibraryData } from '../db/hooks';
import type { Player } from '../db/types';
import { sharedGames } from '../game/players';
import { plural } from '../lib/format';
import { useStrike } from '../lib/useStrike';
import { ActionMenu, type MenuAction } from './ActionMenu';
import { ConfirmDialog } from './ConfirmDialog';
import { MoreIcon } from './Icons';
import { ModalSheet } from './ModalSheet';
import { Toast } from './Toast';

const MAX_NAME_LENGTH = 24;

interface ToastState {
  id: number;
  message: string;
  undo?: () => void;
}

/** Settings → Players (SPEC.md §3.7): rename, merge duplicates, delete. */
export function PlayerManager({ library }: { library: LibraryData }) {
  const { players, games, records } = library;
  const [menuFor, setMenuFor] = useState<Player | null>(null);
  const [renaming, setRenaming] = useState<Player | null>(null);
  const [merging, setMerging] = useState<Player | null>(null);
  const [deleting, setDeleting] = useState<Player | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastId = useRef(0);
  const showToast = (message: string, undo?: () => void) => setToast({ id: ++toastId.current, message, undo });
  const { strike, isStriking } = useStrike();

  const gameCount = (id: string) => games.filter((g) => g.playerIds.includes(id)).length;
  const recordCount = (id: string) => records.filter((r) => r.playerId === id).length;
  const sorted = [...players].sort((a, b) => a.name.localeCompare(b.name));

  const menuActions = (p: Player): MenuAction[] => {
    const actions: MenuAction[] = [{ label: 'Rename', onSelect: () => setRenaming(p) }];
    if (players.length > 1) actions.push({ label: 'Merge into…', onSelect: () => setMerging(p) });
    if (gameCount(p.id) === 0) actions.push({ label: 'Delete', destructive: true, onSelect: () => setDeleting(p) });
    return actions;
  };

  return (
    <>
      {players.length === 0 ? (
        <p className="settings-hint">Players you add to games show up here.</p>
      ) : (
        <ul className="player-list">
          {sorted.map((p) => {
            const count = gameCount(p.id);
            return (
              <li key={p.id} className={isStriking(p.id) ? 'player-row is-striking' : 'player-row'}>
                <span className="player-row__name">{p.name}</span>
                <span className="player-row__meta">{count === 0 ? 'no games' : plural(count, 'game')}</span>
                <button
                  type="button"
                  className="player-row__more"
                  aria-label={`Options for ${p.name}`}
                  onClick={() => setMenuFor(p)}
                >
                  <MoreIcon />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <ActionMenu
        open={menuFor !== null}
        title={menuFor?.name ?? ''}
        actions={menuFor ? menuActions(menuFor) : []}
        note={
          menuFor && gameCount(menuFor.id) > 0
            ? `${menuFor.name} is in ${plural(gameCount(menuFor.id), 'game')}, so they can’t be deleted. Merge them into another player instead.`
            : undefined
        }
        onClose={() => setMenuFor(null)}
      />

      {renaming ? (
        <RenameSheet
          player={renaming}
          players={players}
          onClose={() => setRenaming(null)}
          onSave={async (name) => {
            const before = await renamePlayer(renaming.id, name);
            setRenaming(null);
            if (before) showToast(`Renamed to ${name}`, () => void putPlayer(before));
          }}
        />
      ) : null}

      {merging ? (
        <MergeSheet
          player={merging}
          library={library}
          onClose={() => setMerging(null)}
          onMerge={async (into) => {
            try {
              const undo = await mergePlayers(merging.id, into.id);
              setMerging(null);
              showToast(`${merging.name} merged into ${into.name}`, () => void undoMerge(undo));
            } catch (error) {
              setMerging(null);
              showToast(error instanceof Error ? error.message : 'Couldn’t merge those players.');
            }
          }}
        />
      ) : null}

      <ConfirmDialog
        open={deleting !== null}
        title={`Delete ${deleting?.name ?? 'player'}?`}
        confirmLabel="Delete player"
        destructive
        onConfirm={() => {
          const p = deleting;
          setDeleting(null);
          if (!p) return;
          strike(p.id, async () => {
            try {
              const removed = await deletePlayer(p.id);
              if (removed) showToast(`${p.name} deleted`, () => void restorePlayer(removed));
            } catch (error) {
              showToast(error instanceof Error ? error.message : 'Couldn’t delete that player.');
            }
          });
        }}
        onCancel={() => setDeleting(null)}
      >
        {deleting ? (
          <p>
            They’ll be removed from your saved players
            {recordCount(deleting.id) > 0 ? `, along with ${plural(recordCount(deleting.id), 'record')}` : ''}.
          </p>
        ) : null}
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
    </>
  );
}

function RenameSheet({
  player,
  players,
  onSave,
  onClose,
}: {
  player: Player;
  players: Player[];
  onSave: (name: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(player.name);
  const clean = cleanName(name);
  const clash = players.find((p) => p.id !== player.id && p.name.toLocaleLowerCase() === clean.toLocaleLowerCase());
  const unchanged = clean === player.name;

  return (
    <ModalSheet
      open
      title={`Rename ${player.name}`}
      submitLabel="Save"
      submitDisabled={!clean || Boolean(clash) || unchanged}
      onSubmit={() => onSave(clean)}
      onClose={onClose}
    >
      <label htmlFor="rename-player" className="field__label">
        New name
      </label>
      <input
        id="rename-player"
        className="write-line player-sheet__input"
        value={name}
        maxLength={MAX_NAME_LENGTH}
        autoComplete="off"
        autoCapitalize="words"
        enterKeyHint="done"
        data-autofocus
        onChange={(e) => setName(e.target.value)}
      />
      <p className={clash ? 'field__error' : 'field__help'}>
        {clash
          ? `There’s already a player called ${clash.name}. If they’re the same person, use Merge instead.`
          : 'Every game and record shows the new name.'}
      </p>
    </ModalSheet>
  );
}

function MergeSheet({
  player,
  library,
  onMerge,
  onClose,
}: {
  player: Player;
  library: LibraryData;
  onMerge: (into: Player) => void;
  onClose: () => void;
}) {
  const [intoId, setIntoId] = useState<string | null>(null);
  const others = library.players
    .filter((p) => p.id !== player.id)
    .sort((a, b) => a.name.localeCompare(b.name));
  const into = others.find((p) => p.id === intoId);

  return (
    <ModalSheet
      open
      title={`Merge ${player.name}`}
      submitLabel="Merge"
      submitDisabled={!into}
      onSubmit={() => into && onMerge(into)}
      onClose={onClose}
    >
      <p className="modal-sheet__hint">
        For duplicates, like “Ann” and “Annie”. {player.name}’s games, wins and records move to the player you
        pick, and {player.name} is removed.
      </p>
      <fieldset className="record-sheet__who">
        <legend>Merge into</legend>
        <div className="roster-chips">
          {others.map((p) => {
            const together = sharedGames(library.games, player.id, p.id).length > 0;
            return (
              <label
                key={p.id}
                className={together ? 'roster-chip roster-chip--radio is-disabled' : 'roster-chip roster-chip--radio'}
                title={together ? `${player.name} and ${p.name} played in the same game` : undefined}
              >
                <input
                  type="radio"
                  name="merge-into"
                  className="visually-hidden"
                  checked={intoId === p.id}
                  disabled={together}
                  onChange={() => setIntoId(p.id)}
                />
                {p.name}
                {together ? <span className="roster-chip__note"> (played together)</span> : null}
              </label>
            );
          })}
        </div>
      </fieldset>
    </ModalSheet>
  );
}
