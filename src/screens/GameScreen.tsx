import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { ActionMenu, type MenuAction } from '../components/ActionMenu';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { FinishGameDialog } from '../components/FinishGameDialog';
import { BackIcon, LeaderboardIcon, MoreIcon } from '../components/Icons';
import { Leaderboard } from '../components/Leaderboard';
import { RoughFrame } from '../components/RoughFrame';
import { ScoreEntryPanel } from '../components/ScoreEntryPanel';
import { ScoreGrid, type CellTarget } from '../components/ScoreGrid';
import { ScreenHeader } from '../components/ScreenHeader';
import { SketchButton, SketchLink } from '../components/SketchButton';
import { LoadingNote, MissingNote } from '../components/StatusNote';
import { TargetBanner } from '../components/TargetBanner';
import { Toast } from '../components/Toast';
import { useCardRules } from '../components/useCardRules';
import { WinnerStamp } from '../components/WinnerStamp';
import { db } from '../db/db';
import { usePlayers, useTemplate } from '../db/hooks';
import type { Game } from '../db/types';
import {
  deleteRound,
  finishGame,
  hasAnyScore,
  insertRound,
  leaderIds,
  reopenGame,
  revertScore,
  scoreAt,
  setScore,
  targetReachedBy,
  totals,
} from '../game/logic';
import { standings } from '../game/standings';
import { useGameEditor } from '../game/useGameEditor';
import { formatDate, formatNumber } from '../lib/format';
import { roughSeed } from '../lib/hash';
import { useStrike } from '../lib/useStrike';
import { useWakeLock } from '../lib/useWakeLock';

const lockedNotice = 'This game is finished. Reopen it from the ⋮ menu to change scores.';

/** What the open cell held when the sheet arrived on it, for undo. */
interface OpenedCell {
  before: number | null;
  /** The cell was in the next, not-yet-created round. */
  roundWasNew: boolean;
}

