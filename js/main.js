// DailyTrack v3 entry point: boot, routing, shell, delegated actions, keyboard.
import { store, needsOnboarding, sanitizeImportedData } from './store.js';
import {
  todayISO, addDays, formatDateLong, formatDateMedium, greetingFor,
} from './dates.js';
import {
  getTodaySummary, getStreaks, getFlameInfo, isSuccess,
} from './stats.js';
import { isPausedOn, scheduleLabel } from './schedule.js';
import { ICON_SPRITE } from './icons.js';
import { applyTheme, watchSystemTheme } from './theme.js';
import {
  icon, mascotSvg, mascotMonoSvg, showToast, closeModal, isModalOpen, flameLabel,
} from './ui.js';
import { APP_VERSION } from './templates.js';
import { renderToday } from './views/today.js';
import { renderTracker } from './views/tracker.js';
import { renderInsights } from './views/insights.js';
import { renderJournal, journalListHtml } from './views/journal.js';
import { renderSettings } from './views/settings.js';
import { renderHabit } from './views/habit.js';
import { openHabitForm } from './dialogs/habitForm.js';
import { openDaySheet } from './dialogs/daySheet.js';
import { openDailyNote } from './dialogs/dailyNote.js';
import { openOnboarding } from './dialogs/onboarding.js';
import { openCommandPalette } from './dialogs/command.js';
import { openConfirm } from './dialogs/confirm.js';
import { downloadJSONBackup, downloadCSVExport } from './downloads.js';
import { downloadRecapCard } from './recap.js';
import {
  startReminderScheduler, enableNotifications, downloadHabitICS, notificationsSupported,
} from './reminders.js';
import { esc, formatNum, roundTo, clamp } from './util.js';

const app = document.getElementById('app');
const PAGES = new Set(['today', 'tracker', 'insights', 'journal', 'settings']);
const PAGE_TITLES = { today: 'Today', tracker: 'Tracker', insights: 'Insights', journal: 'Journal', settings: 'Settings' };

const ui = {
  now: new Date(),
  trackerMode: 'month',
  trackerAnchor: null,
  trackerMonth: null,
  journalFilters: { query: '', source: 'all', mood: 'all' },
};
let currentRoute = { name: 'today', key: 'today' };
let lastRenderedKey = null;
let trackerModeTouched = false;
let actionBusy = false;

// Boot

function boot() {
  document.body.insertAdjacentHTML('afterbegin', ICON_SPRITE);
  watchSystemTheme(() => {
    if (store.state.settings.theme === 'system') applyTheme('system', { cache: false });
  });

  store.init()
    .then(async () => {
      applyTheme(store.state.settings.theme, { cache: true });
      initTrackerDefaults(true);
      store.subscribe(onStoreChange);

      window.addEventListener('hashchange', () => handleRouteChange(false));
      window.addEventListener('online', () => {
        renderApp();
        showToast('Back online. Your data stayed local.', { tone: 'success' });
      });
      window.addEventListener('offline', () => {
        renderApp();
        showToast('Offline, DailyTrack still works. Changes save on this device.');
      });
      document.addEventListener('click', onDocumentClick);
      document.addEventListener('input', onDocumentInput);
      document.addEventListener('change', onDocumentChange);
      document.addEventListener('submit', onDocumentSubmit);
      document.addEventListener('keydown', onGlobalKeydown);

      currentRoute = parseRoute();
      ui.now = new Date();
      renderApp({ scrollTop: true });
      startReminderScheduler(store);
      registerServiceWorker();

      if (needsOnboarding(store.state.settings)) {
        openOnboarding();
      } else {
        if (store.migrationInfo?.migrated) {
          const m = store.migrationInfo;
          showToast(`Imported ${m.habits} habit${m.habits === 1 ? '' : 's'} and ${m.entries} entr${m.entries === 1 ? 'y' : 'ies'} from v2. Welcome back!`, { duration: 6500 });
        }
        handleQueryAction();
      }
    })
    .catch((err) => {
      console.error('DailyTrack failed to start', err);
      renderFatal(err);
    });
}

