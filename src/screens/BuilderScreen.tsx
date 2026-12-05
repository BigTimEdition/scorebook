import { useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { CloseIcon } from '../components/Icons';
import { ScreenHeader } from '../components/ScreenHeader';
import { SketchButton } from '../components/SketchButton';
import { LoadingNote, MissingNote } from '../components/StatusNote';
import { StylePicker } from '../components/StylePicker';
import { TemplatePreview } from '../components/TemplatePreview';
import { createTemplate, updateTemplate } from '../db/actions';
import { useSettings, useTemplate } from '../db/hooks';
import type { Template } from '../db/types';
import {
  addIncrement,
  draftFromTemplate,
  fieldsFromDraft,
  MAX_HOUSE_RULES_LENGTH,
  MAX_INCREMENTS,
  MAX_NAME_LENGTH,
  newDraft,
  parseTarget,
  sameDraft,
  validateDraft,
  type TemplateDraft,
} from '../game/templateDraft';
import { formatNumber } from '../lib/format';

/**
 * SPEC.md §3.2. Routes:
 *   /templates/new             a new card (in the default style from Settings)
 *   /templates/new?from=<id>   a copy of another card (Duplicate)
 *   /templates/:templateId/edit
 */
export function BuilderScreen() {
  const { templateId } = useParams();
  const [params] = useSearchParams();
  const fromId = params.get('from') ?? undefined;
  const editing = useTemplate(templateId);
  const source = useTemplate(fromId);
  const settings = useSettings();

  if ((templateId && editing === undefined) || (fromId && source === undefined) || settings === undefined) {
    return <LoadingNote />;
  }
  if (templateId && !editing) return <MissingNote what="card" />;

  const initial = editing
    ? draftFromTemplate(editing)
    : source
      ? draftFromTemplate(source, ' (copy)')
      : newDraft(settings.defaultStyle);

  // key: start a fresh form if the route switches to a different card.
  return <BuilderForm key={templateId ?? `new:${fromId ?? ''}`} initial={initial} editing={editing ?? null} />;
}

function BuilderForm({ initial, editing }: { initial: TemplateDraft; editing: Template | null }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [draft, setDraft] = useState(initial);
  const [incText, setIncText] = useState('');
  const [incMessage, setIncMessage] = useState<string | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const targetRef = useRef<HTMLInputElement>(null);

  const errors = validateDraft(draft);
  const dirty = !sameDraft(draft, initial);
  const target = parseTarget(draft.targetText);

  const set = <K extends keyof TemplateDraft>(key: K, value: TemplateDraft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  // Back to wherever we came from (normally Home); Home if opened directly.
  const leave = () => {
    if (location.key !== 'default') navigate(-1);
    else navigate('/', { replace: true });
  };

  const cancel = () => (dirty ? setConfirmLeave(true) : leave());

  const save = async () => {
    if (errors.name || errors.target) {
      setShowErrors(true);
      (errors.name ? nameRef : targetRef).current?.focus();
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const fields = fieldsFromDraft(draft);
      if (editing) await updateTemplate(editing.id, fields);
      else await createTemplate(fields);
      leave();
    } catch (error) {
      console.error('Saving the card failed', error);
      setSaveError('Couldn’t save the card. Please try again.');
      setSaving(false);
    }
  };

  const addInc = () => {
    const result = addIncrement(draft.increments, incText);
    if (typeof result === 'string') {
      setIncMessage(result);
      return;
    }
    set('increments', result);
    setIncText('');
    setIncMessage(null);
  };

  const title = editing ? `Edit ${editing.name}` : 'Build a Card';

  return (
    <div className="screen builder-screen">
      <ScreenHeader
        title={title}
        left={
          <SketchButton seedKey="builder-cancel" onClick={cancel}>
            Cancel
          </SketchButton>
        }
        right={
          <SketchButton seedKey="builder-save-top" variant="primary" onClick={save} disabled={saving}>
            Save
          </SketchButton>
        }
      />

      <div className="builder">
        <aside className="builder__preview" aria-label="Preview">
          <TemplatePreview
            name={draft.name}
            winCondition={draft.winCondition}
            targetScore={typeof target === 'number' ? target : undefined}
            increments={draft.increments}
            allowNegative={draft.allowNegative}
            style={draft.style}
          />
        </aside>

        <form
          className="builder__form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          {editing ? (
            <p className="builder__note">Games you’ve already played keep the rules they started with.</p>
          ) : null}

          <div className="field">
            <label htmlFor="card-name" className="field__label">
              Name
            </label>
            <input
              ref={nameRef}
              id="card-name"
              className="write-line"
              value={draft.name}
              maxLength={MAX_NAME_LENGTH}
              placeholder="e.g. Family Rummy"
              autoComplete="off"
              autoCapitalize="words"
              enterKeyHint="next"
              aria-invalid={showErrors && Boolean(errors.name)}
              aria-describedby={showErrors && errors.name ? 'card-name-error' : undefined}
              onChange={(e) => set('name', e.target.value)}
              onKeyDown={(e) => {
                // "Next" on the phone keyboard: go on to the target, don't submit.
                if (e.key === 'Enter') {
                  e.preventDefault();
                  targetRef.current?.focus();
                }
              }}
            />
            {showErrors && errors.name ? (
              <p id="card-name-error" className="field__error">
                {errors.name}
              </p>
            ) : null}
          </div>

          <fieldset className="field win-toggle">
            <legend className="field__label">Who wins?</legend>
            <div className="win-toggle__options">
              {(['high', 'low'] as const).map((w) => (
                <label key={w} className="win-option">
                  <input
                    type="radio"
                    name="win-condition"
                    className="visually-hidden"
                    checked={draft.winCondition === w}
                    onChange={() => set('winCondition', w)}
                  />
                  <span className="win-option__arrow" aria-hidden="true">
                    {w === 'high' ? '↑' : '↓'}
                  </span>
                  <span className="win-option__text">{w === 'high' ? 'High score wins' : 'Low score wins'}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="field">
            <label htmlFor="card-target" className="field__label">
              Target score <span className="field__optional">(optional)</span>
            </label>
            <input
              ref={targetRef}
              id="card-target"
              className="write-line write-line--short digits"
              value={draft.targetText}
              inputMode="numeric"
              placeholder="none"
              autoComplete="off"
              aria-invalid={showErrors && Boolean(errors.target)}
              aria-describedby="card-target-help"
              enterKeyHint="done"
              onChange={(e) => set('targetText', e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
              }}
            />
            <p id="card-target-help" className={showErrors && errors.target ? 'field__error' : 'field__help'}>
              {showErrors && errors.target
                ? errors.target
                : typeof target === 'number'
                  ? `The game ends when someone reaches ${formatNumber(target)}.`
                  : 'The game ends when someone reaches it. Leave blank to play without one.'}
            </p>
          </div>

          <fieldset className="field">
            <legend className="field__label">Quick buttons</legend>
            <p className="field__help">The + and − buttons on the score pad. Up to {MAX_INCREMENTS}.</p>
            <div className="inc-chips">
              {draft.increments.map((n) => (
                <span key={n} className="inc-chip">
                  <span className="digits">±{formatNumber(n)}</span>
                  <button
                    type="button"
                    className="inc-chip__remove"
                    aria-label={`Remove ${n}`}
                    onClick={() => set('increments', draft.increments.filter((v) => v !== n))}
                  >
                    <CloseIcon />
                  </button>
                </span>
              ))}
              {draft.increments.length === 0 ? <span className="field__help">No quick buttons.</span> : null}
            </div>
            {draft.increments.length < MAX_INCREMENTS ? (
              <div className="inc-add">
                <label htmlFor="card-inc" className="visually-hidden">
                  New quick button value
                </label>
                <input
                  id="card-inc"
                  className="write-line write-line--short digits"
                  value={incText}
                  inputMode="numeric"
                  placeholder="e.g. 25"
                  autoComplete="off"
                  enterKeyHint="done"
                  onChange={(e) => {
                    setIncText(e.target.value);
                    setIncMessage(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addInc();
                    }
                  }}
                />
                <SketchButton seedKey="card-inc-add" onClick={addInc} disabled={!incText.trim()}>
                  Add
                </SketchButton>
              </div>
            ) : null}
            <p className="field__error" role="status">
              {incMessage}
            </p>
          </fieldset>

          <div className="field">
            <label className="switch">
              <input
                type="checkbox"
                role="switch"
                className="switch__input"
                checked={draft.allowNegative}
                onChange={(e) => set('allowNegative', e.target.checked)}
              />
              <span className="switch__track" aria-hidden="true">
                <span className="switch__thumb" />
              </span>
              <span className="switch__label">Allow negative scores</span>
            </label>
          </div>

          <fieldset className="field">
            <legend className="field__label">Look</legend>
            <StylePicker value={draft.style} onChange={(style) => set('style', style)} name="card-style" />
          </fieldset>

          <div className="field">
            <label htmlFor="card-rules-url" className="field__label">
              Rule book link <span className="field__optional">(optional)</span>
            </label>
            <input
              id="card-rules-url"
              className="write-line"
              type="url"
              inputMode="url"
              value={draft.rulesUrl}
              placeholder="https://…"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="done"
              aria-invalid={showErrors && Boolean(errors.rulesUrl)}
              aria-describedby="card-rules-url-help"
              onChange={(e) => set('rulesUrl', e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
              }}
            />
            <p id="card-rules-url-help" className={showErrors && errors.rulesUrl ? 'field__error' : 'field__help'}>
              {showErrors && errors.rulesUrl
                ? errors.rulesUrl
                : 'The official rules, opened from the game’s ⋮ menu → Rule book.'}
            </p>
          </div>

          <div className="field">
            <label htmlFor="card-house-rules" className="field__label">
              House rules <span className="field__optional">(optional)</span>
            </label>
            <textarea
              id="card-house-rules"
              className="lined-textarea"
              value={draft.houseRules}
              maxLength={MAX_HOUSE_RULES_LENGTH}
              rows={5}
              placeholder="e.g. Jokers are wild. You can’t go out on your first turn."
              aria-describedby="card-house-rules-help"
              onChange={(e) => set('houseRules', e.target.value)}
            />
            <p id="card-house-rules-help" className="field__help">
              How you play it differently at your table. Guests can read them from the game’s ⋮ menu.
            </p>
          </div>

          {saveError ? (
            <p className="field__error" role="alert">
              {saveError}
            </p>
          ) : null}

          <div className="builder__actions">
            <SketchButton seedKey="builder-cancel-bottom" onClick={cancel}>
              Cancel
            </SketchButton>
            <SketchButton type="submit" seedKey="builder-save" variant="primary" disabled={saving}>
              {editing ? 'Save changes' : 'Save card'}
            </SketchButton>
          </div>
        </form>
      </div>

      <ConfirmDialog
        open={confirmLeave}
        title="Discard changes?"
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        destructive
        onConfirm={() => {
          setConfirmLeave(false);
          leave();
        }}
        onCancel={() => setConfirmLeave(false)}
      >
        <p>{editing ? 'Your edits to this card won’t be saved.' : 'This card won’t be saved.'}</p>
      </ConfirmDialog>
    </div>
  );
}