/** SPEC.md §3.3. Route: /games/:gameId */
export function GameScreen() {
  const { gameId } = useParams();
  const navigate = useNavigate();
  const { game, gameRef, update, undoEntry, setUndo, undo } = useGameEditor(gameId);
  const players = usePlayers(game?.playerIds);
  // The saved card (for its rule book link and house rules); null if it was deleted.
  const liveTemplate = useTemplate(game?.templateId);
  const cardRules = useCardRules();
  useWakeLock(Boolean(game));

  const playerIds = game?.playerIds;
  const names = useMemo(
    () => (playerIds ?? []).map((_, i) => players?.[i]?.name ?? (players ? 'Unknown' : '…')),
    [playerIds, players],
  );
  const namesRef = useRef(names);
  useEffect(() => {
    namesRef.current = names;
  }, [names]);

  const [target, setTarget] = useState<CellTarget | null>(null);
  const targetRef = useRef<CellTarget | null>(null);
  const openedRef = useRef<OpenedCell | null>(null);
  const [deleteIndex, setDeleteIndex] = useState<number | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [panelEntering, setPanelEntering] = useState(false);
  const [justFinished, setJustFinished] = useState(false);
  // Offer "Finish game" once, when a round that reaches the target is completed.
  const finishOffered = useRef(false);
  const { strike, isStriking } = useStrike();
  const scrollRef = useRef<HTMLDivElement>(null);

  /** Leaving a cell: if its value changed, that change becomes the undoable one. */
  const finishCell = useCallback(() => {
    const g = gameRef.current;
    const t = targetRef.current;
    const opened = openedRef.current;
    if (!g || !t || !opened) return;
    const after = scoreAt(g, t.round, t.playerId);
    if (after === opened.before) return;
    const name = namesRef.current[g.playerIds.indexOf(t.playerId)] ?? 'Player';
    const { round, playerId } = t;
    const { before, roundWasNew } = opened;
    setUndo({
      label: `Round ${round + 1} · ${name}: ${after === null ? 'cleared' : formatNumber(after)}`,
      revert: (current) => revertScore(current, round, playerId, before, roundWasNew),
    });
  }, [gameRef, setUndo]);

  const goTo = useCallback(
    (next: CellTarget | null) => {
      finishCell();
      const g = gameRef.current;
      if (!targetRef.current && next) setPanelEntering(true);
      targetRef.current = next;
      openedRef.current =
        next && g
          ? { before: scoreAt(g, next.round, next.playerId), roundWasNew: next.round >= g.rounds.length }
          : null;
      setTarget(next);
    },
    [finishCell, gameRef],
  );

  // A finished game is read-only until it's reopened.
  const onCellTap = useCallback(
    (round: number, playerId: string) => {
      if (gameRef.current?.status === 'finished') setNotice(lockedNotice);
      else goTo({ round, playerId });
    },
    [goTo, gameRef],
  );
  const onRoundLongPress = useCallback(
    (round: number) => {
      if (gameRef.current?.status === 'finished') setNotice(lockedNotice);
      else setDeleteIndex(round);
    },
    [gameRef],
  );

  // If an undo removed the round the sheet was on, close the sheet.
  useEffect(() => {
    if (game && target && target.round > game.rounds.length) {
      targetRef.current = null;
      openedRef.current = null;
      setTarget(null);
    }
  }, [game, target]);

  // Keep the active cell visible, clear of the sticky header, column and totals.
  const roundCount = game?.rounds.length;
  useEffect(() => {
    if (!target) return;
    const frame = requestAnimationFrame(() => {
      const selector = `[data-cell="${CSS.escape(`${target.round}:${target.playerId}`)}"]`;
      scrollRef.current
        ?.querySelector<HTMLElement>(selector)
        ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
    return () => cancelAnimationFrame(frame);
  }, [target, roundCount]);

  if (game === undefined) return <LoadingNote />;
  if (game === null) return <MissingNote what="game" />;

  const template = game.templateSnapshot;

  if (game.playerIds.length === 0) {
    return (
      <div className="screen">
        <div className="status-note">
          <p>This game has no players, so there's nothing to score.</p>
          <SketchButton
            seedKey="delete-empty-game"
            onClick={async () => {
              await db.games.delete(game.id);
              navigate('/', { replace: true });
            }}
          >
            Delete it and go Home
          </SketchButton>
        </div>
      </div>
    );
  }

  const activeIndex = target ? game.playerIds.indexOf(target.playerId) : -1;
  const targetReached = targetReachedBy(game).length > 0;
  const finished = game.status === 'finished';
  const nameOf = (id: string) => names[game.playerIds.indexOf(id)] ?? 'Unknown';
  const sums = totals(game);
  const winners = finished ? (game.winnerIds ?? []) : leaderIds(game);

  const finish = () => {
    setConfirmFinish(false);
    goTo(null);
    update((g) => finishGame(g));
    setJustFinished(true);
    setUndo({ label: 'Game finished', revert: (current) => reopenGame(current) });
  };

  const reopen = () => {
    const before: Pick<Game, 'winnerIds' | 'finishedAt'> = {
      winnerIds: game.winnerIds,
      finishedAt: game.finishedAt,
    };
    update((g) => reopenGame(g));
    setUndo({ label: 'Game reopened', revert: (current) => ({ ...current, status: 'finished', ...before }) });
  };

  const menuActions: MenuAction[] = [
    ...cardRules.actionsFor(liveTemplate ?? template, liveTemplate ? liveTemplate.id : null),
    ...(finished
      ? [{ label: 'Reopen game', onSelect: reopen }]
      : hasAnyScore(game)
        ? [{ label: 'Finish game…', onSelect: () => setConfirmFinish(true) }]
        : []),
  ];

  const onChange = (value: number | null) => {
    const t = targetRef.current;
    if (!t) return;
    update((g) => setScore(g, t.round, t.playerId, value));
  };

  const onNext = () => {
    const t = targetRef.current;
    if (!t) return;
    const i = game.playerIds.indexOf(t.playerId);
    if (i >= 0 && i < game.playerIds.length - 1) {
      goTo({ round: t.round, playerId: game.playerIds[i + 1] });
      return;
    }
    goTo(null);
    // "End the game when someone hits the target" (SPEC.md §3.3): once the
    // round that got them there is complete, offer to finish. Only once.
    const latest = gameRef.current;
    if (latest && !finishOffered.current && targetReachedBy(latest).length > 0) {
      finishOffered.current = true;
      setConfirmFinish(true);
    }
  };

  const confirmDelete = () => {
    const index = deleteIndex;
    setDeleteIndex(null);
    if (index === null) return;
    goTo(null);
    const removed = gameRef.current?.rounds[index];
    if (!removed) return;
    // Cross the row out, then remove it.
    strike(`round:${index}`, () => {
      update((g) => deleteRound(g, index));
      setUndo({
        label: `Round ${index + 1} deleted`,
        revert: (current) => insertRound(current, index, removed),
      });
    });
  };

  const strikingRound = game.rounds.findIndex((_, i) => isStriking(`round:${i}`));
  const standingRows = standings(game).map((s) => ({ ...s, name: nameOf(s.playerId) }));

  const subtitle = (
    <>
      {formatDate(game.startedAt)}
      {template.targetScore ? (
        <>
          {' · first to '}
          <span className="digits">{formatNumber(template.targetScore)}</span>
        </>
      ) : null}
    </>
  );

  return (
    <div className={target ? 'screen game-screen has-panel' : 'screen game-screen'}>
      <ScreenHeader
        compact
        title={template.name}
        subtitle={subtitle}
        left={
          <SketchLink to="/" seedKey="game-home" aria-label="Home">
            <BackIcon />
            <span className="hide-narrow">Home</span>
          </SketchLink>
        }
        right={
          <span className="header-actions">
            <SketchLink
              to={`/games/${game.id}/display`}
              seedKey="game-display"
              round
              aria-label="Display mode (leaderboard)"
            >
              <LeaderboardIcon />
            </SketchLink>
            <SketchButton seedKey="game-more" round aria-label="Game options" onClick={() => setMenuOpen(true)}>
              <MoreIcon />
            </SketchButton>
          </span>
        }
      />

      {finished ? (
        <WinnerStamp
          names={winners.map(nameOf)}
          total={winners[0] ? sums[winners[0]] : undefined}
          animate={justFinished}
        />
      ) : targetReached ? (
        <TargetBanner
          game={game}
          names={names}
          action={
            <SketchButton seedKey="banner-finish" variant="primary" onClick={() => setConfirmFinish(true)}>
              Finish game
            </SketchButton>
          }
        />
      ) : game.rounds.length === 0 && !target ? (
        <p className="game-banner game-banner--hint">Tap a box to write the first score.</p>
      ) : null}

      <div className="game-body">
        <div className="score-sheet card-sheet">
          <RoughFrame seed={roughSeed(`sheet:${game.id}`)} strokeWidth={1.4} inset={2} className="score-sheet__frame" />
          <ScoreGrid
            game={game}
            names={names}
            active={target}
            onCellTap={onCellTap}
            onRoundLongPress={onRoundLongPress}
            scrollRef={scrollRef}
            readOnly={finished}
            strikingRound={strikingRound >= 0 ? strikingRound : null}
          />
          {undoEntry ? (
            <Toast
              message={undoEntry.label}
              actionLabel="Undo"
              onAction={undo}
              onDismiss={() => setUndo(null)}
              resetKey={undoEntry}
            />
          ) : notice ? (
            <Toast message={notice} onDismiss={() => setNotice(null)} resetKey={notice} durationMs={4000} />
          ) : null}
        </div>

        {/* Tablet landscape: live standings beside the grid (SPEC.md §3.3). Elsewhere
            this wrapper disappears from layout and only the entry sheet shows. */}
        <aside className="game-side" aria-label="Standings and score entry">
          <section className="game-side__board card-sheet" aria-label="Live standings">
            <RoughFrame seed={roughSeed(`side:${game.id}`)} strokeWidth={1.3} inset={3} />
            <h2 className="game-side__title">Standings</h2>
            <Leaderboard rows={standingRows} hasScores={hasAnyScore(game)} />
          </section>

          {target ? (
            <ScoreEntryPanel
              key={`${target.round}:${target.playerId}`}
              roundNumber={target.round + 1}
              playerName={names[activeIndex] ?? ''}
              value={scoreAt(game, target.round, target.playerId)}
              increments={template.increments}
              allowNegative={template.allowNegative}
              isLastPlayer={activeIndex === game.playerIds.length - 1}
              onChange={onChange}
              onNext={onNext}
              onClose={() => goTo(null)}
              entering={panelEntering}
              onEntered={() => setPanelEntering(false)}
            />
          ) : null}
        </aside>
      </div>

      <ConfirmDialog
        open={deleteIndex !== null}
        title={`Delete round ${deleteIndex === null ? '' : deleteIndex + 1}?`}
        confirmLabel="Delete round"
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setDeleteIndex(null)}
      >
        <p>Its scores come off everyone's totals. You can undo right after.</p>
      </ConfirmDialog>

      <FinishGameDialog
        open={confirmFinish}
        game={game}
        names={names}
        onConfirm={finish}
        onCancel={() => setConfirmFinish(false)}
      />

      <ActionMenu
        open={menuOpen}
        title={template.name}
        actions={menuActions}
        note={!finished && !hasAnyScore(game) ? 'Enter some scores before finishing the game.' : undefined}
        onClose={() => setMenuOpen(false)}
      />

      {cardRules.dialogs}
    </div>
  );
}
