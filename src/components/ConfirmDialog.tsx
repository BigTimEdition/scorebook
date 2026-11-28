import { useEffect, useId, useRef, type ReactNode } from 'react';
import { roughSeed } from '../lib/hash';
import { RoughFrame } from './RoughFrame';
import { SketchButton } from './SketchButton';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** A modal yes/no question on an index card. Uses the native <dialog>. */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="confirm-dialog paper paper-index-card ink-black-pen font-patrick-hand"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault(); // Escape key: let React state close it
        onCancel();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel(); // tap on the backdrop
      }}
    >
      {open ? (
        <div className="confirm-dialog__body">
          <RoughFrame seed={roughSeed(`confirm:${title}`)} strokeWidth={1.5} inset={4} />
          <h2 id={titleId}>{title}</h2>
          {children ? <div className="confirm-dialog__text">{children}</div> : null}
          <div className="confirm-dialog__actions">
            <SketchButton seedKey="confirm-cancel" onClick={onCancel} autoFocus>
              {cancelLabel}
            </SketchButton>
            <SketchButton
              seedKey="confirm-ok"
              variant={destructive ? 'danger' : 'primary'}
              onClick={onConfirm}
            >
              {confirmLabel}
            </SketchButton>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
