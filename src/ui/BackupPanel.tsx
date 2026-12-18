import { type ChangeEvent, useEffect, useId, useRef, useState } from 'react';
import { type IdeaService, type ImportCounts } from '../app';
import { backupFileName, serializeBackup, type IdeasBackup } from '../domain';
import {
  UI_MESSAGES,
  backupErrorMessage,
  backupImportSuccess,
  backupPreviewSummary,
} from './messages';

const MAX_BACKUP_BYTES = 5_000_000;

type PanelState =
  | { kind: 'idle' }
  | { kind: 'preview'; backup: IdeasBackup; counts: ImportCounts }
  | { kind: 'nothing' };

type Feedback = { kind: 'status'; message: string } | { kind: 'alert'; message: string } | null;

type FocusTarget = 'confirm' | 'close' | 'import' | null;

type BackupPanelProps = {
  ideaService: IdeaService;
  ideaCount: number;
};

export function BackupPanel({ ideaService, ideaCount }: BackupPanelProps) {
  const [panelState, setPanelState] = useState<PanelState>({ kind: 'idle' });
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [pending, setPending] = useState(false);

  const pendingRef = useRef(false);
  const focusTargetRef = useRef<FocusTarget>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const importButtonRef = useRef<HTMLButtonElement>(null);
  const confirmImportButtonRef = useRef<HTMLButtonElement>(null);
  const closeNothingButtonRef = useRef<HTMLButtonElement>(null);

  const headingId = useId();

  useEffect(() => {
    if (pending || focusTargetRef.current === null) {
      return;
    }

    const target = focusTargetRef.current;
    focusTargetRef.current = null;
    if (target === 'confirm') {
      confirmImportButtonRef.current?.focus();
    } else if (target === 'close') {
      closeNothingButtonRef.current?.focus();
    } else {
      importButtonRef.current?.focus();
    }
  }, [panelState, pending]);

  async function handleExport() {
    if (pendingRef.current || ideaCount === 0) {
      return;
    }

    pendingRef.current = true;
    setPending(true);
    setFeedback(null);

    try {
      const backup = await ideaService.exportBackup();
      const json = serializeBackup(backup);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);

      try {
        const link = document.createElement('a');
        link.href = url;
        link.download = backupFileName(new Date());
        document.body.appendChild(link);
        link.click();
        link.remove();
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch {
      setFeedback({ kind: 'alert', message: UI_MESSAGES.backupExportError });
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  function handleOpenFilePicker() {
    if (pendingRef.current) {
      return;
    }
    fileInputRef.current?.click();
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (!file || pendingRef.current) {
      return;
    }

    const importHadFocus = document.activeElement === importButtonRef.current;
    setFeedback(null);

    if (file.size > MAX_BACKUP_BYTES) {
      if (importHadFocus) {
        focusTargetRef.current = 'import';
      }
      setPanelState({ kind: 'idle' });
      setFeedback({ kind: 'alert', message: UI_MESSAGES.backupFileTooLarge });
      return;
    }

    pendingRef.current = true;
    setPending(true);

    try {
      const text = await file.text();
      const result = await ideaService.previewImport(text);

      if (!result.ok) {
        if (importHadFocus) {
          focusTargetRef.current = 'import';
        }
        setPanelState({ kind: 'idle' });
        setFeedback({ kind: 'alert', message: backupErrorMessage(result.error) });
        return;
      }

      if (result.counts.added + result.counts.updated === 0) {
        focusTargetRef.current = 'close';
        setPanelState({ kind: 'nothing' });
        return;
      }

      focusTargetRef.current = 'confirm';
      setPanelState({ kind: 'preview', backup: result.backup, counts: result.counts });
    } catch {
      if (importHadFocus) {
        focusTargetRef.current = 'import';
      }
      setPanelState({ kind: 'idle' });
      setFeedback({ kind: 'alert', message: UI_MESSAGES.backupImportError });
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  async function handleConfirmImport() {
    if (pendingRef.current || panelState.kind !== 'preview') {
      return;
    }

    pendingRef.current = true;
    setPending(true);
    setFeedback(null);

    try {
      const counts = await ideaService.importBackup(panelState.backup);
      focusTargetRef.current = 'import';
      setPanelState({ kind: 'idle' });
      setFeedback({
        kind: 'status',
        message: backupImportSuccess(counts.added, counts.updated),
      });
    } catch {
      focusTargetRef.current = 'confirm';
      setFeedback({ kind: 'alert', message: UI_MESSAGES.backupImportError });
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  function handleDismissPreview() {
    if (pendingRef.current) {
      return;
    }
    focusTargetRef.current = 'import';
    setFeedback(null);
    setPanelState({ kind: 'idle' });
  }

  return (
    <section className="backup-panel" aria-labelledby={headingId}>
      <h3 id={headingId} className="backup-panel__title">
        {UI_MESSAGES.backupHeading}
      </h3>
      <p className="backup-panel__description">{UI_MESSAGES.backupDescription}</p>

      <div className="backup-panel__actions">
        <button
          type="button"
          className="backup-panel__button"
          disabled={ideaCount === 0 || pending}
          onClick={handleExport}
        >
          {UI_MESSAGES.exportBackupButton}
        </button>
        <button
          ref={importButtonRef}
          type="button"
          className="backup-panel__button"
          disabled={pending}
          onClick={handleOpenFilePicker}
        >
          {UI_MESSAGES.importBackupButton}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          name="backupFile"
          accept=".json,application/json"
          className="visually-hidden"
          tabIndex={-1}
          aria-hidden="true"
          onChange={handleFileChange}
        />
      </div>

      {panelState.kind === 'preview' ? (
        <div className="backup-panel__preview">
          <p className="backup-panel__summary">
            {backupPreviewSummary(panelState.backup.ideas.length, panelState.counts)}
          </p>
          <div className="backup-panel__preview-actions">
            <button
              ref={confirmImportButtonRef}
              type="button"
              className="backup-panel__confirm"
              disabled={pending}
              onClick={handleConfirmImport}
            >
              {UI_MESSAGES.importConfirmButton}
            </button>
            <button
              type="button"
              className="backup-panel__button"
              disabled={pending}
              onClick={handleDismissPreview}
            >
              {UI_MESSAGES.cancelButton}
            </button>
          </div>
        </div>
      ) : panelState.kind === 'nothing' ? (
        <div className="backup-panel__preview">
          <p className="backup-panel__summary">{UI_MESSAGES.backupNothingToImport}</p>
          <div className="backup-panel__preview-actions">
            <button
              ref={closeNothingButtonRef}
              type="button"
              className="backup-panel__button"
              disabled={pending}
              onClick={handleDismissPreview}
            >
              {UI_MESSAGES.closeButton}
            </button>
          </div>
        </div>
      ) : null}

      {feedback !== null ? (
        feedback.kind === 'status' ? (
          <p className="backup-panel__status" role="status">
            {feedback.message}
          </p>
        ) : (
          <p className="backup-panel__alert" role="alert">
            {feedback.message}
          </p>
        )
      ) : null}
    </section>
  );
}
