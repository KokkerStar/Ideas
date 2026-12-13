import { type FormEvent, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { type IdeaService } from '../app';
import { DEFAULT_IDEA_COLOR, IDEA_COLORS, type IdeaColor, type IdeaError } from '../domain';
import { IDEA_COLOR_LABELS, UI_MESSAGES, ideaErrorMessage } from './messages';

export function QuickAdd({ ideaService }: { ideaService: IdeaService }) {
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
  const descriptionId = useId();
  const descriptionErrorId = useId();
  const tagsId = useId();
  const tagsHintId = useId();
  const tagsErrorId = useId();
  const colorName = useId();

  const titleErrors = errors.filter((error) => error.field === 'title');
  const descriptionErrors = errors.filter((error) => error.field === 'description');
  const tagsErrors = errors.filter((error) => error.field === 'tags');

  const tagsDescribedBy = tagsErrors.length > 0 ? `${tagsHintId} ${tagsErrorId}` : tagsHintId;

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
      titleRef.current?.focus();
    } catch {
      setSaveFailed(true);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <section className="quick-add" aria-label={UI_MESSAGES.addButton}>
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
          <div className="quick-add__field">
            <label className="field-label" htmlFor={descriptionId}>
              {UI_MESSAGES.descriptionLabel}
            </label>
            <textarea
              ref={descriptionRef}
              id={descriptionId}
              name="description"
              rows={3}
              autoComplete="off"
              className="field-control field-control--textarea"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              aria-invalid={descriptionErrors.length > 0 ? 'true' : undefined}
              aria-describedby={descriptionErrors.length > 0 ? descriptionErrorId : undefined}
            />
            {descriptionErrors.length > 0 ? (
              <p id={descriptionErrorId} className="field-error" aria-live="polite">
                {descriptionErrors.map(ideaErrorMessage).join(' ')}
              </p>
            ) : null}
          </div>

          <div className="quick-add__field">
            <label className="field-label" htmlFor={tagsId}>
              {UI_MESSAGES.tagsLabel}
            </label>
            <input
              ref={tagsRef}
              id={tagsId}
              name="tags"
              type="text"
              autoComplete="off"
              className="field-control"
              value={tagsText}
              onChange={(event) => setTagsText(event.target.value)}
              aria-invalid={tagsErrors.length > 0 ? 'true' : undefined}
              aria-describedby={tagsDescribedBy}
            />
            <p id={tagsHintId} className="field-hint">
              {UI_MESSAGES.tagsHint}
            </p>
            {tagsErrors.length > 0 ? (
              <p id={tagsErrorId} className="field-error" aria-live="polite">
                {tagsErrors.map(ideaErrorMessage).join(' ')}
              </p>
            ) : null}
          </div>

          <fieldset className="color-picker">
            <legend className="field-label">{UI_MESSAGES.colorLabel}</legend>
            <div className="color-picker__options">
              {IDEA_COLORS.map((swatch) => (
                <label
                  key={swatch}
                  className={`color-swatch color-swatch--${swatch}`}
                  title={IDEA_COLOR_LABELS[swatch]}
                >
                  <input
                    type="radio"
                    name={colorName}
                    value={swatch}
                    checked={color === swatch}
                    onChange={() => setColor(swatch)}
                    className="color-swatch__input visually-hidden"
                  />
                  <span className="color-swatch__dot" aria-hidden="true" />
                  <span className="visually-hidden">{IDEA_COLOR_LABELS[swatch]}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </form>
    </section>
  );
}
