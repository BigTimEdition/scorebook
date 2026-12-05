import { useEffect, useId, useRef, useState } from 'react';
import { setHouseRules } from '../db/actions';
import { MAX_HOUSE_RULES_LENGTH } from '../game/templateDraft';
import { roughSeed } from '../lib/hash';
import { RoughFrame } from './RoughFrame';
import { SketchButton } from './SketchButton';

interface HouseRulesDialogProps {
  open: boolean;
  /** The card's name, for the title. */
  name: string;
  text: string;
  /** The card to save to, or null when it was deleted (then the rules can only be read). */
  templateId: string | null;
  onClose: () => void;
}

/**
 * A card's house rules, written large on an index card so you can hand the
 * phone to a guest. Edit them right here.
 */
export function HouseRulesDialog({ open, name, text, templateId, onClose }: HouseRulesDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setEditing(false);
      setError(null);
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const startEditing = () => {
    setDraft(text);
    setError(null);
    setEditing(true);
  };

  const save = async () => {
    if (!templateId) return;
    setSaving(true);
    try {
      await setHouseRules(templateId, draft);
      setEditing(false);
    } catch {
      setError('Couldn’t save the house rules. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const close = () => {
    if (editing && draft.trim() !== text.trim()) {
      // Don't lose a half-written rule to a stray tap on the backdrop.
      setEditing(false);
      return;
    }
    onClose();
  };

  return (
    <dialog
      ref={ref}
      className="confirm-dialog house-rules paper paper-index-card ink-blue-pen font-patrick-hand"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !editing) onClose();
      }}
    >
      {open ? (
        <div className="confirm-dialog__body">
          <RoughFrame seed={roughSeed(`house-rules:${name}`)} strokeWidth={1.5} inset={4} />
          <h2 id={titleId}>House rules · {name}</h2>

          {editing ? (
            <>
              <label htmlFor={`${titleId}-text`} className="visually-hidden">
                House rules for {name}
              </label>
              <textarea
                id={`${titleId}-text`}
                className="lined-textarea house-rules__input"
                value={draft}
                maxLength={MAX_HOUSE_RULES_LENGTH}
                rows={8}
                placeholder="e.g. Jokers are wild. You can’t go out on your first turn."
                autoFocus
                onChange={(e) => setDraft(e.target.value)}
              />
              {error ? (
                <p className="field__error" role="alert">
                  {error}
                </p>
              ) : null}
              <div className="confirm-dialog__actions">
                <SketchButton seedKey="house-rules-cancel" disabled={saving} onClick={() => setEditing(false)}>
                  Cancel
                </SketchButton>
                <SketchButton seedKey="house-rules-save" variant="primary" disabled={saving} onClick={() => void save()}>
                  Save
                </SketchButton>
              </div>
            </>
          ) : (
            <>
              {text.trim() ? (
                <p className="house-rules__text">{text.trim()}</p>
              ) : (
                <p className="house-rules__empty">
                  No house rules yet. Write down how you play {name} at your table, so guests can catch up quickly.
                </p>
              )}
              <div className="confirm-dialog__actions">
                {templateId ? (
                  <SketchButton seedKey="house-rules-edit" onClick={startEditing}>
                    {text.trim() ? 'Edit' : 'Write house rules'}
                  </SketchButton>
                ) : null}
                <SketchButton seedKey="house-rules-done" variant="primary" onClick={onClose} autoFocus>
                  Done
                </SketchButton>
              </div>
            </>
          )}
        </div>
      ) : null}
    </dialog>
  );
}
