import { memo, type CSSProperties, type Ref } from 'react';
import type { Game, Round } from '../db/types';
import { leaderIds, totals } from '../game/logic';
import { formatNumber } from '../lib/format';
import { roughSeed } from '../lib/hash';
import { styleClasses } from '../lib/style';
import { useLongPress } from '../lib/useLongPress';
import { PlusIcon } from './Icons';
import { RoughFrame } from './RoughFrame';

export interface CellTarget {
  /** 0-based round index. `rounds.length` is the not-yet-created next round. */
  round: number;
  playerId: string;
}

interface ScoreGridProps {
  game: Game;
  /** Display names, parallel to game.playerIds. Keep the array stable (useMemo). */
  names: string[];
  active: CellTarget | null;
  onCellTap: (round: number, playerId: string) => void;
  onRoundLongPress: (round: number) => void;
  scrollRef?: Ref<HTMLDivElement>;
  /** Finished game: no "add round" line. */
  readOnly?: boolean;
  /** A round being crossed out just before it's deleted. */
  strikingRound?: number | null;
}

/**
 * The spreadsheet (SPEC.md §3.3): players across the top, rounds down the
 * side, totals pinned to the bottom. Header row, round column and totals
 * row are CSS-sticky inside one scroll box.
 */
export function ScoreGrid({
  game,
  names,
  active,
  onCellTap,
  onRoundLongPress,
  scrollRef,
  readOnly = false,
  strikingRound = null,
}: ScoreGridProps) {
  const ids = game.playerIds;
  const sums = totals(game);
  const leaders = new Set(leaderIds(game));
  const nextRound = game.rounds.length;

  return (
    <div ref={scrollRef} className={`score-grid-scroll ${styleClasses(game.templateSnapshot.style)}`}>
      <table className="score-grid" style={{ '--players': ids.length } as CSSProperties}>
        <caption className="visually-hidden">Scores by round</caption>
        <thead>
          <tr>
            <th scope="col" className="sg-corner">
              <span aria-hidden="true">Rd</span>
              <span className="visually-hidden">Round</span>
            </th>
            {ids.map((id, i) => (
              <th key={id} scope="col" className="sg-name" title={names[i]}>
                {names[i]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {game.rounds.map((round, r) => (
            <RoundRow
              key={r}
              round={round}
              index={r}
              playerIds={ids}
              names={names}
              activePlayerId={active?.round === r ? active.playerId : null}
              onCellTap={onCellTap}
              onLongPress={onRoundLongPress}
              striking={strikingRound === r}
            />
          ))}
          {readOnly ? null : (
            <NewRoundRow
              index={nextRound}
              playerIds={ids}
              names={names}
              activePlayerId={active?.round === nextRound ? active.playerId : null}
              onCellTap={onCellTap}
            />
          )}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className="sg-total-label">
              Total
            </th>
            {ids.map((id, i) => {
              const leading = leaders.has(id);
              return (
                <td key={id} className={leading ? 'sg-total is-leader' : 'sg-total'}>
                  <span className="digits">{formatNumber(sums[id])}</span>
                  {leading ? (
                    <>
                      <RoughFrame
                        seed={roughSeed(`leader:${id}`)}
                        shape="ellipse"
                        strokeWidth={1.8}
                        roughness={1.5}
                        inset={4}
                        className="sg-leader-ring"
                        drawIn
                      />
                      <span className="visually-hidden">, {names[i]} is leading</span>
                    </>
                  ) : null}
                </td>
              );
            })}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

interface RoundRowProps {
  round: Round;
  index: number;
  playerIds: string[];
  names: string[];
  activePlayerId: string | null;
  onCellTap: (round: number, playerId: string) => void;
  onLongPress: (round: number) => void;
  striking: boolean;
}

// Memoized: typing into one cell only re-renders that cell's row.
const RoundRow = memo(function RoundRow({
  round,
  index,
  playerIds,
  names,
  activePlayerId,
  onCellTap,
  onLongPress,
  striking,
}: RoundRowProps) {
  const longPress = useLongPress(() => onLongPress(index));
  return (
    <tr className={striking ? 'is-striking' : undefined}>
      <th scope="row" className="sg-round">
        <button
          type="button"
          className="sg-round-btn digits"
          aria-label={`Round ${round.number}. Tap to enter scores, long-press to delete.`}
          {...longPress}
          onClick={() => onCellTap(index, playerIds[0])}
          onKeyDown={(e) => {
            if (e.key === 'Delete') {
              e.preventDefault();
              onLongPress(index);
            }
          }}
        >
          {round.number}
        </button>
      </th>
      {playerIds.map((id, i) => {
        const value = round.scores[id] ?? null;
        const isActive = activePlayerId === id;
        return (
          <td key={id} className={isActive ? 'sg-td is-active' : 'sg-td'}>
            <button
              type="button"
              className="sg-cell digits"
              data-cell={`${index}:${id}`}
              aria-pressed={isActive}
              aria-label={`Round ${round.number}, ${names[i]}: ${value ?? 'blank'}`}
              onClick={() => onCellTap(index, id)}
            >
              {value === null ? '' : formatNumber(value)}
            </button>
          </td>
        );
      })}
    </tr>
  );
});

interface NewRoundRowProps {
  index: number;
  playerIds: string[];
  names: string[];
  activePlayerId: string | null;
  onCellTap: (round: number, playerId: string) => void;
}

/** The "write here" line under the last round. Tapping a box starts the next round. */
const NewRoundRow = memo(function NewRoundRow({
  index,
  playerIds,
  names,
  activePlayerId,
  onCellTap,
}: NewRoundRowProps) {
  return (
    <tr className="sg-new-row">
      <th scope="row" className="sg-round">
        <button
          type="button"
          className="sg-round-btn sg-add"
          aria-label={`Add round ${index + 1}`}
          onClick={() => onCellTap(index, playerIds[0])}
        >
          <PlusIcon />
        </button>
      </th>
      {playerIds.map((id, i) => {
        const isActive = activePlayerId === id;
        return (
          <td key={id} className={isActive ? 'sg-td is-active' : 'sg-td'}>
            <button
              type="button"
              className="sg-cell sg-cell--new"
              data-cell={`${index}:${id}`}
              aria-pressed={isActive}
              aria-label={`Round ${index + 1}, ${names[i]}: blank`}
              onClick={() => onCellTap(index, id)}
            >
              {i === 0 && !activePlayerId ? <span className="sg-write-here">add round</span> : null}
            </button>
          </td>
        );
      })}
    </tr>
  );
});
