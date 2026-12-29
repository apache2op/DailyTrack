// Helpers shared by modal dialogs.
export function bindCloseButtons(api) {
  api.dialog.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.preventDefault();
      api.close('dismiss');
    });
  });
}

export function setFormError(el, message) {
  if (!el) return;
  el.textContent = message || '';
  el.hidden = !message;
}

export function trapTab(dialog) {
  // Native <dialog> already traps focus in modern browsers. This helper is a
  // tiny fallback for browsers with partial dialog support.
  dialog.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const focusable = [...dialog.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
      .filter((el) => el.offsetParent !== null);
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
}