function renderFatal(err) {
  const message = err?.message || 'Unknown storage error.';
  if (!app) return;
  app.innerHTML = `<div class="fatal-screen">
    <div class="card empty-block">
      <div class="empty-icon">${icon('database')}</div>
      <h2>DailyTrack couldn't open local storage</h2>
      <p>${esc(message)}</p>
      <p class="field-hint">DailyTrack keeps everything in this browser on this device. Check that site data / IndexedDB is allowed for this page (some private browsing modes block it), then try again. Nothing was sent anywhere.</p>
      <div class="empty-action"><button class="btn btn-primary" type="button" id="fatal-reload">Try again</button></div>
    </div>
  </div>`;
  app.querySelector('#fatal-reload')?.addEventListener('click', () => location.reload());
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    window.location.reload();
  });
  const register = () => {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .catch((err) => console.warn('Service worker registration failed', err));
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}

function initTrackerDefaults(force = false) {
  const now = new Date();
  const today = todayISO(now);
  if (force || !ui.trackerAnchor) ui.trackerAnchor = today;
  if (force || !ui.trackerMonth) ui.trackerMonth = { year: now.getFullYear(), month: now.getMonth() };
  if (force || !ui.trackerMode) {
    ui.trackerMode = window.matchMedia?.('(min-width: 900px)').matches ? 'month' : 'week';
  }
}

function onStoreChange() {
  applyTheme(store.state.settings.theme, { cache: false });
  renderApp();
}

function handleQueryAction() {
  try {
    const params = new URLSearchParams(location.search);
    if (params.get('new') === 'habit') {
      params.delete('new');
      const qs = params.toString();
      history.replaceState(null, '', `${location.pathname}${qs ? `?${qs}` : ''}${location.hash || '#/today'}`);
      openHabitForm();
    }
  } catch {
    // ignore malformed query strings
  }
}

// Routing

