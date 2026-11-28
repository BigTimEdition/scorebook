import { formatNumber } from '../lib/format';

interface WinnerStampProps {
  /** One name, or several for a tie. */
  names: string[];
  total?: number;
  /** Thump it down onto the page (only right after finishing, not on every visit). */
  animate?: boolean;
}

/** A rubber-stamp "WINNER" mark for a finished game (SPEC.md §3.3). */
export function WinnerStamp({ names, total, animate = false }: WinnerStampProps) {
  if (names.length === 0) return null;
  const tie = names.length > 1;
  return (
    <p className={animate ? 'winner-stamp is-stamping' : 'winner-stamp'} role="status">
      <span className="winner-stamp__word">{tie ? 'Tied' : 'Winner'}</span>
      <span className="winner-stamp__names">{names.join(' & ')}</span>
      {total !== undefined ? <span className="winner-stamp__total digits">{formatNumber(total)}</span> : null}
    </p>
  );
}
