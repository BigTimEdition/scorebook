import { useState } from 'react';
import { ModalSheet } from './ModalSheet';

export const MAX_RECORD_LENGTH = 160;

interface RecordSheetProps {
  players: { id: string; name: string }[];
  onSave: (playerId: string, text: string) => void;
  onClose: () => void;
  /** Editing an existing record: start with these. */
  initialPlayerId?: string;
  initialText?: string;
  title?: string;
}

/**
 * Add (or edit) a free-text record (SPEC.md §3.4, §3.6): pick a player,
 * write what happened. Mount it only while open, so each opening starts fresh.
 */
export function RecordSheet({
  players,
  onSave,
  onClose,
  initialPlayerId,
  initialText = '',
  title = 'Add a record',
}: RecordSheetProps) {
  const [playerId, setPlayerId] = useState<string | null>(initialPlayerId ?? null);
  const [text, setText] = useState(initialText);
  const clean = text.trim().replace(/\s+/g, ' ');

  return (
    <ModalSheet
      open
      title={title}
      submitLabel="Save"
      submitDisabled={!playerId || !clean}
      onSubmit={() => playerId && onSave(playerId, clean)}
      onClose={onClose}
      className="record-sheet"
    >
      <fieldset className="record-sheet__who">
        <legend>Who set it?</legend>
        <div className="roster-chips">
          {players.map((p) => (
            <label key={p.id} className="roster-chip roster-chip--radio">
              <input
                type="radio"
                name="record-player"
                className="visually-hidden"
                checked={playerId === p.id}
                onChange={() => setPlayerId(p.id)}
              />
              {p.name}
            </label>
          ))}
        </div>
      </fieldset>

      <label htmlFor="record-text" className="record-sheet__label">
        What happened?
      </label>
      <textarea
        id="record-text"
        className="record-sheet__text"
        rows={3}
        maxLength={MAX_RECORD_LENGTH}
        placeholder="Went out on the first hand"
        value={text}
        data-autofocus={initialText ? true : undefined}
        onChange={(e) => setText(e.target.value)}
      />
      <p className="modal-sheet__hint digits">
        {text.length}/{MAX_RECORD_LENGTH}
      </p>
    </ModalSheet>
  );
}
