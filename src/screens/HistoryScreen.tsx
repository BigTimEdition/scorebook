import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ActionMenu } from '../components/ActionMenu';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { BackIcon, MoreIcon } from '../components/Icons';
import { RoughFrame } from '../components/RoughFrame';
import { ScreenHeader } from '../components/ScreenHeader';
import { SketchLink } from '../components/SketchButton';
import { LoadingNote } from '../components/StatusNote';
import { Toast } from '../components/Toast';
import { cleanName, deleteGame, restoreGame } from '../db/actions';
import { useLibrary } from '../db/hooks';
import type { Game } from '../db/types';
import { leaderIds } from '../game/logic';
import { scoredRoundCount } from '../game/standings';
import { formatDate, plural } from '../lib/format';
import { roughSeed } from '../lib/hash';
import { useLongPress } from '../lib/useLongPress';
import { useStrike } from '../lib/useStrike';

interface ToastState {
  id: number;
  message: string;
  undo?: () => void;
}

function listNames(names: string[], max = 2) {
  if (names.length <= max) return names.join(' & ');
  return `${names.slice(0, max).join(', ')} +${names.length - max} more`;
}

/** SPEC.md §3.5. Route: /history */
export function HistoryScreen() {
  const navigate = useNavigate();
  const library = useLibrary();
  const [templateFilter, setTemplateFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [menuFor, setMenuFor] = useState<Game | null>(null);
  const [deleting, setDeleting] = useState<Game | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastId = useRef(0);
  const { strike, isStriking } = useStrike();

  const header = (
    <ScreenHeader
      title="History"
      left={
        <SketchLink to="/" seedKey="history-home">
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

  const { games, records, templates, playerName } = library;

  // One filter option per kind of game played, named as the card is now
  // (or as it was, if the card has since been deleted).
  const options = new Map<string, string>();
  for (const g of games) {
    if (!options.has(g.templateId)) {
      options.set(g.templateId, templates.find((t) => t.id === g.templateId)?.name ?? g.templateSnapshot.name);
    }
  }
  const sortedOptions = [...options].sort((a, b) => a[1].localeCompare(b[1]));

  const q = cleanName(query).toLocaleLowerCase();
  const visible = games.filter(
    (g) =>
      (templateFilter === 'all' || g.templateId === templateFilter) &&
      (!q || g.playerIds.some((id) => playerName(id).toLocaleLowerCase().includes(q))),
  );
  const deletingRecords = deleting ? records.filter((r) => r.gameId === deleting.id).length : 0;

  const confirmDelete = () => {
    const game = deleting;
    setDeleting(null);
    if (!game) return;
    strike(game.id, async () => {
      const removed = await deleteGame(game.id);
      if (removed) {
        setToast({
          id: ++toastId.current,
          message: `${game.templateSnapshot.name} game deleted`,
          undo: () => void restoreGame(removed),
        });
      }
    });
  };

  return (
    <div className="screen history-screen">
      {header}

      {games.length === 0 ? (
        <p className="empty-note">No games yet. Start one from a card on the Home page.</p>
      ) : (
        <>
          <div className="history-filters">
            <label className="history-filter">
              <span className="history-filter__label">Game</span>
              <select
                className="sketch-select"
                value={templateFilter}
                onChange={(e) => setTemplateFilter(e.target.value)}
              >
                <option value="all">All games</option>
                {sortedOptions.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label className="history-filter history-filter--search">
              <span className="history-filter__label">Player</span>
              <input
                className="write-line"
                type="search"
                value={query}
                placeholder="Search by name"
                autoComplete="off"
                enterKeyHint="search"
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
          </div>

          <p className="history-count" role="status">
            {visible.length === games.length
              ? plural(games.length, 'game')
              : `${visible.length} of ${plural(games.length, 'game')}`}
          </p>

          {visible.length === 0 ? (
            <p className="empty-note">No games match. Try another game or name.</p>
          ) : (
            <ul className="history-list">
              {visible.map((g) => (
                <li key={g.id}>
                  <HistoryRow game={g} playerName={playerName} onMenu={setMenuFor} striking={isStriking(g.id)} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <ActionMenu
        open={menuFor !== null}
        title={menuFor ? `${menuFor.templateSnapshot.name} · ${formatDate(menuFor.startedAt)}` : ''}
        actions={
          menuFor
            ? [
                { label: 'Open score card', onSelect: () => navigate(`/games/${menuFor.id}`) },
                { label: 'Open leaderboard', onSelect: () => navigate(`/games/${menuFor.id}/display`) },
                { label: 'Delete game', destructive: true, onSelect: () => setDeleting(menuFor) },
              ]
            : []
        }
        onClose={() => setMenuFor(null)}
      />

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this game?"
        confirmLabel="Delete game"
        destructive
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleting(null)}
      >
        {deleting ? (
          <p>
            {deleting.templateSnapshot.name} from {formatDate(deleting.startedAt)}, with its scores
            {deletingRecords > 0 ? ` and ${plural(deletingRecords, 'record')}` : ''}. You can undo right after.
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

interface HistoryRowProps {
  game: Game;
  playerName: (id: string) => string;
  onMenu: (game: Game) => void;
  striking: boolean;
}

/** One game: name, date, players, winner (or "in progress"), rounds. Long-press for options. */
function HistoryRow({ game, playerName, onMenu, striking }: HistoryRowProps) {
  const longPress = useLongPress(() => onMenu(game));
  const finished = game.status === 'finished';
  const winners = (game.winnerIds ?? []).map(playerName);
  const leaders = finished ? [] : leaderIds(game).map(playerName);
  const rounds = scoredRoundCount(game);

  return (
    <div
      className={['history-row', finished && 'is-finished', striking && 'is-striking'].filter(Boolean).join(' ')}
    >
      <RoughFrame seed={roughSeed(`history:${game.id}`)} strokeWidth={1.1} roughness={1} inset={2} />
      <Link to={`/games/${game.id}`} className="history-row__link" draggable={false} {...longPress}>
        <span className="history-row__top">
          <span className="history-row__name">{game.templateSnapshot.name}</span>
          <span className="history-row__date">{formatDate(game.startedAt)}</span>
        </span>
        <span className="history-row__players">{game.playerIds.map(playerName).join(', ')}</span>
        <span className="history-row__result">
          {finished ? (
            <span className="history-row__winner">
              {winners.length > 1 ? 'Tied: ' : 'Winner: '}
              {listNames(winners)}
            </span>
          ) : (
            <span className="history-row__live">
              in progress{leaders.length > 0 ? ` · ${listNames(leaders)} leading` : ''}
            </span>
          )}
          <span className="history-row__rounds"> · {plural(rounds, 'round')}</span>
        </span>
      </Link>
      <button
        type="button"
        className="history-row__more"
        aria-label={`Options for ${game.templateSnapshot.name} on ${formatDate(game.startedAt)}`}
        onClick={() => onMenu(game)}
      >
        <MoreIcon />
      </button>
    </div>
  );
}
