import { useEffect } from 'react';

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([type="hidden"]):not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/**
 * App-wide dialog keyboard support for modals that do not use useFocusTrap.
 *
 * - Escape closes the topmost open dialog (its own focus trap, if any, wins).
 * - Tab is kept inside the topmost dialog so focus never lands on the page behind.
 *
 * Dialogs using useFocusTrap are marked data-focus-trap="active" and skipped,
 * so there is no double handling.
 */
export function useDialogA11y() {
  useEffect(() => {
    const visibleDialogs = (): HTMLElement[] =>
      Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]'))
        .filter((d) => d.getClientRects().length > 0 && getComputedStyle(d).visibility !== 'hidden');

    const onKeyDown = (e: KeyboardEvent) => {
      const dialogs = visibleDialogs();
      if (!dialogs.length) return;
      const top = dialogs[dialogs.length - 1];
      const trapped = top.dataset.focusTrap === 'active';

      if (e.key === 'Escape') {
        if (trapped) return; // the dialog's own trap handles it
        const closeBtn = top.querySelector<HTMLElement>(
          '[data-dialog-close], button[aria-label="Close"], button[aria-label="close"], button[title="Close"]'
        );
        e.preventDefault();
        if (closeBtn) closeBtn.click();
        else top.click(); // backdrop onClick closes most inline modals
        return;
      }

      if (e.key !== 'Tab' || trapped) return;

      const focusables = Array.from(top.querySelectorAll<HTMLElement>(FOCUSABLE))
        .filter((el) => el.getClientRects().length > 0);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (e.shiftKey) {
        if (active === first || !top.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last || !top.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, []);
}
