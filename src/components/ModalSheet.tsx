import { useEffect, useId, useRef, type FormEvent, type ReactNode } from 'react';
import { roughSeed } from '../lib/hash';
import { RoughFrame } from './RoughFrame';
import { SketchButton } from './SketchButton';

interface ModalSheetProps {
  open: boolean;
  title: string;
  submitLabel: string;
  submitDisabled?: boolean;
  onSubmit: () => void;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}

/**
 * A modal form on a sheet of paper (native <dialog>).
 * Cancel and Save sit at the top, so the on-screen keyboard never hides them.
 * Content is only mounted while open. Mark the field that should get focus
 * (and the keyboard) on open with `data-autofocus`.
 */
export function ModalSheet({
  open,
  title,
  submitLabel,
  submitDisabled = false,
  onSubmit,
  onClose,
  children,
  className,
}: ModalSheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!submitDisabled) onSubmit();
  };

  return (
    <dialog
      ref={ref}
      className={className ? `modal-sheet ${className}` : 'modal-sheet'}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault(); // Escape: close through React state
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose(); // tap on the backdrop
      }}
    >
      {open ? (
        <form className="modal-sheet__form" onSubmit={submit} noValidate>
          <RoughFrame seed={roughSeed(`sheet:${title}`)} strokeWidth={1.4} inset={4} />
          <header className="modal-sheet__head">
            <SketchButton seedKey="sheet-cancel" onClick={onClose}>
              Cancel
            </SketchButton>
            <h2 id={titleId} className="modal-sheet__title">
              {title}
            </h2>
            <SketchButton type="submit" seedKey="sheet-save" variant="primary" disabled={submitDisabled}>
              {submitLabel}
            </SketchButton>
          </header>
          <div className="modal-sheet__body">{children}</div>
        </form>
      ) : null}
    </dialog>
  );
}
