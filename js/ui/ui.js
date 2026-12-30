// Shared UI fragments, modal manager and toasts.
import { esc, clamp01 } from '../core/util.js';
import { iconSvg } from './icons.js';

export function icon(name, className = '') {
  return iconSvg(name, className);
}

export function logoSvg(className = '') {
  return `<svg class="logo-mark ${className}" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><use href="#logo-dt"></use></svg>`;
}

export function brandLockup({ href = null, small = false } = {}) {
  const inner = `${logoSvg()}<span class="brand-text"><span class="brand-sub">small habits</span><span class="brand-word">dailytrack</span></span>`;
  if (href) return `<a class="brand-lockup${small ? ' brand-lockup--sm' : ''}" href="${href}" aria-label="DailyTrack home">${inner}</a>`;
  return `<span class="brand-lockup${small ? ' brand-lockup--sm' : ''}">${inner}</span>`;
}

export function themeSwatchHtml(colors, className = '') {
  const c = colors || {};
  return `<span class="theme-dots${className ? ` ${className}` : ''}" aria-hidden="true"><i style="background:${esc(c.bg || '#323437')}"></i><i style="background:${esc(c.main || '#e2b714')}"></i><i style="background:${esc(c.sub || '#646669')}"></i><i style="background:${esc(c.text || '#d1d0c5')}"></i></span>`;
}

export function flameSvg(flameOrTier, { size = 'md', className = '', label = '' } = {}) {
  const tier = typeof flameOrTier === 'string' ? flameOrTier : (flameOrTier?.tier || 'off');
  const lit = tier !== 'off';
  const a11y = label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"';
  return `<span class="flame flame--${size} flame-tier-${tier} ${lit ? 'is-lit' : 'is-off'} ${className}" ${a11y}>
    <svg viewBox="0 0 64 88" aria-hidden="true" focusable="false">
      <ellipse class="flame-glow" cx="32" cy="44" rx="25" ry="30"></ellipse>
      <g class="flame-lit">
        <path class="flame-outer" d="M32 11c8 9 20 21 20 36 0 14-9 25-20 25s-20-11-20-25c0-15 12-27 20-36z"></path>
        <path class="flame-mid" d="M32 35c5 5 11 11 11 19 0 8-5 14-11 14s-11-6-11-14c0-8 6-14 11-19z"></path>
        <path class="flame-core" d="M32 50c2.4 3 5.5 5.5 5.5 9.5 0 4.2-2.5 7-5.5 7s-5.5-2.8-5.5-7c0-4 3.1-6.5 5.5-9.5z"></path>
      </g>
      <g class="flame-off">
        <ellipse class="wick-base" cx="32" cy="83" rx="12" ry="4.5"></ellipse>
        <path class="wick" d="M32 82V66"></path>
        <path class="smoke" d="M32 60c-6-6 4-10-1-18"></path>
        <path class="smoke smoke-thin" d="M23 67c-4-4 2-7 0-12"></path>
        <path class="smoke smoke-thin" d="M41 67c4-4-2-7 0-12"></path>
      </g>
    </svg>
  </span>`;
}

export function tileHtml(habit, size = 'md') {
  return `<span class="habit-tile habit-tile--${size}" aria-hidden="true">${icon(habit.icon || 'target')}</span>`;
}

export function ringHtml(ratio, { size = 64, thickness = 6, color = 'var(--leaf)', className = '', inner = '', label = '' } = {}) {
  const p = ratio == null ? 0 : clamp01(ratio);
  return `<span class="ring ${className}" style="--ring-size:${Number(size)}px;--ring-thickness:${Number(thickness)}px;--ring-color:${color};--p:${p}" ${label ? `role="img" aria-label="${esc(label)}"` : ''}><span class="ring-inner">${inner}</span></span>`;
}

export const STATUS_META = {
  done: { label: 'Done', icon: 'check' },
  minimum: { label: 'Minimum day', icon: 'minus' },
  skipped: { label: 'Skipped', icon: 'leaf' },
  pending: { label: 'To do', icon: 'circle' },
  missed: { label: 'Missed', icon: 'x' },
  notdue: { label: 'Not scheduled', icon: 'minus' },
  future: { label: 'Future', icon: 'clock' },
  open: { label: 'Not logged', icon: 'circle' },
};

