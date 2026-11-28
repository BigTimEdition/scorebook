import { useEffect, useRef, type ReactNode } from 'react';
import { roughSeed } from '../lib/hash';
import { UndoIcon } from './Icons';
import { RoughFrame } from './RoughFrame';

interface ToastProps {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Icon before the action label. Defaults to the undo arrow. */
  actionIcon?: ReactNode;
  /** Adds a second button (e.g. "Later") that dismisses the toast. */
  dismissLabel?: string;
  onDismiss: () => void;
  /** Restart the timer whenever this changes (e.g. a new undo entry). */
  resetKey?: unknown;
  /** Auto-dismiss delay. `null` keeps the toast until a button is tapped. */
  durationMs?: number | null;
  /** Top of the screen (default) or bottom, wherever it covers less. */
  placement?: 'top' | 'bottom';
}

/** A small sticky note at the top of the screen, with an optional action. */
export function Toast({
  message,
  actionLabel,
  onAction,
  actionIcon = <UndoIcon />,
  dismissLabel,
  onDismiss,
  resetKey,
  durationMs = 6000,
  placement = 'top',
}: ToastProps) {
  const dismissRef = useRef(onDismiss);
  useEffect(() => {
    dismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (durationMs === null) return;
    const timer = window.setTimeout(() => dismissRef.current(), durationMs);
    return () => window.clearTimeout(timer);
  }, [resetKey, durationMs]);

  return (
    <div className={placement === 'bottom' ? 'toast toast--bottom' : 'toast'} role="status" aria-live="polite">
      <RoughFrame seed={roughSeed('toast')} strokeWidth={1.2} roughness={1.4} inset={2} />
      <span className="toast__message">{message}</span>
      {actionLabel && onAction ? (
        <button type="button" className="toast__action" onClick={onAction}>
          {actionIcon} {actionLabel}
        </button>
      ) : null}
      {dismissLabel ? (
        <button type="button" className="toast__action toast__action--quiet" onClick={onDismiss}>
          {dismissLabel}
        </button>
      ) : null}
    </div>
  );
}