function parseRoute() {
  const raw = (location.hash || '').replace(/^#\/?/, '');
  const pathPart = raw.split('?')[0];
  const parts = pathPart.split('/').filter(Boolean);
  if (parts.length === 0) return { name: 'today', key: 'today' };
  if (parts[0] === 'habit' && parts[1]) {
    const id = decodeURIComponent(parts[1]);
    return { name: 'habit', id, key: `habit:${id}` };
  }
  if (PAGES.has(parts[0])) return { name: parts[0], key: parts[0] };
  history.replaceState(null, '', `${location.pathname}${location.search}#/today`);
  return { name: 'today', key: 'today' };
}

function handleRouteChange(initial = false) {
  const route = parseRoute();
  const changed = route.key !== currentRoute.key;
  currentRoute = route;
  ui.now = new Date();
  // Close transient modals when the route changes, but never close onboarding.
  if (changed && isModalOpen() && !document.querySelector('dialog.modal-onboarding')) {
    closeModal('route');
  }
  renderApp({ scrollTop: changed || initial || lastRenderedKey == null });
}

function pageTitle(route) {
  if (route.name === 'habit') return store.getHabit(route.id)?.name || 'Habit';
  return PAGE_TITLES[route.name] || 'DailyTrack';
}

// Shell rendering

function sidebarHabitMeta(habit, today, weekStart) {
  if (isPausedOn(habit, today)) return 'Paused';
  if (isSuccess(store.getEntry(habit.id, today))) return 'Done';
  const streaks = getStreaks(habit, store.entriesFor(habit.id), today, weekStart);
  if (streaks.current > 0) return `${streaks.current}${streaks.unit === 'week' ? 'w' : 'd'}`;
  return '-';
}

function brandmarkHtml() {
  return `<span class="brandmark"><span class="brandmark-mascot">${mascotSvg()}</span></span>`;
}

function sidebarHtml(route) {
  const today = todayISO();
  const weekStart = store.state.settings.weekStart ?? 1;
  const active = store.activeHabits();
  const name = store.state.settings.name?.trim();
  const online = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  const summary = getTodaySummary(store.state.habits, store.state.entries, today, weekStart);
  const todayCount = summary.total > 0 ? `${summary.completed}/${summary.total}` : '';
  const nav = [
    { name: 'today', label: 'Today', icon: 'sun', count: todayCount },
    { name: 'tracker', label: 'Tracker', icon: 'calendar' },
    { name: 'insights', label: 'Insights', icon: 'chart' },
    { name: 'journal', label: 'Journal', icon: 'journal' },
  ].map((item) => `<a class="nav-item${route.name === item.name ? ' active' : ''}" href="#/${item.name}"${route.name === item.name ? ' aria-current="page"' : ''}>
      ${icon(item.icon)}<span>${item.label}</span>${item.count ? `<span class="nav-count">${item.count}</span>` : ''}
    </a>`).join('');

  const habitLinks = active.map((h) => {
    const isActive = route.name === 'habit' && route.id === h.id;
    return `<a class="habit-mini${isActive ? ' is-active' : ''}" href="#/habit/${esc(h.id)}"${isActive ? ' aria-current="page"' : ''}>
      <span class="hdot" style="background:${esc(h.color)}"></span>
      <span class="hm-name">${esc(h.name)}</span>
      <span class="mini-step">${esc(sidebarHabitMeta(h, today, weekStart))}</span>
    </a>`;
  }).join('');

  const initial = (name || 'D').trim().charAt(0).toUpperCase();
  return `<aside class="sidebar" aria-label="Main navigation">
    <a class="side-logo" href="#/today">${brandmarkHtml()}<b>DailyTrack</b></a>
    <nav class="side-nav">${nav}</nav>
    <div class="side-label">My habits <button class="tiny-plus" type="button" data-action="new-habit" aria-label="New habit" title="New habit">${icon('plus')}</button></div>
    <div class="side-habits">${habitLinks || '<div class="side-habits-empty">No habits yet. <button type="button" class="link-btn" data-action="new-habit">Add one</button></div>'}</div>
    <div class="side-spacer"></div>
    <div class="local-card${online ? '' : ' is-offline'}">
      <div class="local-ico">${icon(online ? 'cloud' : 'cloudOff')}</div>
      <div class="local-copy"><b>${online ? 'Saved on this device' : 'Offline, still saving'}</b><span>${online ? 'Local-first · works offline' : 'Changes stay on this device'}</span></div>
    </div>
    <a class="profile${route.name === 'settings' ? ' is-active' : ''}" href="#/settings"${route.name === 'settings' ? ' aria-current="page"' : ''}>
      <span class="avatar">${esc(initial)}</span>
      <span class="profile-copy"><b>${esc(name || 'Your space')}</b><span>Settings &amp; data</span></span>
      ${icon('settings')}
    </a>
  </aside>`;
}

function mobileTopbarHtml(route) {
  const name = store.state.settings.name?.trim();
  const initial = (name || 'D').trim().charAt(0).toUpperCase();
  return `<header class="mobile-topbar">
    <a class="mt-brand" href="#/today">${brandmarkHtml()}<b>DailyTrack</b></a>
    <div class="mt-actions">
      <button class="icon-btn" type="button" data-action="open-command" aria-label="Search and commands">${icon('search')}</button>
      <a class="mt-avatar${route.name === 'settings' ? ' is-active' : ''}" href="#/settings" aria-label="Settings">${esc(initial)}</a>
    </div>
  </header>`;
}

function dockHtml(route) {
  const tab = (name, iconName, label) => `<a class="dock-tab${route.name === name ? ' active' : ''}" href="#/${name}"${route.name === name ? ' aria-current="page"' : ''}>
      <span class="dock-ico">${icon(iconName)}</span><span>${label}</span>
    </a>`;
  return `<nav class="dock" aria-label="Primary">
    ${tab('today', 'sun', 'Today')}
    ${tab('tracker', 'calendar', 'Tracker')}
    <button class="dock-plus" type="button" data-action="new-habit" aria-label="New habit">${icon('plus')}</button>
    ${tab('insights', 'chart', 'Insights')}
    ${tab('journal', 'journal', 'Journal')}
  </nav>`;
}

function renderRoute(route) {
  const ctx = { store, ui };
  switch (route.name) {
    case 'tracker': return renderTracker(ctx);
    case 'insights': return renderInsights(ctx);
    case 'journal': return renderJournal(ctx);
    case 'settings': return renderSettings(ctx);
    case 'habit': return renderHabit(ctx, route.id);
    case 'today':
    default:
      return renderToday(ctx);
  }
}

function renderApp({ scrollTop = false } = {}) {
  if (!app) return;
  const prevScroll = window.scrollY;
  // Preserve keyboard focus across re-renders for action controls.
  const active = document.activeElement;
  let focusSelector = null;
  if (active && active !== document.body && app.contains(active) && active.dataset?.action) {
    const { action, habit, date } = active.dataset;
    if (action && (action === 'toggle-check' || action === 'increment-habit' || action === 'skip-habit' || action === 'open-day')) {
      const h = habit ? `[data-habit="${CSS.escape(habit)}"]` : '';
      const d = date ? `[data-date="${date}"]` : '';
      focusSelector = `[data-action="${action}"]${h}${d}`;
    }
  }
  ui.now = new Date();
  const viewHtml = renderRoute(currentRoute);
  app.innerHTML = `${sidebarHtml(currentRoute)}<div class="app-main">${mobileTopbarHtml(currentRoute)}<main id="view-root" class="view-root">${viewHtml}</main><footer class="app-footer"><span class="footer-brand"><span class="footer-mark">${mascotMonoSvg()}</span>DailyTrack v${esc(APP_VERSION)}</span><span>Stored in this browser</span><span>Works offline</span></footer></div>${dockHtml(currentRoute)}`;
  document.title = `${pageTitle(currentRoute)} · DailyTrack`;
  lastRenderedKey = currentRoute.key;
  if (focusSelector) {
    const target = app.querySelector(focusSelector);
    if (target) target.focus({ preventScroll: true });
  }
  afterRender();
  if (scrollTop) window.scrollTo(0, 0);
  else window.scrollTo(0, prevScroll);
}

function afterRender() {
  // Heatmaps reveal the most recent weeks on small screens.
  app.querySelectorAll('[data-autoscroll="true"]').forEach((el) => {
    el.scrollLeft = el.scrollWidth;
  });
  app.querySelectorAll('[data-autoscroll-month]').forEach((el) => {
    const cell = el.querySelector('.tm-td.is-today');
    if (!cell) return;
    const cr = el.getBoundingClientRect();
    const r = cell.getBoundingClientRect();
    const labelWidth = 170;
    if (r.left < cr.left + labelWidth || r.right > cr.right - 12) {
      el.scrollLeft += (r.left - cr.left) - labelWidth - 12;
    }
  });
  updateAppBadge();
}

function updateAppBadge() {
  try {
    if (!('setAppBadge' in navigator)) return;
    const summary = getTodaySummary(
      store.state.habits, store.state.entries, todayISO(), store.state.settings.weekStart ?? 1,
    );
    const pending = Math.max(0, summary.total - summary.completed);
    if (summary.total === 0) {
      if (navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {});
    } else if (pending > 0) {
      navigator.setAppBadge(pending).catch(() => {});
    } else if (navigator.clearAppBadge) {
      navigator.clearAppBadge().catch(() => {});
    }
  } catch {
    // Badging API is optional.
  }
}

// Entry actions (with undo)

async function toggleCheck(habitId, date) {
  const habit = store.getHabit(habitId);
  if (!habit) return;
  const prev = store.getEntry(habitId, date);
  const previous = prev ? { ...prev } : null;
  const restore = async () => {
    await store.replaceEntry(habitId, date, previous);
    showToast('Change undone.', { tone: 'success' });
  };
  const weekStart = store.state.settings.weekStart ?? 1;
  if (isSuccess(prev)) {
    await store.saveEntry(habitId, date, { status: null, value: 0 });
    showToast(`${habit.name} marked not done.`, { actionLabel: 'Undo', onAction: restore });
    return;
  }
  const value = habit.type === 'check' ? 1 : Number(habit.target) || 1;
  await store.saveEntry(habitId, date, { status: 'done', value });
  const streaks = getStreaks(habit, store.entriesFor(habitId), todayISO(), weekStart);
  const flame = getFlameInfo(streaks.current, streaks.unit);
  let message;
  if (streaks.current > 0) {
    message = `${habit.name} done, ${streaks.current}-${streaks.unit} streak · ${flameLabel(flame)}.`;
  } else if (habit.type === 'check' || date === todayISO()) {
    message = `${habit.name} done.`;
  } else {
    message = `${habit.name} logged for ${formatDateMedium(date)}.`;
  }
  showToast(message, { actionLabel: 'Undo', onAction: restore, tone: 'success' });
}

async function incrementHabit(habitId, date) {
  const habit = store.getHabit(habitId);
  if (!habit || habit.type === 'check') return;
  const prev = store.getEntry(habitId, date);
  if (isSuccess(prev)) return;
  const previous = prev ? { ...prev } : null;
  const target = Number(habit.target) || 1;
  const minimum = Number(habit.minimum) || 0;
  const step = habit.type === 'duration' ? Math.min(5, target) : 1;
  const current = prev?.status === 'skipped' ? 0 : (Number(prev?.value) || 0);
  // If the previous value is already at or above target, nothing left to add.
  const value = roundTo(Math.min(target, current + step), 2);
  const status = value >= target ? 'done' : (minimum > 0 && value >= minimum ? 'minimum' : null);
  await store.saveEntry(habitId, date, { status, value });
  const restore = async () => {
    await store.replaceEntry(habitId, date, previous);
    showToast('Change undone.', { tone: 'success' });
  };
  if (status === 'done') {
    const weekStart = store.state.settings.weekStart ?? 1;
    const streaks = getStreaks(habit, store.entriesFor(habitId), todayISO(), weekStart);
    const flame = getFlameInfo(streaks.current, streaks.unit);
    const suffix = streaks.current > 0 ? `, ${streaks.current}-${streaks.unit} streak · ${flameLabel(flame)}.` : '.';
    showToast(`${habit.name} done${suffix}`, { actionLabel: 'Undo', onAction: restore, tone: 'success' });
  } else if (status === 'minimum' && prev?.status !== 'minimum') {
    showToast('Minimum day logged, it still counts toward your flame.', { actionLabel: 'Undo', onAction: restore, tone: 'success' });
  }
}

async function toggleSkip(habitId, date) {
  const habit = store.getHabit(habitId);
  if (!habit) return;
  const prev = store.getEntry(habitId, date);
  const previous = prev ? { ...prev } : null;
  const restore = async () => {
    await store.replaceEntry(habitId, date, previous);
    showToast('Change undone.', { tone: 'success' });
  };
  const wasSkipped = prev?.status === 'skipped';
  await store.saveEntry(habitId, date, { status: wasSkipped ? null : 'skipped', value: 0 });
  showToast(
    wasSkipped ? `Skip removed for ${habit.name}.` : `${habit.name} skipped. Rest days never break the flame.`,
    { actionLabel: 'Undo', onAction: restore },
  );
}

async function togglePauseWithUndo(habitId) {
  const result = await store.togglePause(habitId);
  const name = result.habit.name;
  const restore = async () => {
    await store.restoreHabitFields(habitId, { pauses: result.pausesBefore });
    showToast('Change undone.', { tone: 'success' });
  };
  showToast(
    result.paused ? `${name} paused. Your flame is frozen until you return.` : `${name} resumed. Welcome back.`,
    { actionLabel: 'Undo', onAction: restore, tone: result.paused ? 'default' : 'success' },
  );
}

async function toggleArchiveWithUndo(habitId) {
  const habit = store.getHabit(habitId);
  if (!habit) return;
  const archivedBefore = habit.archivedAt || null;
  const pausesBefore = JSON.parse(JSON.stringify(habit.pauses || []));
  const shouldArchive = !habit.archivedAt;
  await store.setHabitArchive(habitId, shouldArchive);
  const restore = async () => {
    await store.restoreHabitFields(habitId, { archivedAt: archivedBefore, pauses: pausesBefore });
    showToast('Change undone.', { tone: 'success' });
  };
  showToast(
    shouldArchive ? `${habit.name} archived. Its history and notes are safe.` : `${habit.name} restored.`,
    { actionLabel: 'Undo', onAction: restore, tone: shouldArchive ? 'default' : 'success' },
  );
}

function confirmDeleteHabit(habitId) {
  const habit = store.getHabit(habitId);
  if (!habit) return;
  openConfirm({
    title: `Delete "${habit.name}"?`,
    message: 'This removes the habit and all of its logged days and notes from this device. You can undo right after.',
    confirmLabel: 'Delete habit',
    danger: true,
    onConfirm: async () => {
      const snapshot = await store.deleteHabit(habitId);
      if (currentRoute.name === 'habit' && currentRoute.id === habitId) {
        location.hash = '#/today';
      }
      showToast(`${habit.name} deleted.`, {
        actionLabel: 'Undo',
        duration: 8000,
        onAction: async () => {
          await store.restoreDeleted(snapshot);
          showToast(`${habit.name} restored.`, { tone: 'success' });
        },
      });
    },
  });
}

async function moveHabit(habitId, dir) {
  const active = store.activeHabits().map((h) => h.id);
  const index = active.indexOf(habitId);
  const nextIndex = index + dir;
  if (index < 0 || nextIndex < 0 || nextIndex >= active.length) return;
  [active[index], active[nextIndex]] = [active[nextIndex], active[index]];
  await store.reorderActive(active);
  showToast(dir < 0 ? 'Moved up.' : 'Moved down.', { tone: 'success', duration: 2200 });
}

// Settings, import and theme

async function handleNotificationsToggle(checkbox) {
  try {
    if (checkbox.checked) {
      if (!notificationsSupported()) {
        checkbox.checked = false;
        showToast('This browser does not support notifications.', { tone: 'error' });
        return;
      }
      const res = await enableNotifications();
      if (res.granted) {
        await store.updateSettings({ notificationsEnabled: true });
        showToast('Browser nudges on. They work while DailyTrack is open.', { tone: 'success' });
      } else {
        checkbox.checked = false;
        await store.updateSettings({ notificationsEnabled: false });
        renderApp();
        showToast("Notifications weren't allowed. You can allow them in your browser's site settings.", { tone: 'error', duration: 6500 });
      }
    } else {
      await store.updateSettings({ notificationsEnabled: false });
      showToast('Browser nudges off.', { tone: 'success' });
    }
  } catch (err) {
    console.error(err);
    showToast(err?.message || 'Could not update notification settings.', { tone: 'error' });
  }
}

function resetUiAfterImport() {
  const now = new Date();
  const today = todayISO(now);
  ui.trackerAnchor = today;
  ui.trackerMonth = { year: now.getFullYear(), month: now.getMonth() };
  ui.trackerMode = window.matchMedia?.('(min-width: 900px)').matches ? 'month' : 'week';
  trackerModeTouched = false;
  ui.journalFilters = { query: '', source: 'all', mood: 'all' };
}

function handleImportFile(input) {
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  (async () => {
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('That backup is larger than 10 MB. Is it the right file?');
      const text = await file.text();
      let raw;
      try {
        raw = JSON.parse(text);
      } catch {
        throw new Error('That file is not valid JSON. Choose a DailyTrack backup (.json).');
      }
      const clean = sanitizeImportedData(raw);
      const hab = clean.habits.length;
      const ent = clean.entries.length;
      const jr = clean.journal.length;
      openConfirm({
        title: 'Replace local data with this backup?',
        message: `${file.name} contains ${hab} habit${hab === 1 ? '' : 's'}, ${ent} logged day${ent === 1 ? '' : 's'} and ${jr} reflection${jr === 1 ? '' : 's'}. Importing replaces everything currently saved in this browser on this device. Nothing is uploaded anywhere.`,
        confirmLabel: 'Replace my data',
        danger: true,
        onConfirm: async () => {
          await store.importData(raw);
          applyTheme(store.state.settings.theme, { cache: true });
          resetUiAfterImport();
          if (currentRoute.name === 'habit' && !store.getHabit(currentRoute.id)) {
            location.hash = '#/today';
          }
          renderApp({ scrollTop: true });
          showToast(`Backup imported, ${hab} habit${hab === 1 ? '' : 's'}, ${ent} logged day${ent === 1 ? '' : 's'} and ${jr} reflection${jr === 1 ? '' : 's'}.`, { tone: 'success', duration: 6500 });
        },
      });
    } catch (err) {
      console.error(err);
      showToast(err?.message || 'Could not read that backup.', { tone: 'error', duration: 6500 });
    }
  })();
}

