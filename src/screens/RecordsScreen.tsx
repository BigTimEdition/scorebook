import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { BackIcon } from '../components/Icons';
import { RecordSheet } from '../components/RecordSheet';
import { RoughFrame } from '../components/RoughFrame';
import { ScreenHeader } from '../components/ScreenHeader';
import { SketchLink } from '../components/SketchButton';
import { LoadingNote } from '../components/StatusNote';
import { Toast } from '../components/Toast';
import { deleteRecord, putRecord, updateRecord } from '../db/actions';
import { useLibrary } from '../db/hooks';
import type { MiscRecord } from '../db/types';
import { buildRecordGroups, type RecordGroup } from '../game/recordGroups';
import type { RecordValue } from '../game/records';
import { formatDate, formatNumber, plural } from '../lib/format';
import { roughSeed, stableTilt } from '../lib/hash';
import { styleClasses } from '../lib/style';
import { useStrike } from '../lib/useStrike';

interface ToastState {
  id: number;
  message: string;
  undo?: () => void;
}

/** SPEC.md §3.6. Route: /records */
export function RecordsScreen() {
  const library = useLibrary();
  const [editing, setEditing] = useState<MiscRecord | null>(null);
  const [deleting, setDeleting] = useState<MiscRecord | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastId = useRef(0);
  const showToast = (message: string, undo?: () => void) => setToast({ id: ++toastId.current, message, undo });
  const { strike, isStriking } = useStrike();

  const groups = useMemo(
    () => (library ? buildRecordGroups(library.games, library.records, library.templates) : []),
    [library],
  );

  const header = (
    <ScreenHeader
      title="Records"
      left={
        <SketchLink to="/" seedKey="records-home">
          <BackIcon /> Home
        </SketchLink>
      }
    />
  );

  if (!library) {
    return (
      <div className="screen">
        {header}
        <LoadingNote />
      </div>
    );
  }

  const { playerName } = library;

  // Who can be picked when editing a record: the players of its game, or of its game type.
  const editPlayers = (record: MiscRecord) => {
    const game = library.games.find((g) => g.id === record.gameId);
    const ids = game?.playerIds ?? groups.find((g) => g.templateId === record.templateId)?.playerIds ?? [record.playerId];
    return ids.map((id) => ({ id, name: playerName(id) }));
  };

  const confirmDelete = () => {
    const record = deleting;
    setDeleting(null);
    if (!record) return;
    strike(record.id, async () => {
      const removed = await deleteRecord(record.id);
      if (removed) showToast('Record deleted', () => void putRecord(removed));
    });
  };

  return (
    <div className="screen records-screen">
      {header}

      {groups.length === 0 ? (
        <div className="empty-note">
          <p>No records yet.</p>
          <p>
            Finish a game (⋮ menu on its score card) to start keeping wins, best games and streaks. Add your own
            records from a game’s leaderboard.
          </p>
        </div>
      ) : (
        <p className="records-intro">Wins, bests and streaks count finished games.</p>
      )}

      {groups.map((group) => (
        <RecordGroupCard
          key={group.templateId}
          group={group}
          playerName={playerName}
          onEdit={setEditing}
          onDelete={setDeleting}
          isStriking={isStriking}
        />
      ))}

      {editing ? (
        <RecordSheet
          title="Edit record"
          players={editPlayers(editing)}
          initialPlayerId={editing.playerId}
          initialText={editing.text}
          onClose={() => setEditing(null)}
          onSave={async (playerId, text) => {
            const before = editing;
            await updateRecord(before.id, { playerId, text });
            setEditing(null);
            showToast('Record updated', () => void putRecord(before));
          }}
        />
      ) : null}

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this record?"
        confirmLabel="Delete record"
        destructive
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleting(null)}
      >
        {deleting ? (
          <p>
            “{deleting.text}” ({playerName(deleting.playerId)})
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
    </div>
  );
}

interface RecordGroupCardProps {
  group: RecordGroup;
  playerName: (id: string) => string;
  onEdit: (record: MiscRecord) => void;
  onDelete: (record: MiscRecord) => void;
  isStriking: (id: string) => boolean;
}

/** "Ann", "Ann & Ben", "Ann, Ben +3 more". */
function holderNames(ids: string[], playerName: (id: string) => string) {
  const unique = [...new Set(ids)];
  const names = unique.map(playerName);
  if (names.length <= 2) return names.join(' & ');
  return `${names.slice(0, 2).join(', ')} +${names.length - 2} more`;
}

function RecordLine<H extends { playerId: string; gameId?: string }>({
  label,
  record,
  describe,
  playerName,
  gameIds,
}: {
  label: string;
  record: RecordValue<H> | null;
  describe: (value: number, first: H) => ReactNode;
  playerName: (id: string) => string;
  gameIds: Set<string>;
}) {
  if (!record) return null;
  const first = record.holders[0];
  return (
    <div className="records-line">
      <dt>{label}</dt>
      <dd>
        <span className="records-line__who">{holderNames(record.holders.map((h) => h.playerId), playerName)}</span>
        <span className="records-line__what">{describe(record.value, first)}</span>
        {first.gameId && gameIds.has(first.gameId) ? (
          <Link className="records-line__link" to={`/games/${first.gameId}`}>
            see game
          </Link>
        ) : null}
      </dd>
    </div>
  );
}

function RecordGroupCard({ group, playerName, onEdit, onDelete, isStriking }: RecordGroupCardProps) {
  const r = group.records;
  const high = group.winCondition === 'high';
  const statsFor = new Map(r.players.map((p) => [p.playerId, p]));
  const n = (v: number) => <span className="digits">{formatNumber(v)}</span>;

  return (
    <details
      className={`records-group card-sheet ${styleClasses(group.style)}`}
      style={{ '--tilt': `${stableTilt(group.templateId) / 3}deg` } as CSSProperties}
      open
    >
      <RoughFrame seed={roughSeed(`records:${group.templateId}`)} strokeWidth={1.4} inset={5} />
      <summary className="records-group__head">
        <span className="records-group__name">{group.name}</span>
        <span className="records-group__meta">
          {plural(r.finishedGames, 'finished game')} · {high ? '↑ high wins' : '↓ low wins'}
        </span>
      </summary>

      {r.finishedGames > 0 ? (
        <dl className="records-lines">
          <RecordLine
            label="Most wins"
            record={r.mostWins}
            playerName={playerName}
            gameIds={group.gameIds}
            describe={(v) => <>{n(v)} {v === 1 ? 'win' : 'wins'}</>}
          />
          <RecordLine
            label={high ? 'Best game' : 'Best game (lowest)'}
            record={r.bestGame}
            playerName={playerName}
            gameIds={group.gameIds}
            describe={(v) => n(v)}
          />
          <RecordLine
            label={high ? 'Best round' : 'Best round (lowest)'}
            record={r.bestRound}
            playerName={playerName}
            gameIds={group.gameIds}
            describe={(v, first) => (
              <>
                {n(v)} <span className="records-line__note">in round {first.round}</span>
              </>
            )}
          />
          <RecordLine
            label="Biggest win"
            record={r.biggestMargin}
            playerName={playerName}
            gameIds={group.gameIds}
            describe={(v) => <>by {n(v)}</>}
          />
          <RecordLine
            label="Longest streak"
            record={r.longestStreak && r.longestStreak.value >= 2 ? r.longestStreak : null}
            playerName={playerName}
            gameIds={group.gameIds}
            describe={(v) => <>{n(v)} in a row</>}
          />
        </dl>
      ) : (
        <p className="records-group__empty">No finished games yet. Finish one to start the record book.</p>
      )}

      <h3 className="records-group__sub">By player</h3>
      <ul className="records-players">
        {group.playerIds.map((id) => {
          const s = statsFor.get(id);
          const misc = group.misc.filter((m) => m.playerId === id);
          return (
            <li key={id} className="records-player">
              <h4 className="records-player__name">{playerName(id)}</h4>
              {s ? (
                <p className="records-player__stats">
                  {n(s.wins)} of {n(s.games)} {s.games === 1 ? 'game' : 'games'} won
                  {s.bestGame !== null ? <> · best game {n(s.bestGame)}</> : null}
                  {s.bestRound !== null ? <> · best round {n(s.bestRound)}</> : null}
                  {s.longestStreak > 1 ? <> · {n(s.longestStreak)} wins in a row</> : null}
                </p>
              ) : null}
              {misc.length > 0 ? (
                <ul className="misc-list">
                  {misc.map((m) => (
                    <li key={m.id} className={isStriking(m.id) ? 'misc-item is-striking' : 'misc-item'}>
                      <p className="misc-item__text">“{m.text}”</p>
                      <p className="misc-item__meta">
                        {formatDate(m.createdAt)}
                        {m.gameId && group.gameIds.has(m.gameId) ? (
                          <>
                            {' · '}
                            <Link to={`/games/${m.gameId}`}>from this game</Link>
                          </>
                        ) : null}
                        <span className="misc-item__actions">
                          <button type="button" className="text-btn" onClick={() => onEdit(m)}>
                            Edit
                          </button>
                          <button type="button" className="text-btn text-btn--danger" onClick={() => onDelete(m)}>
                            Delete
                          </button>
                        </span>
                      </p>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
    </details>
  );
}
