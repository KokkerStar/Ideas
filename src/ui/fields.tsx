import { type Ref, useId } from 'react';
import { IDEA_COLORS, type IdeaColor, type IdeaError } from '../domain';
import { IDEA_COLOR_LABELS, UI_MESSAGES, ideaErrorMessage } from './messages';

const EMPTY_ERRORS: IdeaError[] = [];

type DescriptionFieldProps = {
  value: string;
  onChange: (value: string) => void;
  errors?: IdeaError[];
  inputRef?: Ref<HTMLTextAreaElement>;
};

export function DescriptionField({
  value,
  onChange,
  errors = EMPTY_ERRORS,
  inputRef,
}: DescriptionFieldProps) {
  const descriptionId = useId();
  const descriptionErrorId = useId();
  const descriptionErrors = errors.filter((error) => error.field === 'description');

  return (
    <div className="quick-add__field">
      <label className="field-label" htmlFor={descriptionId}>
        {UI_MESSAGES.descriptionLabel}
      </label>
      <textarea
        ref={inputRef}
        id={descriptionId}
        name="description"
        rows={3}
        autoComplete="off"
        className="field-control field-control--textarea"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={descriptionErrors.length > 0 ? 'true' : undefined}
        aria-describedby={descriptionErrors.length > 0 ? descriptionErrorId : undefined}
      />
      {descriptionErrors.length > 0 ? (
        <p id={descriptionErrorId} className="field-error" aria-live="polite">
          {descriptionErrors.map(ideaErrorMessage).join(' ')}
        </p>
      ) : null}
    </div>
  );
}

type TagsFieldProps = {
  value: string;
  onChange: (value: string) => void;
  errors?: IdeaError[];
  inputRef?: Ref<HTMLInputElement>;
};

export function TagsField({ value, onChange, errors = EMPTY_ERRORS, inputRef }: TagsFieldProps) {
  const tagsId = useId();
  const tagsHintId = useId();
  const tagsErrorId = useId();
  const tagsErrors = errors.filter((error) => error.field === 'tags');
  const tagsDescribedBy = tagsErrors.length > 0 ? `${tagsHintId} ${tagsErrorId}` : tagsHintId;

  return (
    <div className="quick-add__field">
      <label className="field-label" htmlFor={tagsId}>
        {UI_MESSAGES.tagsLabel}
      </label>
      <input
        ref={inputRef}
        id={tagsId}
        name="tags"
        type="text"
        autoComplete="off"
        className="field-control"
        value={value}
        onChange={(event) => onChange(event.target.value)}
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
  );
}

type ColorPickerProps = {
  value: IdeaColor;
  onChange: (color: IdeaColor) => void;
};

export function ColorPicker({ value, onChange }: ColorPickerProps) {
  const colorName = useId();

  return (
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
              checked={value === swatch}
              onChange={() => onChange(swatch)}
              className="color-swatch__input visually-hidden"
            />
            <span className="color-swatch__dot" aria-hidden="true" />
            <span className="visually-hidden">{IDEA_COLOR_LABELS[swatch]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