// Delegated events

const ACTIONS = {
  'open-command': () => openCommandPalette(),
  'new-habit': () => openHabitForm(),
  'edit-habit': (data) => openHabitForm(data.habit),
  'open-day': (data) => openDaySheet(data.habit, data.date || todayISO()),
  'open-daily-note': (data) => openDailyNote(data.date || todayISO()),
  'toggle-check': (data) => toggleCheck(data.habit, data.date || todayISO()),
  'increment-habit': (data) => incrementHabit(data.habit, data.date || todayISO()),
  'skip-habit': (data) => toggleSkip(data.habit, data.date || todayISO()),
  'pause-habit': (data) => togglePauseWithUndo(data.habit),
  'archive-habit': (data) => toggleArchiveWithUndo(data.habit),
  'delete-habit': (data) => confirmDeleteHabit(data.habit),
  'move-habit': (data) => moveHabit(data.habit, Number(data.dir) || 0),
  'go-back': () => {
    if (window.history.length > 1) window.history.back();
    else location.hash = '#/today';
  },
  'tracker-mode': (data) => {
    ui.trackerMode = data.mode === 'month' ? 'month' : 'week';
    trackerModeTouched = true;
    renderApp();
  },
  'tracker-prev': () => shiftTracker(-1),
  'tracker-next': () => shiftTracker(1),
  'tracker-today': () => {
    const now = new Date();
    ui.trackerAnchor = todayISO(now);
    ui.trackerMonth = { year: now.getFullYear(), month: now.getMonth() };
    renderApp();
  },
  'set-theme': async (data) => {
    const theme = data.themeValue;
    await store.updateSettings({ theme });
    const label = theme === 'system' ? 'System' : theme === 'dark' ? 'Dark' : 'Light';
    showToast(`${label} theme on.`, { tone: 'success', duration: 2600 });
  },
  'set-week-start': async (data) => {
    const weekStart = Number(data.weekStart) === 0 ? 0 : 1;
    await store.updateSettings({ weekStart });
    showToast(weekStart === 1 ? 'Weeks now start on Monday.' : 'Weeks now start on Sunday.', { tone: 'success', duration: 2800 });
  },
  'export-json': () => {
    const name = downloadJSONBackup();
    showToast(`Backup downloaded, ${name}`, { tone: 'success' });
  },
  'export-csv': () => {
    const name = downloadCSVExport();
    showToast(`CSV downloaded, ${name}`, { tone: 'success' });
  },
  'import-json': () => {
    document.getElementById('import-file')?.click();
  },
  'download-ics': (data) => {
    const habit = store.getHabit(data.habit);
    if (!habit) return;
    const ok = downloadHabitICS(habit);
    showToast(
      ok ? 'Calendar reminder downloaded. Open it to add the recurring event.' : 'Calendar (.ics) export works for daily, weekday, or interval schedules.',
      { tone: ok ? 'success' : 'error', duration: 6000 },
    );
  },
  'clear-journal-filters': () => {
    ui.journalFilters = { query: '', source: 'all', mood: 'all' };
    renderApp();
  },
  'download-recap': async () => {
    const filename = await downloadRecapCard();
    showToast(`Recap card saved, ${filename}`, { tone: 'success' });
  },
};