export function statusMeta(status) {
  return STATUS_META[status] || STATUS_META.open;
}

export function percentLabel(rate) {
  if (rate == null || !Number.isFinite(rate)) return '-';
  return `${Math.round(clamp01(rate) * 100)}%`;
}

export function flameLabel(flame) {
  if (!flame || flame.tier === 'off') return 'Flame is out';
  return /flame/i.test(flame.name || '') ? flame.name : `${flame.name} flame`;
}

// Modal manager

let currentModal = null;

export function openModal({
  html = '',
  className = '',
  dismissible = true,
  onMount = null,
  onClose = null,
  ariaLabel = '',
}) {
  if (currentModal) closeModal('replaced');
  const dialog = document.createElement('dialog');
  dialog.className = `modal ${className}`.trim();
  if (ariaLabel) dialog.setAttribute('aria-label', ariaLabel);
  dialog.innerHTML = html;
  document.body.appendChild(dialog);

  let closed = false;
  const cleanup = (reason) => {
    if (closed) return;
    closed = true;
    if (currentModal?.dialog === dialog) currentModal = null;
    dialog.remove();
    if (typeof onClose === 'function') {
      try {
        onClose(reason);
      } catch (err) {
        console.error(err);
      }
    }
  };

  dialog.addEventListener('cancel', (event) => {
    if (!dismissible) event.preventDefault();
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog && dismissible) dialog.close('backdrop');
  });
  dialog.addEventListener('close', () => cleanup(dialog.returnValue || 'close'));

  const api = {
    dialog,
    close(reason = 'api') {
      if (dialog.open) dialog.close(reason);
      else cleanup(reason);
    },
    setDismissible(value) {
      // Rebind a fresh handler by toggling the cancel listener's guard.
      dismissible = !!value;
    },
  };
  currentModal = api;
  dialog.showModal();
  if (typeof onMount === 'function') onMount(api);
  return api;
}

export function closeModal(reason = 'api') {
  if (!currentModal) return;
  const { dialog } = currentModal;
  if (dialog.open) dialog.close(reason);
}

export function getModal() {
  return currentModal;
}

export function isModalOpen() {
  return !!currentModal;
}

// Toast

let toastTimer = null;

export function showToast(message, { actionLabel = null, onAction = null, tone = 'default', duration = 5200 } = {}) {
  let root = document.getElementById('toast-root');
  if (!root) {
    root = document.createElement('div');
    root.id = 'toast-root';
    document.body.appendChild(root);
  }
  if (toastTimer) clearTimeout(toastTimer);
  const actionHtml = actionLabel
    ? `<button type="button" class="toast-action">${esc(actionLabel)}</button>`
    : '';
  root.innerHTML = `
    <div class="toast toast--${esc(tone)}" role="status" aria-live="polite">
      <span class="toast-msg">${esc(message)}</span>
      ${actionHtml}
      <button type="button" class="toast-close" aria-label="Dismiss notification">${icon('x')}</button>
    </div>`;
  const el = root.firstElementChild;
  root.classList.add('is-visible');
  requestAnimationFrame(() => el?.classList.add('is-in'));

  const dismiss = () => {
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = null;
    el?.classList.remove('is-in');
    root.classList.remove('is-visible');
    setTimeout(() => {
      if (root.firstElementChild === el) root.innerHTML = '';
    }, 220);
  };

  root.querySelector('.toast-close')?.addEventListener('click', dismiss);
  root.querySelector('.toast-action')?.addEventListener('click', () => {
    const fn = onAction;
    dismiss();
    if (typeof fn === 'function') {
      Promise.resolve(fn()).catch((err) => {
        console.error(err);
        showToast(err?.message || 'Something went wrong.', { tone: 'error' });
      });
    }
  });
  toastTimer = setTimeout(dismiss, actionLabel ? Math.max(duration, 6000) : duration);
  return { dismiss };
}

// Small reusable empty-state block.
export function emptyBlock({ iconName = 'flame', title = '', text = '', action = '', className = '' } = {}) {
  return `<div class="empty-block ${className}">
    <div class="empty-icon">${icon(iconName)}</div>
    <h3>${esc(title)}</h3>
    ${text ? `<p>${esc(text)}</p>` : ''}
    ${action ? `<div class="empty-action">${action}</div>` : ''}
  </div>`;
}
