import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import { type Idea, type IdeaColor, type IdeaError, type IdeaPatch } from '../domain';
import { ColorPicker, DescriptionField, TagsField } from './fields';
import { UI_MESSAGES, ideaErrorMessage } from './messages';

type IdeaEditorProps = {
  idea: Idea;
  onSave: (patch: IdeaPatch) => void;
  onCancel: () => void;
  pending: boolean;
  errors: IdeaError[];
};

export function IdeaEditor({ idea, onSave, onCancel, pending, errors }: IdeaEditorProps) {
  const [title, setTitle] = useState(idea.title);
  const [description, setDescription] = useState(idea.description);
  const [tagsText, setTagsText] = useState(idea.tags.join(', '));
  const [color, setColor] = useState<IdeaColor>(idea.color);

  const titleRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const tagsRef = useRef<HTMLInputElement>(null);

  const titleId = useId();
  const titleErrorId = useId();

  const titleErrors = errors.filter((error) => error.field === 'title');

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  useEffect(() => {
    const firstField = errors[0]?.field;
    if (firstField === 'title') {
      titleRef.current?.focus();
    } else if (firstField === 'description') {
      descriptionRef.current?.focus();
    } else if (firstField === 'tags') {
      tagsRef.current?.focus();
    }
  }, [errors]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) {
      return;
    }

    onSave({
      title,
      description,
      tags: tagsText.split(','),
      color,
    });
  }

  return (
    <form className="card-editor" onSubmit={handleSubmit} noValidate>
      <div className="quick-add__field">
        <label className="field-label" htmlFor={titleId}>
          {UI_MESSAGES.editTitleLabel}
        </label>
        <input
          ref={titleRef}
          id={titleId}
          name="title"
          type="text"
          autoComplete="off"
          className="field-control card-editor__title-input"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && !pending) {
              event.preventDefault();
              onCancel();
            }
          }}
          aria-invalid={titleErrors.length > 0 ? 'true' : undefined}
          aria-describedby={titleErrors.length > 0 ? titleErrorId : undefined}
        />
        {titleErrors.length > 0 ? (
          <p id={titleErrorId} className="field-error" aria-live="polite">
            {titleErrors.map(ideaErrorMessage).join(' ')}
          </p>
        ) : null}
      </div>

      <DescriptionField
        value={description}
        onChange={setDescription}
        errors={errors}
        inputRef={descriptionRef}
      />

      <TagsField value={tagsText} onChange={setTagsText} errors={errors} inputRef={tagsRef} />

      <ColorPicker value={color} onChange={setColor} />

      <div className="card-editor__actions">
        <button type="submit" className="card-editor__save" disabled={pending}>
          {UI_MESSAGES.saveChangesButton}
        </button>
        <button type="button" className="card-editor__cancel" disabled={pending} onClick={onCancel}>
          {UI_MESSAGES.cancelButton}
        </button>
      </div>
    </form>
  );
}