function shiftTracker(dir) {
  if (ui.trackerMode === 'month') {
    const { year, month } = ui.trackerMonth || { year: new Date().getFullYear(), month: new Date().getMonth() };
    const d = new Date(year, month + dir, 1, 12);
    ui.trackerMonth = { year: d.getFullYear(), month: d.getMonth() };
  } else {
    ui.trackerAnchor = addDays(ui.trackerAnchor || todayISO(), dir * 7);
  }
  renderApp();
}

function onDocumentClick(event) {
  const el = event.target.closest('[data-action]');
  if (!el) return;
  if (el.closest('dialog')) return;
  if (el.disabled) return;
  const action = el.dataset.action;
  const handler = ACTIONS[action];
  if (!handler) return;
  event.preventDefault();
  if (actionBusy) return;
  actionBusy = true;
  Promise.resolve()
    .then(() => handler(el.dataset, el, event))
    .catch((err) => {
      console.error(err);
      showToast(err?.message || 'Something went wrong. Please try again.', { tone: 'error' });
    })
    .finally(() => {
      actionBusy = false;
    });
}

function updateJournalListDom() {
  const list = document.getElementById('journal-list');
  if (!list) return;
  const result = journalListHtml({ store, ui }, todayISO());
  list.innerHTML = result.html;
  const count = document.getElementById('journal-count');
  if (count) count.textContent = result.countText;
}

