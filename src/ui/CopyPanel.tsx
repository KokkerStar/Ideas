import { useEffect, useId, useRef, useState } from 'react';
import { createBackup, ideasToMarkdown, serializeBackup, type Idea } from '../domain';
import { copyText } from './clipboard';
import { UI_MESSAGES, copySuccessMessage } from './messages';

type CopyFormat = 'json' | 'markdown';

type Feedback = { kind: 'status'; message: string } | { kind: 'alert'; message: string } | null;

type FallbackState = { text: string; seq: number } | null;

type CopyPanelProps = {
  ideas: readonly Idea[];
};

export function CopyPanel({ ideas }: CopyPanelProps) {
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [fallback, setFallback] = useState<FallbackState>(null);

  const pendingRef = useRef(false);
  const fallbackTextareaRef = useRef<HTMLTextAreaElement>(null);

  const headingId = useId();
  const fallbackId = useId();

  useEffect(() => {
    if (fallback === null) {
      return;
    }

    const textarea = fallbackTextareaRef.current;
    if (textarea !== null) {
      textarea.focus();
      textarea.select();
    }
  }, [fallback]);

  async function handleCopy(format: CopyFormat) {
    if (pendingRef.current || ideas.length === 0) {
      return;
    }

    const count = ideas.length;
    const text =
      format === 'json'
        ? serializeBackup(createBackup(ideas, Date.now()))
        : ideasToMarkdown(ideas, new Date());

    pendingRef.current = true;
    setPending(true);
    setFeedback(null);

    try {
      const copied = await copyText(text);
      if (copied) {
        setFallback(null);
        setFeedback({ kind: 'status', message: copySuccessMessage(count, format) });
      } else {
        setFeedback({ kind: 'alert', message: UI_MESSAGES.copyFallbackAlert });
        setFallback((current) => ({ text, seq: (current?.seq ?? 0) + 1 }));
      }
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  return (
    <section className="copy-panel" aria-labelledby={headingId}>
      <h3 id={headingId} className="copy-panel__title">
        {UI_MESSAGES.copyHeading}
      </h3>
      <p className="copy-panel__description">{UI_MESSAGES.copyDescription}</p>

      <div className="copy-panel__actions">
        <button
          type="button"
          className="copy-panel__button"
          disabled={ideas.length === 0 || pending}
          onClick={() => void handleCopy('json')}
        >
          {UI_MESSAGES.copyJsonButton}
        </button>
        <button
          type="button"
          className="copy-panel__button"
          disabled={ideas.length === 0 || pending}
          onClick={() => void handleCopy('markdown')}
        >
          {UI_MESSAGES.copyMarkdownButton}
        </button>
      </div>

      {feedback !== null ? (
        feedback.kind === 'status' ? (
          <p className="copy-panel__status" role="status">
            {feedback.message}
          </p>
        ) : (
          <p className="copy-panel__alert" role="alert">
            {feedback.message}
          </p>
        )
      ) : null}

      {fallback !== null ? (
        <div className="copy-panel__fallback">
          <label htmlFor={fallbackId} className="field-label">
            {UI_MESSAGES.copyFallbackLabel}
          </label>
          <textarea
            ref={fallbackTextareaRef}
            id={fallbackId}
            name="copyFallback"
            className="field-control copy-panel__fallback-text"
            value={fallback.text}
            readOnly
            autoComplete="off"
            spellCheck={false}
            rows={8}
          />
        </div>
      ) : null}
    </section>
  );
}
