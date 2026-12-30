import { openModal, icon, showToast } from '../ui/ui.js';
import { bindCloseButtons } from './common.js';
import { esc } from '../core/util.js';

export function openConfirm({
  title = 'Are you sure?',
  message = '',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  onConfirm = null,
} = {}) {
  let confirmed = false;
  return openModal({
    className: 'modal-confirm',
    html: `<div class="modal-card confirm-card">
      <div class="modal-head">
        <div><div class="mini-label">${danger ? 'Please confirm' : 'One moment'}</div><h2>${esc(title)}</h2></div>
        <button type="button" class="icon-btn modal-close" data-close aria-label="Close">${icon('x')}</button>
      </div>
      <p class="confirm-message">${esc(message)}</p>
      <div class="modal-foot">
        <button type="button" class="btn btn-ghost" data-close>${esc(cancelLabel)}</button>
        <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="confirm-yes">${esc(confirmLabel)}</button>
      </div>
    </div>`,
    onMount(api) {
      bindCloseButtons(api);
      api.dialog.querySelector('#confirm-yes')?.addEventListener('click', () => {
        confirmed = true;
        api.close('confirm');
      });
    },
    onClose(reason) {
      if ((confirmed || reason === 'confirm') && typeof onConfirm === 'function') {
        Promise.resolve()
          .then(onConfirm)
          .catch((err) => {
            console.error(err);
            showToast(err?.message || 'Something went wrong.', { tone: 'error' });
          });
      }
    },
  });
}
