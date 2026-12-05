import { useRef, type CSSProperties } from 'react';
import type { Standing } from '../game/standings';
import { formatNumber } from '../lib/format';
import { roughSeed } from '../lib/hash';
import { useFlipList } from '../lib/useFlipList';
import { RoughArrow } from './RoughArrow';
import { RoughFrame } from './RoughFrame';

export interface LeaderboardRow extends Standing {
  name: string;
}

interface LeaderboardProps {
  rows: LeaderboardRow[];
  /** False before any score is entered: everyone is tied, so nobody is circled. */
  hasScores: boolean;
  /** Players whose name can be tapped (looks the same as any other name). */
  tappableIds?: string[];
  onNameTap?: (playerId: string) => void;
}

function ordinal(n: number) {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
}

function movementText(movement: number | null) {
  if (!movement) return 'no change';
  const places = Math.abs(movement) === 1 ? 'place' : 'places';
  return movement > 0 ? `up ${movement} ${places}` : `down ${-movement} ${places}`;
}

/** ▲ green / ▼ red with the number of places, or a dash (SPEC.md §3.4). */
function Movement({ movement, seed }: { movement: number | null; seed: number }) {
  if (!movement) {
    return (
      <span className="lb-move lb-move--same" aria-hidden="true">
        –
      </span>
    );
  }
  const up = movement > 0;
  return (
    <span className={up ? 'lb-move lb-move--up' : 'lb-move lb-move--down'} aria-hidden="true">
      <RoughArrow direction={up ? 'up' : 'down'} seed={seed} />
      <span className="digits">{Math.abs(movement)}</span>
    </span>
  );
}

/**
 * Ranked list for Display Mode. Rows slide to their new places when the
 * order changes.
 */
export function Leaderboard({ rows, hasScores, tappableIds = [], onNameTap }: LeaderboardProps) {
  const listRef = useRef<HTMLOListElement>(null);
  useFlipList(listRef, rows.map((r) => r.playerId).join('|'));

  return (
    <ol ref={listRef} className="leaderboard" style={{ '--rows': rows.length } as CSSProperties}>
      {rows.map((row) => {
        const leading = hasScores && row.rank === 1;
        return (
          <li key={row.playerId} data-flip-key={row.playerId} className={leading ? 'lb-row is-leader' : 'lb-row'}>
            <span className="visually-hidden">
              {ordinal(row.rank)}: {row.name}, {formatNumber(row.total)} points
              {row.behind > 0 ? `, ${formatNumber(row.behind)} behind the leader` : ''}
              {row.movement !== null ? `, ${movementText(row.movement)}` : ''}.
            </span>
            <span className="lb-rank digits" aria-hidden="true">
              {row.rank}
              {leading ? (
                <RoughFrame
                  seed={roughSeed(`rank:${row.playerId}`)}
                  shape="ellipse"
                  strokeWidth={2}
                  roughness={1.5}
                  inset={2}
                  drawIn
                />
              ) : null}
            </span>
            <Movement movement={row.movement} seed={roughSeed(`move:${row.playerId}`)} />
            {onNameTap && tappableIds.includes(row.playerId) ? (
              <button type="button" className="lb-name lb-name--tap" onClick={() => onNameTap(row.playerId)}>
                {row.name}
              </button>
            ) : (
              <span className="lb-name" aria-hidden="true">
                {row.name}
              </span>
            )}
            <span className="lb-score" aria-hidden="true">
              <span className="lb-total digits">{formatNumber(row.total)}</span>
              {row.behind > 0 ? <span className="lb-behind digits">−{formatNumber(row.behind)}</span> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
