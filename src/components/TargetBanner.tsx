import type { ReactNode } from 'react';
import type { Game } from '../db/types';
import { targetReachedBy } from '../game/logic';
import { formatNumber } from '../lib/format';

interface TargetBannerProps {
  game: Game;
  /** Display names, parallel to game.playerIds. */
  names: string[];
  /** e.g. a Finish game button. */
  action?: ReactNode;
}

/** "Ann reached 500. Game over!" once anyone hits the template's target score. */
export function TargetBanner({ game, names, action }: TargetBannerProps) {
  const target = game.templateSnapshot.targetScore;
  const reached = targetReachedBy(game);
  if (!target || reached.length === 0) return null;

  const who = reached.map((id) => names[game.playerIds.indexOf(id)] ?? 'Someone');
  const label = who.length <= 2 ? who.join(' & ') : `${who[0]} + ${who.length - 1} more`;

  return (
    <div className="game-banner game-banner--target" role="status">
      <span className="game-banner__text">
        <strong>{label}</strong> reached <span className="digits">{formatNumber(target)}</span>. Game over!
      </span>
      {action}
    </div>
  );
}
