const previousFocus = new WeakMap<HTMLDialogElement, HTMLElement | null>();

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

if (
  typeof HTMLDialogElement !== 'undefined' &&
  typeof HTMLDialogElement.prototype.showModal !== 'function'
) {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    if (this.open) {
      throw new DOMException('The dialog is already open.', 'InvalidStateError');
    }

    const active = document.activeElement;
    previousFocus.set(this, active instanceof HTMLElement ? active : null);
    this.setAttribute('open', '');

    const firstFocusable = this.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
    firstFocusable?.focus();
  };

  HTMLDialogElement.prototype.close = function close(
    this: HTMLDialogElement,
    returnValue?: string,
  ) {
    if (!this.open) {
      return;
    }

    if (returnValue !== undefined) {
      this.returnValue = returnValue;
    }

    this.removeAttribute('open');

    const opener = previousFocus.get(this) ?? null;
    previousFocus.delete(this);
    if (opener !== null && opener.isConnected) {
      opener.focus();
    }

    this.dispatchEvent(new Event('close'));
  };
}
