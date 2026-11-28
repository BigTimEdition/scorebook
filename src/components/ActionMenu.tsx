import { useEffect, useId, useRef, type ReactNode } from 'react';
import { roughSeed } from '../lib/hash';
import { RoughFrame } from './RoughFrame';

export interface MenuAction {
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  destructive?: boolean;
}

interface ActionMenuProps {
  open: boolean;
  title: string;
  actions: MenuAction[];
  /** Small print under the actions, e.g. why something isn't offered. */
  note?: string;
  onClose: () => void;
}

/** A list of actions for one item, on a slip of paper (native <dialog>). */
export function ActionMenu({ open, title, actions, note, onClose }: ActionMenuProps) {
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
      className="action-menu"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {open ? (
        <div className="action-menu__body">
          <RoughFrame seed={roughSeed(`menu:${title}`)} strokeWidth={1.4} inset={4} />
          <h2 id={titleId} className="action-menu__title">
            {title}
          </h2>
          <ul className="action-menu__list">
            {actions.map((a) => (
              <li key={a.label}>
                <button
                  type="button"
                  className={a.destructive ? 'action-menu__item is-destructive' : 'action-menu__item'}
                  onClick={() => {
                    onClose();
                    a.onSelect();
                  }}
                >
                  {a.icon}
                  <span>{a.label}</span>
                </button>
              </li>
            ))}
          </ul>
          {note ? <p className="action-menu__note">{note}</p> : null}
          <button type="button" className="action-menu__item action-menu__cancel" onClick={onClose}>
            Cancel
          </button>
        </div>
      ) : null}
    </dialog>
  );
}
