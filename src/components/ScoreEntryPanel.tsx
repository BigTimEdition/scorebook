import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  applyIncrement,
  entryDisplay,
  entryFromValue,
  entryValue,
  pressBackspace,
  pressClear,
  pressDigit,
  toggleSign,
  type Entry,
} from '../game/entry';
import { formatNumber } from '../lib/format';
import { roughSeed } from '../lib/hash';
import { BackspaceIcon, CloseIcon } from './Icons';
import { RoughFrame } from './RoughFrame';
import { SketchButton } from './SketchButton';

interface ScoreEntryPanelProps {
  roundNumber: number;
  playerName: string;
  /** The cell's current value. Every key press is written through onChange. */
  value: number | null;
  increments: number[];
  allowNegative: boolean;
  /** Last player in the round: "Next" becomes "Done". */
  isLastPlayer: boolean;
  onChange: (value: number | null) => void;
  onNext: () => void;
  onClose: () => void;
  /** Slide in (only when the sheet first opens, not on every Next). */
  entering?: boolean;
  onEntered?: () => void;
}

type KeyId = 'back' | 'sign' | 'clear' | 'next' | `${number}`;

/** Where each key sits on the 4×4 pad: [key, grid-column, grid-row]. */
function padLayout(allowNegative: boolean): [KeyId, string, string][] {
  const digits: [KeyId, string, string][] = [
    ['1', '1', '1'], ['2', '2', '1'], ['3', '3', '1'],
    ['4', '1', '2'], ['5', '2', '2'], ['6', '3', '2'],
    ['7', '1', '3'], ['8', '2', '3'], ['9', '3', '3'],
    ['back', '4', '1'],
    ['next', '4', '3 / span 2'],
  ];
  return allowNegative
    ? [...digits, ['sign', '4', '2'], ['clear', '1', '4'], ['0', '2 / span 2', '4']]
    : [...digits, ['clear', '4', '2'], ['0', '1 / span 3', '4']];
}

/**
 * Bottom sheet (portrait) / side panel (landscape) for entering one score
 * (SPEC.md §3.3 "Entering scores"). Remount it with a new `key` per cell.
 */
export function ScoreEntryPanel({
  roundNumber,
  playerName,
  value,
  increments,
  allowNegative,
  isLastPlayer,
  onChange,
  onNext,
  onClose,
  entering = false,
  onEntered,
}: ScoreEntryPanelProps) {
  const [entry, setEntry] = useState<Entry>(() => entryFromValue(value));
  const entryRef = useRef(entry);

  // The value can change from outside (e.g. Undo). Follow it.
  useEffect(() => {
    if (entryValue(entryRef.current) !== value) {
      entryRef.current = entryFromValue(value);
      setEntry(entryRef.current);
    }
  }, [value]);

  const apply = (next: Entry) => {
    entryRef.current = next;
    setEntry(next);
    const nextValue = entryValue(next);
    if (nextValue !== value) onChange(nextValue);
  };

  const press = (key: KeyId) => {
    const current = entryRef.current;
    switch (key) {
      case 'back':
        return apply(pressBackspace(current));
      case 'sign':
        return apply(toggleSign(current));
      case 'clear':
        return apply(pressClear());
      case 'next':
        return onNext();
      default:
        return apply(pressDigit(current, key));
    }
  };

  // Hardware keyboard: digits, Backspace, Delete, -, Enter, Escape.
  const pressRef = useRef(press);
  pressRef.current = press;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target instanceof Element ? e.target : null;
      if (el?.closest('input, textarea, select, [contenteditable="true"], dialog')) return;
      let key: KeyId | null = null;
      if (/^\d$/.test(e.key)) key = e.key as KeyId;
      else if (e.key === 'Backspace') key = 'back';
      else if (e.key === 'Delete') key = 'clear';
      else if (e.key === '-' && allowNegative) key = 'sign';
      else if (e.key === 'Enter') key = 'next';
      else if (e.key === 'Escape') {
        e.preventDefault();
        closeRef.current();
        return;
      }
      if (!key) return;
      e.preventDefault();
      pressRef.current(key);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [allowNegative]);

  const sortedIncs = [...new Set(increments)].filter((n) => n > 0).sort((a, b) => a - b);
  const shown = entryDisplay(entry);

  return (
    <section
      className={entering ? 'entry-panel card-sheet is-entering' : 'entry-panel card-sheet'}
      role="dialog"
      aria-labelledby="entry-panel-title"
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) onEntered?.();
      }}
    >
      <RoughFrame seed={roughSeed('entry-panel')} strokeWidth={1.4} inset={3} />
      <div className="entry-panel__head">
        <h2 className="entry-panel__who" id="entry-panel-title">
          <span className="entry-panel__round">Round {roundNumber}</span>
          <span className="entry-panel__name">{playerName}</span>
        </h2>
        <output
          className={entry.fresh && shown ? 'entry-panel__value digits is-fresh' : 'entry-panel__value digits'}
          aria-live="polite"
          aria-label={`Score: ${shown || 'blank'}`}
        >
          {shown || <span className="entry-panel__blank">–</span>}
        </output>
        <SketchButton round seedKey="entry-close" aria-label="Close" onClick={onClose}>
          <CloseIcon />
        </SketchButton>
      </div>

      <div className="entry-panel__body">
        {sortedIncs.length > 0 ? (
          <div className="entry-panel__incs" role="group" aria-label="Quick add">
            {sortedIncs.map((n, i) => {
              const count = sortedIncs.length;
              return [
                <SketchButton
                  key={`-${n}`}
                  seedKey={`inc-${n}`}
                  className="inc-key inc-key--minus digits"
                  style={{ '--portrait-order': count - 1 - i } as CSSProperties}
                  aria-label={`Subtract ${n}`}
                  onClick={() => apply(applyIncrement(entryRef.current, -n, allowNegative))}
                >
                  −{formatNumber(n)}
                </SketchButton>,
                <SketchButton
                  key={`+${n}`}
                  seedKey={`inc+${n}`}
                  className="inc-key inc-key--plus digits"
                  style={{ '--portrait-order': count + i } as CSSProperties}
                  aria-label={`Add ${n}`}
                  onClick={() => apply(applyIncrement(entryRef.current, n, allowNegative))}
                >
                  +{formatNumber(n)}
                </SketchButton>,
              ];
            })}
          </div>
        ) : null}

        <div className="entry-panel__pad">
          {padLayout(allowNegative).map(([key, col, row]) => (
            <SketchButton
              key={key}
              seedKey={`pad-${key}`}
              variant={key === 'next' ? 'primary' : 'plain'}
              className={`pad-key pad-key--${key.length === 1 ? 'digit digits' : key}`}
              style={{ gridColumn: col, gridRow: row }}
              aria-label={
                key === 'back'
                  ? 'Delete last digit'
                  : key === 'sign'
                    ? 'Plus or minus'
                    : key === 'clear'
                      ? 'Clear'
                      : key === 'next'
                        ? isLastPlayer
                          ? 'Done'
                          : 'Next player'
                        : undefined
              }
              onClick={() => press(key)}
            >
              {key === 'back' ? (
                <BackspaceIcon />
              ) : key === 'sign' ? (
                '±'
              ) : key === 'clear' ? (
                'C'
              ) : key === 'next' ? (
                isLastPlayer ? 'Done' : 'Next →'
              ) : (
                key
              )}
            </SketchButton>
          ))}
        </div>
      </div>
    </section>
  );
}
