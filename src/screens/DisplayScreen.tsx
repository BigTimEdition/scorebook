import { useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router';
import { ActionMenu } from '../components/ActionMenu';
import { DoodlePad } from '../components/DoodlePad';
import { FinishGameDialog } from '../components/FinishGameDialog';
import { BackIcon, PencilIcon, PlusIcon, TrophyIcon } from '../components/Icons';
import { Leaderboard } from '../components/Leaderboard';
import { RecordSheet } from '../components/RecordSheet';
import { RoughFrame } from '../components/RoughFrame';
import { RoundEntrySheet } from '../components/RoundEntrySheet';
import { ScreenHeader } from '../components/ScreenHeader';
import { SketchButton, SketchLink } from '../components/SketchButton';
import { LoadingNote, MissingNote } from '../components/StatusNote';
import { TargetBanner } from '../components/TargetBanner';
import { Toast } from '../components/Toast';
import { WinnerStamp } from '../components/WinnerStamp';
import { addRecord } from '../db/actions';
import { db } from '../db/db';
import type { DoodleStroke } from '../db/types';
import { useGameRecords, usePlayers } from '../db/hooks';
import {
  addRound,
  deleteRound,
  finishGame,
  hasAnyScore,
  reopenGame,
  targetReachedBy,
  totals,
} from '../game/logic';
import { scoredRoundCount, standings } from '../game/standings';
import { useGameEditor } from '../game/useGameEditor';
import { formatNumber, plural } from '../lib/format';
import { roughSeed } from '../lib/hash';
import { useWakeLock } from '../lib/useWakeLock';

/** The easter egg: tap this player's name on the leaderboard to doodle. */
const DOODLER = 'ada';

interface ToastState {
  id: number;
  message: string;
  undo?: () => void;
}

/** SPEC.md §3.4. Route: /games/:gameId/display */
export function DisplayScreen() {
  const { gameId } = useParams();
  const { game, update } = useGameEditor(gameId);
  const players = usePlayers(game?.playerIds);
  const records = useGameRecords(gameId);
  useWakeLock(Boolean(game));

  const [sheet, setSheet] = useState<'round' | 'record' | null>(null);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [justFinished, setJustFinished] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [nameMenu, setNameMenu] = useState<string | null>(null);
  const [doodling, setDoodling] = useState(false);
  const toastId = useRef(0);
  const showToast = (message: string, undo?: () => void) =>
    setToast({ id: ++toastId.current, message, undo });

  const playerIds = game?.playerIds;
  const names = useMemo(
    () => (playerIds ?? []).map((_, i) => players?.[i]?.name ?? (players ? 'Unknown' : '…')),
    [playerIds, players],
  );

  if (game === undefined) return <LoadingNote />;
  if (game === null) return <MissingNote what="game" />;

  const template = game.templateSnapshot;
  const nameOf = (id: string) => names[game.playerIds.indexOf(id)] ?? 'Unknown';
  const rows = standings(game).map((s) => ({ ...s, name: nameOf(s.playerId) }));
  const scored = hasAnyScore(game);
  const played = scoredRoundCount(game);
  const sums = totals(game);
  const finished = game.status === 'finished';
  const winners = game.winnerIds ?? [];

  const doodle = game.doodle ?? [];
  const doodlerIds = game.playerIds.filter((id) => nameOf(id).trim().toLocaleLowerCase() === DOODLER);
  const setDoodle = (change: (strokes: DoodleStroke[]) => DoodleStroke[]) =>
    update((g) => ({ ...g, doodle: change(g.doodle ?? []) }));
  const clearDoodle = () => {
    const before = doodle;
    setDoodle(() => []);
    showToast('Doodle erased', () => setDoodle(() => before));
  };

  const saveRound = (scores: Record<string, number | null>) => {
    const index = game.rounds.length;
    const reachedBefore = targetReachedBy(game).length > 0;
    update((g) => addRound(g, scores));
    setSheet(null);
    showToast(`Round ${index + 1} added`, () => update((g) => deleteRound(g, index)));
    // This round took someone to the target: offer to finish (SPEC.md §3.3).
    const after = addRound(game, scores);
    if (!reachedBefore && targetReachedBy(after).length > 0) setConfirmFinish(true);
  };

  const finish = () => {
    setConfirmFinish(false);
    update((g) => finishGame(g));
    setJustFinished(true);
    showToast('Game finished', () => update((g) => reopenGame(g)));
  };

  const saveRecord = async (playerId: string, text: string) => {
    try {
      const record = await addRecord(game, playerId, text);
      setSheet(null);
      showToast(`Record saved for ${nameOf(playerId)}`, () => {
        void db.records.delete(record.id);
      });
    } catch (error) {
      console.error('Saving the record failed', error);
      showToast('Couldn’t save that record. Please try again.');
    }
  };

  const subtitle = (
    <>
      {template.name}
      {' · '}
      {played === 0 ? 'no scores yet' : finished ? `final after ${plural(played, 'round')}` : `after round ${played}`}
      {template.targetScore ? (
        <>
          {' · first to '}
          <span className="digits">{formatNumber(template.targetScore)}</span>
        </>
      ) : null}
    </>
  );

  return (
    <div className="screen display-screen">
      <ScreenHeader
        compact
        title="Leaderboard"
        left={
          <SketchLink to={`/games/${game.id}`} seedKey="display-back" aria-label="Back to game card">
            <BackIcon />
            <span className="hide-narrow">Card</span>
          </SketchLink>
        }
        right={
          <SketchButton
            seedKey="display-add-round"
            aria-label={finished ? 'Add round scores (game finished)' : 'Add round scores'}
            title={finished ? 'This game is finished. Reopen it on the score card to add rounds.' : undefined}
            disabled={game.playerIds.length === 0 || finished}
            onClick={() => setSheet('round')}
          >
            <PlusIcon /> Round
          </SketchButton>
        }
      />

      <p className="display-meta">{subtitle}</p>
      {finished ? (
        <WinnerStamp
          names={winners.map(nameOf)}
          total={winners[0] ? sums[winners[0]] : undefined}
          animate={justFinished}
        />
      ) : (
        <TargetBanner
          game={game}
          names={names}
          action={
            <SketchButton seedKey="display-finish" variant="primary" onClick={() => setConfirmFinish(true)}>
              Finish game
            </SketchButton>
          }
        />
      )}

      <section className="display-board card-sheet" aria-label="Standings">
        <RoughFrame seed={roughSeed(`board:${game.id}`)} strokeWidth={1.4} inset={3} className="display-board__frame" />
        <Leaderboard rows={rows} hasScores={scored} tappableIds={doodlerIds} onNameTap={setNameMenu} />
        {!scored ? <p className="display-board__empty">No scores yet. Tap + Round to add the first one.</p> : null}
      </section>

      <div className="display-actions">
        <SketchButton
          seedKey="display-add-record"
          disabled={game.playerIds.length === 0}
          onClick={() => setSheet('record')}
        >
          <TrophyIcon /> Add Record
        </SketchButton>
      </div>

      {records && records.length > 0 ? (
        <section className="display-records" aria-labelledby="display-records-heading">
          <h2 id="display-records-heading">Records this game</h2>
          <ul>
            {records.map((r) => (
              <li key={r.id}>
                <strong>{nameOf(r.playerId)}</strong> {r.text}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <DoodlePad
        strokes={doodle}
        editing={doodling}
        onAddStroke={(stroke) => setDoodle((strokes) => [...strokes, stroke])}
        onUndo={() => setDoodle((strokes) => strokes.slice(0, -1))}
        onClear={clearDoodle}
        onDone={() => setDoodling(false)}
      />

      <ActionMenu
        open={nameMenu !== null}
        title={nameMenu ? nameOf(nameMenu) : ''}
        actions={[
          { label: doodle.length ? 'Doodle more' : 'Doodle', icon: <PencilIcon />, onSelect: () => setDoodling(true) },
          ...(doodle.length ? [{ label: 'Erase doodle', destructive: true, onSelect: clearDoodle }] : []),
        ]}
        onClose={() => setNameMenu(null)}
      />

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

      <FinishGameDialog
        open={confirmFinish}
        game={game}
        names={names}
        onConfirm={finish}
        onCancel={() => setConfirmFinish(false)}
      />

      {sheet === 'round' ? (
        <RoundEntrySheet
          roundNumber={game.rounds.length + 1}
          players={game.playerIds.map((id) => ({ id, name: nameOf(id), total: sums[id] ?? 0 }))}
          allowNegative={template.allowNegative}
          onSave={saveRound}
          onClose={() => setSheet(null)}
        />
      ) : null}

      {sheet === 'record' ? (
        <RecordSheet
          players={game.playerIds.map((id) => ({ id, name: nameOf(id) }))}
          onSave={saveRecord}
          onClose={() => setSheet(null)}
        />
      ) : null}
    </div>
  );
}
