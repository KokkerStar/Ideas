import { type FormEvent, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { type IdeaService } from '../app';
import { DEFAULT_IDEA_COLOR, type IdeaColor, type IdeaError } from '../domain';
import { ColorPicker, DescriptionField, TagsField } from './fields';
import { UI_MESSAGES, ideaErrorMessage } from './messages';

type QuickAddProps = {
  ideaService: IdeaService;
  onAdded?: () => void;
  onCancel?: () => void;
};

export function QuickAdd({ ideaService, onAdded, onCancel }: QuickAddProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [color, setColor] = useState<IdeaColor>(DEFAULT_IDEA_COLOR);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<IdeaError[]>([]);
  const [saveFailed, setSaveFailed] = useState(false);

  const submittingRef = useRef(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const tagsRef = useRef<HTMLInputElement>(null);

  const titleId = useId();
  const titleErrorId = useId();
  const detailsId = useId();

  const titleErrors = errors.filter((error) => error.field === 'title');

  function focusFirstInvalidField(nextErrors: IdeaError[]) {
    const firstField = nextErrors[0]?.field;
    if (firstField === 'title') {
      titleRef.current?.focus();
      return;
    }

    if (firstField === 'description' || firstField === 'tags') {
      if (!detailsOpen) {
        flushSync(() => {
          setDetailsOpen(true);
        });
      }
      if (firstField === 'description') {
        descriptionRef.current?.focus();
      } else {
        tagsRef.current?.focus();
      }
    }
  }

  function resetDraft() {
    setTitle('');
    setDescription('');
    setTagsText('');
    setColor(DEFAULT_IDEA_COLOR);
    setDetailsOpen(false);
    setErrors([]);
    setSaveFailed(false);
  }

  function handleCancel() {
    if (submittingRef.current) {
      return;
    }
    resetDraft();
    onCancel?.();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) {
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setErrors([]);
    setSaveFailed(false);

    try {
      const result = await ideaService.add({
        title,
        description,
        tags: tagsText.split(','),
        color,
      });

      if (!result.ok) {
        setErrors(result.errors);
        focusFirstInvalidField(result.errors);
        return;
      }

      setTitle('');
      setDescription('');
      setTagsText('');
      setColor(DEFAULT_IDEA_COLOR);
      if (onAdded !== undefined) {
        onAdded();
      } else {
        titleRef.current?.focus();
      }
    } catch {
      setSaveFailed(true);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div className="quick-add">
      <form className="quick-add__form" onSubmit={handleSubmit} noValidate>
        <div className="quick-add__primary">
          <label className="quick-add__title-label" htmlFor={titleId}>
            {UI_MESSAGES.titleLabel}
          </label>
          <input
            ref={titleRef}
            id={titleId}
            name="title"
            type="text"
            autoComplete="off"
            className="quick-add__title-input"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            aria-invalid={titleErrors.length > 0 ? 'true' : undefined}
            aria-describedby={titleErrors.length > 0 ? titleErrorId : undefined}
          />
          {titleErrors.length > 0 ? (
            <p id={titleErrorId} className="field-error" aria-live="polite">
              {titleErrors.map(ideaErrorMessage).join(' ')}
            </p>
          ) : null}
        </div>

        <div className="quick-add__actions">
          <button type="submit" className="quick-add__submit" disabled={submitting}>
            {UI_MESSAGES.addButton}
          </button>
          {onCancel !== undefined ? (
            <button
              type="button"
              className="quick-add__cancel"
              disabled={submitting}
              onClick={handleCancel}
            >
              {UI_MESSAGES.cancelButton}
            </button>
          ) : null}
          <button
            type="button"
            className="quick-add__toggle"
            aria-expanded={detailsOpen}
            aria-controls={detailsId}
            onClick={() => setDetailsOpen((open) => !open)}
          >
            {UI_MESSAGES.detailsToggle}
          </button>
        </div>

        {saveFailed ? (
          <p className="quick-add__alert" role="alert">
            {UI_MESSAGES.saveError}
          </p>
        ) : null}

        <div id={detailsId} className="quick-add__details" hidden={!detailsOpen}>
          <DescriptionField
            value={description}
            onChange={setDescription}
            errors={errors}
            inputRef={descriptionRef}
          />

          <TagsField value={tagsText} onChange={setTagsText} errors={errors} inputRef={tagsRef} />

          <ColorPicker value={color} onChange={setColor} />
        </div>
      </form>
    </div>
  );
}
