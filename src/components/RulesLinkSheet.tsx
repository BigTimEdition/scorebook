import { useState } from 'react';
import { setRulesUrl } from '../db/actions';
import { parseRulesUrl } from '../game/templateDraft';
import { ModalSheet } from './ModalSheet';

interface RulesLinkSheetProps {
  open: boolean;
  templateId: string;
  name: string;
  onClose: () => void;
  /** Called with the saved link, e.g. to open it straight away. */
  onSaved: (url: string) => void;
}

/** Add a rule book link to a card that doesn't have one yet. */
export function RulesLinkSheet({ open, templateId, name, onClose, onSaved }: RulesLinkSheetProps) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const url = parseRulesUrl(text);
    if (url === 'invalid' || url === '') {
      setError('Paste the whole link to the rules, like https://www.pagat.com/…');
      return;
    }
    try {
      await setRulesUrl(templateId, url);
      setText('');
      setError(null);
      onSaved(url);
    } catch {
      setError('Couldn’t save the link. Please try again.');
    }
  };

  return (
    <ModalSheet
      open={open}
      title={`Rule book for ${name}`}
      submitLabel="Save"
      submitDisabled={!text.trim()}
      onSubmit={() => void submit()}
      onClose={() => {
        setError(null);
        onClose();
      }}
    >
      <label htmlFor="rules-link-input" className="field__label">
        Link to the official rules
      </label>
      <input
        id="rules-link-input"
        className="write-line rules-link__input"
        type="url"
        inputMode="url"
        value={text}
        placeholder="https://…"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        data-autofocus
        onChange={(e) => {
          setText(e.target.value);
          setError(null);
        }}
      />
      <p className={error ? 'field__error' : 'field__help'} role={error ? 'alert' : undefined}>
        {error ?? 'Saved on the card, so it’s here for every game. Change it later in Edit card.'}
      </p>
    </ModalSheet>
  );
}
