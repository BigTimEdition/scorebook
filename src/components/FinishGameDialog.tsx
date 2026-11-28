import type { Game } from '../db/types';
import { leaderIds, totals } from '../game/logic';
import { formatNumber } from '../lib/format';
import { ConfirmDialog } from './ConfirmDialog';

interface FinishGameDialogProps {
  open: boolean;
  game: Game;
  /** Display names, parallel to game.playerIds. */
  names: string[];
  onConfirm: () => void;
  onCancel: () => void;
}

/** "Finish the game? Ann wins with 120." (SPEC.md §3.3 Ending.) */
export function FinishGameDialog({ open, game, names, onConfirm, onCancel }: FinishGameDialogProps) {
  const winners = leaderIds(game);
  const sums = totals(game);
  const nameOf = (id: string) => names[game.playerIds.indexOf(id)] ?? 'Unknown';
  const low = game.templateSnapshot.winCondition === 'low';

  return (
    <ConfirmDialog
      open={open}
      title="Finish the game?"
      confirmLabel="Finish game"
      cancelLabel="Keep playing"
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      <p>
        <strong>{winners.map(nameOf).join(' & ')}</strong>
        {winners.length > 1 ? ' tie for the win on ' : ' wins with '}
        <span className="digits">{winners[0] ? formatNumber(sums[winners[0]]) : '0'}</span>
        {low ? ' (lowest score wins).' : '.'}
      </p>
      <p>You can reopen it later from the ⋮ menu on the score card.</p>
    </ConfirmDialog>
  );
}