function onDocumentInput(event) {
  const target = event.target;
  if (target.id === 'journal-search') {
    ui.journalFilters.query = target.value;
    updateJournalListDom();
  }
}

function onDocumentChange(event) {
  const target = event.target;
  if (target.id === 'journal-habit') {
    ui.journalFilters.source = target.value;
    updateJournalListDom();
  } else if (target.id === 'journal-mood') {
    ui.journalFilters.mood = target.value;
    updateJournalListDom();
  } else if (target.id === 'notifications-toggle') {
    handleNotificationsToggle(target);
  } else if (target.id === 'import-file') {
    handleImportFile(target);
  }
}

function onDocumentSubmit(event) {
  const form = event.target;
  if (form.id !== 'settings-name-form') return;
  event.preventDefault();
  const input = form.querySelector('input[name="name"]');
  const name = (input?.value || '').trim().slice(0, 40);
  store.updateSettings({ name })
    .then(() => {
      showToast(name ? `Saved. Hello, ${name}.` : 'Name cleared.', { tone: 'success', duration: 2600 });
    })
    .catch((err) => {
      console.error(err);
      showToast(err?.message || 'Could not save your name.', { tone: 'error' });
    });
}

function isTypingTarget(target) {
  if (!(target instanceof Element)) return false;
  return !!target.closest('input, textarea, select, [contenteditable="true"]');
}

function onGlobalKeydown(event) {
  // Command palette works everywhere except on top of another modal.
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    if (isModalOpen()) return;
    event.preventDefault();
    openCommandPalette();
    return;
  }
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
  if (isModalOpen() || actionBusy) return;
  if (isTypingTarget(event.target)) return;
  if (event.repeat) return;

  const key = event.key;
  if (key === 'n' || key === 'N') {
    event.preventDefault();
    openHabitForm();
  } else if (key === 'd' || key === 'D') {
    event.preventDefault();
    openDailyNote(todayISO());
  } else if (key === '/') {
    event.preventDefault();
    openCommandPalette();
  } else if (['1', '2', '3', '4', '5'].includes(key)) {
    const page = ['today', 'tracker', 'insights', 'journal', 'settings'][Number(key) - 1];
    event.preventDefault();
    if (currentRoute.name !== page) location.hash = `#/${page}`;
  }
}

// Expose for debugging in the console during development; harmless in production.
window.__dailyTrack = { store, ui };

boot();
