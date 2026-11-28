import { useRef, useState, type KeyboardEvent } from 'react';
import { parseScoreText, sanitizeScoreText } from '../game/scoreText';
import { formatNumber } from '../lib/format';
import { ModalSheet } from './ModalSheet';

export interface RoundEntryPlayer {
  id: string;
  name: string;
  total: number;
}

interface RoundEntrySheetProps {
  roundNumber: number;
  players: RoundEntryPlayer[];
  allowNegative: boolean;
  onSave: (scores: Record<string, number | null>) => void;
  onClose: () => void;
}

/**
 * "+ Add Round Scores" (SPEC.md §3.4): every player with an input, so a
 * whole round goes in at once. Enter moves to the next player; Enter on the
 * last one saves. Mount it only while open, so each opening starts blank.
 */
export function RoundEntrySheet({
  roundNumber,
  players,
  allowNegative,
  onSave,
  onClose,
}: RoundEntrySheetProps) {
  const [values, setValues] = useState<Record<string, string>>({});
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  const scores = Object.fromEntries(players.map((p) => [p.id, parseScoreText(values[p.id] ?? '')]));
  const filled = Object.values(scores).filter((v) => v !== null).length;

  const setValue = (id: string, raw: string) =>
    setValues((current) => ({ ...current, [id]: sanitizeScoreText(raw, allowNegative) }));

  const toggleSign = (id: string, index: number) => {
    setValues((current) => {
      const text = current[id] ?? '';
      return { ...current, [id]: text.startsWith('-') ? text.slice(1) : `-${text}` };
    });
    inputs.current[index]?.focus();
  };

  const onKeyDown = (index: number) => (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || index === players.length - 1) return; // the last one submits
    e.preventDefault();
    inputs.current[index + 1]?.focus();
  };

  return (
    <ModalSheet
      open
      title={`Round ${roundNumber}`}
      submitLabel="Add round"
      submitDisabled={filled === 0}
      onSubmit={() => onSave(scores)}
      onClose={onClose}
      className="round-sheet"
    >
      <p className="modal-sheet__hint">
        Leave a box empty if that player didn’t score.
        {filled > 0 ? (
          <span className="digits">
            {' '}
            {filled} of {players.length} filled.
          </span>
        ) : null}
      </p>
      <ol className="round-entry">
        {players.map((p, i) => {
          const text = values[p.id] ?? '';
          const inputId = `round-entry-${p.id}`;
          return (
            <li key={p.id} className="round-entry__row">
              <label htmlFor={inputId} className="round-entry__who">
                <span className="round-entry__name">{p.name}</span>
                <span className="round-entry__total">
                  now <span className="digits">{formatNumber(p.total)}</span>
                </span>
              </label>
              {allowNegative ? (
                <button
                  type="button"
                  className="round-entry__sign"
                  aria-label={`Negative score for ${p.name}`}
                  aria-pressed={text.startsWith('-')}
                  onClick={() => toggleSign(p.id, i)}
                >
                  ±
                </button>
              ) : null}
              <input
                id={inputId}
                ref={(el) => {
                  inputs.current[i] = el;
                }}
                className="round-entry__input digits"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                enterKeyHint={i === players.length - 1 ? 'done' : 'next'}
                placeholder="–"
                value={text.replace('-', '−')}
                data-autofocus={i === 0 ? true : undefined}
                onChange={(e) => setValue(p.id, e.target.value)}
                onKeyDown={onKeyDown(i)}
              />
            </li>
          );
        })}
      </ol>
    </ModalSheet>
  );
}
