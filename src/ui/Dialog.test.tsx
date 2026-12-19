// @vitest-environment jsdom
import { StrictMode } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Dialog } from './Dialog';

afterEach(cleanup);

function getDialogElement(container: HTMLElement): HTMLDialogElement {
  const dialog = container.querySelector('dialog');
  if (!(dialog instanceof HTMLDialogElement)) {
    throw new Error('Expected a <dialog> element');
  }
  return dialog;
}

function mockDialogRect(dialog: HTMLDialogElement) {
  vi.spyOn(dialog, 'getBoundingClientRect').mockReturnValue({
    left: 100,
    top: 100,
    right: 500,
    bottom: 400,
    width: 400,
    height: 300,
    x: 100,
    y: 100,
    toJSON: () => ({}),
  });
}

describe('Dialog', () => {
  it('T09-D1: toggles dialog.open on false -> true -> false and exposes accessible dialog role when open', () => {
    const onClose = vi.fn();
    const { container, rerender } = render(
      <StrictMode>
        <Dialog open={false} onClose={onClose} labelledBy="dlg-title">
          <h2 id="dlg-title">Testowe okno</h2>
          <p>Treść okna</p>
        </Dialog>
      </StrictMode>,
    );

    const dialog = getDialogElement(container);
    expect(dialog.open).toBe(false);
    expect(screen.queryByRole('dialog', { name: 'Testowe okno' })).toBeNull();

    rerender(
      <StrictMode>
        <Dialog open={true} onClose={onClose} labelledBy="dlg-title">
          <h2 id="dlg-title">Testowe okno</h2>
          <p>Treść okna</p>
        </Dialog>
      </StrictMode>,
    );

    expect(dialog.open).toBe(true);
    expect(screen.getByRole('dialog', { name: 'Testowe okno' })).toBe(dialog);

    rerender(
      <StrictMode>
        <Dialog open={false} onClose={onClose} labelledBy="dlg-title">
          <h2 id="dlg-title">Testowe okno</h2>
          <p>Treść okna</p>
        </Dialog>
      </StrictMode>,
    );

    expect(dialog.open).toBe(false);
    expect(screen.queryByRole('dialog', { name: 'Testowe okno' })).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('T09-D2: calls onClose once when native dialog.close() fires while open', () => {
    const onClose = vi.fn();
    const { container } = render(
      <StrictMode>
        <Dialog open={true} onClose={onClose} labelledBy="dlg-title">
          <h2 id="dlg-title">Okno</h2>
        </Dialog>
      </StrictMode>,
    );

    const dialog = getDialogElement(container);
    act(() => {
      dialog.close();
    });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('T09-D3: calls onClose once on pointerdown and pointerup outside dialog rect', () => {
    const onClose = vi.fn();
    const { container } = render(
      <StrictMode>
        <Dialog open={true} onClose={onClose} labelledBy="dlg-title">
          <h2 id="dlg-title">Okno</h2>
        </Dialog>
      </StrictMode>,
    );

    const dialog = getDialogElement(container);
    mockDialogRect(dialog);

    fireEvent.pointerDown(dialog, { clientX: 20, clientY: 20, button: 0 });
    fireEvent.pointerUp(dialog, { clientX: 20, clientY: 20, button: 0 });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('T09-D4: does not call onClose when pointerdown starts inside and pointerup ends outside', () => {
    const onClose = vi.fn();
    const { container } = render(
      <StrictMode>
        <Dialog open={true} onClose={onClose} labelledBy="dlg-title">
          <h2 id="dlg-title">Okno</h2>
          <p>Treść</p>
        </Dialog>
      </StrictMode>,
    );

    const dialog = getDialogElement(container);
    mockDialogRect(dialog);

    fireEvent.pointerDown(dialog, { clientX: 200, clientY: 200, button: 0 });
    fireEvent.pointerUp(dialog, { clientX: 20, clientY: 20, button: 0 });

    expect(onClose).not.toHaveBeenCalled();
  });

  it('T09-D5: calls onClose once when clicking the close button', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <StrictMode>
        <Dialog open={true} onClose={onClose} labelledBy="dlg-title">
          <h2 id="dlg-title">Okno</h2>
        </Dialog>
      </StrictMode>,
    );

    await user.click(screen.getByRole('button', { name: 'Zamknij' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('T09-D6: focuses the element matching initialFocus when opened', () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <StrictMode>
        <Dialog open={false} onClose={onClose} labelledBy="dlg-title" initialFocus="input">
          <h2 id="dlg-title">Okno</h2>
          <label htmlFor="dlg-input">Pole</label>
          <input id="dlg-input" type="text" />
        </Dialog>
      </StrictMode>,
    );

    rerender(
      <StrictMode>
        <Dialog open={true} onClose={onClose} labelledBy="dlg-title" initialFocus="input">
          <h2 id="dlg-title">Okno</h2>
          <label htmlFor="dlg-input">Pole</label>
          <input id="dlg-input" type="text" />
        </Dialog>
      </StrictMode>,
    );

    expect(document.activeElement).toBe(screen.getByLabelText('Pole'));
  });

  it('T14-D1: does not call onClose on backdrop click when closeOnBackdrop is false, and calls it by default', () => {
    const onCloseDisabled = vi.fn();
    const { container } = render(
      <StrictMode>
        <Dialog
          open={true}
          onClose={onCloseDisabled}
          labelledBy="dlg-title"
          closeOnBackdrop={false}
        >
          <h2 id="dlg-title">Okno</h2>
        </Dialog>
      </StrictMode>,
    );

    const dialog = getDialogElement(container);
    mockDialogRect(dialog);

    fireEvent.pointerDown(dialog, { clientX: 20, clientY: 20, button: 0 });
    fireEvent.pointerUp(dialog, { clientX: 20, clientY: 20, button: 0 });

    expect(onCloseDisabled).not.toHaveBeenCalled();

    cleanup();

    const onCloseDefault = vi.fn();
    const defaultView = render(
      <StrictMode>
        <Dialog open={true} onClose={onCloseDefault} labelledBy="dlg-title-default">
          <h2 id="dlg-title-default">Okno domyślne</h2>
        </Dialog>
      </StrictMode>,
    );

    const defaultDialog = getDialogElement(defaultView.container);
    mockDialogRect(defaultDialog);

    fireEvent.pointerDown(defaultDialog, { clientX: 20, clientY: 20, button: 0 });
    fireEvent.pointerUp(defaultDialog, { clientX: 20, clientY: 20, button: 0 });

    expect(onCloseDefault).toHaveBeenCalledTimes(1);
  });
});
