// Settings: name, theme, week start, reminders, local data, habit management.
import {
  todayISO, formatDateMedium, formatTimeLabel, toISO,
} from '../core/dates.js';
import {
  isPausedOn, scheduleLabel, targetSummary, isWeeklyFlexible,
} from '../core/schedule.js';
import { getStreaks } from '../core/stats.js';
import { APP_VERSION } from '../core/templates.js';
import { icon, tileHtml, logoSvg, themeSwatchHtml } from '../ui/ui.js';
import { notificationsSupported, notificationPermission } from '../features/reminders.js';
import { resolveTheme, SORTED_THEMES } from '../ui/theme.js';
import { themeDisplayName } from '../ui/themes.js';
import { esc, formatNum } from '../core/util.js';

function sectionHead(iconName, title, sub = '') {
  return `<div class="section-head">
    <div class="section-title-row">
      <span class="section-icon">${icon(iconName)}</span>
      <div><h2 class="section-title">${esc(title)}</h2>${sub ? `<p class="section-sub">${esc(sub)}</p>` : ''}</div>
    </div>
  </div>`;
}

function themeOptionsHtml(selected) {
  return SORTED_THEMES.map((t) => `<option value="${esc(t.name)}"${t.name === selected ? ' selected' : ''}>${esc(themeDisplayName(t.name))}</option>`).join('');
}

function manageRow(habit, store, { today, weekStart, archived, index, total }) {
  const entries = store.entriesFor(habit.id);
  const paused = isPausedOn(habit, today);
  const streaks = getStreaks(habit, entries, today, weekStart);
  const bits = [esc(scheduleLabel(habit.schedule, weekStart))];
  if (habit.type !== 'check') bits.push(esc(targetSummary(habit)));
  if (isWeeklyFlexible(habit)) bits.push(`${habit.schedule.timesPerWeek}× per week`);
  if (habit.reminder?.enabled) bits.push(`${icon('bell')} ${esc(formatTimeLabel(habit.reminder.time))}`);
  if (!archived) bits.push(streaks.current > 0 ? `${streaks.current} ${streaks.unit} streak` : 'Flame out');
  const sub = bits.join(' · ');

  const reorder = archived ? '' : `<div class="reorder-group" role="group" aria-label="Reorder ${esc(habit.name)}">
      <button class="icon-action" type="button" data-action="move-habit" data-habit="${esc(habit.id)}" data-dir="-1" aria-label="Move ${esc(habit.name)} up" ${index === 0 ? 'disabled' : ''}>${icon('chevronDown', 'ic-up')}</button>
      <button class="icon-action" type="button" data-action="move-habit" data-habit="${esc(habit.id)}" data-dir="1" aria-label="Move ${esc(habit.name)} down" ${index === total - 1 ? 'disabled' : ''}>${icon('chevronDown')}</button>
    </div>`;

  const actions = archived
    ? `<button class="btn btn-ghost btn-sm" type="button" data-action="archive-habit" data-habit="${esc(habit.id)}" data-archived="true">${icon('restore')} Restore</button>
       <button class="icon-action icon-action--danger" type="button" data-action="delete-habit" data-habit="${esc(habit.id)}" aria-label="Delete ${esc(habit.name)}" title="Delete habit">${icon('trash')}</button>`
    : `<button class="icon-action" type="button" data-action="edit-habit" data-habit="${esc(habit.id)}" aria-label="Edit ${esc(habit.name)}" title="Edit">${icon('edit')}</button>
       <button class="icon-action" type="button" data-action="pause-habit" data-habit="${esc(habit.id)}" aria-label="${paused ? 'Resume' : 'Pause'} ${esc(habit.name)}" title="${paused ? 'Resume habit' : 'Pause habit'}">${icon(paused ? 'play' : 'pause')}</button>
       <button class="icon-action" type="button" data-action="archive-habit" data-habit="${esc(habit.id)}" data-archived="false" aria-label="Archive ${esc(habit.name)}" title="Archive">${icon('archive')}</button>
       <button class="icon-action icon-action--danger" type="button" data-action="delete-habit" data-habit="${esc(habit.id)}" aria-label="Delete ${esc(habit.name)}" title="Delete habit">${icon('trash')}</button>`;

  return `<div class="manage-row${archived ? ' is-archived' : ''}">
    ${reorder}
    ${tileHtml(habit, 'md')}
    <div class="manage-copy">
      <div class="manage-name">${esc(habit.name)} ${paused ? `<span class="pill pill-warn pill-xs">${icon('pause')} Paused</span>` : ''} ${archived && habit.archivedAt ? `<span class="pill pill-soft pill-xs">Archived ${esc(formatDateMedium(toISO(new Date(habit.archivedAt))))}</span>` : ''}</div>
      <div class="manage-sub">${sub}</div>
    </div>
    <div class="manage-actions">${actions}</div>
  </div>`;
}

export function renderSettings({ store }) {
  const settings = store.state.settings;
  const today = todayISO();
  const weekStart = settings.weekStart ?? 1;
  const clockFormat = settings.clockFormat === '12' ? '12' : '24';
  const active = store.activeHabits();
  const archived = store.archivedHabits();
  const counts = store.statsSummary();
  const supported = notificationsSupported();
  const permission = notificationPermission();
  const notifOn = settings.notificationsEnabled && supported && permission === 'granted';
  const permissionLabel = !supported ? 'Not supported in this browser'
    : permission === 'granted' ? 'Allowed on this device'
      : permission === 'denied' ? 'Blocked in browser settings'
        : 'Not enabled yet';
  const reminderHabits = store.state.habits.filter((h) => h.reminder?.enabled && !h.archivedAt);
  const migration = store.migrationInfo;

  const profile = `<section class="card settings-card">
    ${sectionHead('user', 'Your name', 'Used only for the greeting. Optional.')}
    <form class="name-form" id="settings-name-form" data-form="settings-name">
      <label class="field-label" for="settings-name">What should we call you?</label>
      <div class="name-form-row">
        <input class="text-input" id="settings-name" name="name" type="text" maxlength="40" placeholder="Your name (optional)" value="${esc(settings.name)}" autocomplete="given-name">
        <button class="btn btn-primary" type="submit">Save</button>
      </div>
    </form>
  </section>`;

  const resolved = resolveTheme(settings);
  const themeLabel = resolved.name === 'custom' ? 'custom theme' : themeDisplayName(resolved.name);
  const appearance = `<section class="card settings-card settings-appearance">
    ${sectionHead('settings', 'Theme', 'Monkeytype themes, custom colors, or auto light and dark.')}
    <div class="setting-block">
      <div class="theme-current-row">
        ${themeSwatchHtml(resolved.colors, 'theme-current-swatch')}
        <div class="theme-current-copy">
          <span class="mini-label">current theme</span>
          <b id="settings-theme-name">${esc(themeLabel)}</b>
        </div>
        <button class="btn btn-primary btn-sm" type="button" data-action="open-theme-picker">${icon('star')} change theme</button>
      </div>
      <p class="setting-hint">${SORTED_THEMES.length} presets, favorites, random selection and a full custom palette editor.</p>
    </div>
    <div class="setting-block">
      <div class="switch-row">
        <div class="switch-copy">
          <b>auto switch theme</b>
          <span>Follow your device: use a light theme or a dark theme automatically.</span>
        </div>
        <label class="switch" title="Auto switch theme">
          <input type="checkbox" id="auto-switch-theme" ${settings.autoSwitchTheme ? 'checked' : ''} aria-label="Auto switch theme">
          <span class="switch-track"><span class="switch-thumb"></span></span>
        </label>
      </div>
      ${settings.autoSwitchTheme ? `<div class="theme-auto-grid">
        <label class="theme-auto-field" for="theme-light-select"><span>light theme</span>
          <select id="theme-light-select" class="theme-select">${themeOptionsHtml(settings.themeLight)}</select>
        </label>
        <label class="theme-auto-field" for="theme-dark-select"><span>dark theme</span>
          <select id="theme-dark-select" class="theme-select">${themeOptionsHtml(settings.themeDark)}</select>
        </label>
      </div>` : ''}
    </div>
    <div class="setting-block">
      <div class="setting-label">Week starts on</div>
      <div class="segmented" role="group" aria-label="First day of week">
        <button type="button" class="seg-btn${weekStart === 1 ? ' is-active' : ''}" data-action="set-week-start" data-week-start="1" aria-pressed="${weekStart === 1}">monday</button>
        <button type="button" class="seg-btn${weekStart === 0 ? ' is-active' : ''}" data-action="set-week-start" data-week-start="0" aria-pressed="${weekStart === 0}">sunday</button>
      </div>
      <p class="setting-hint">${weekStart === 1 ? 'Weeks run Monday to Sunday in Tracker, Today and Insights.' : 'Weeks run Sunday to Saturday in Tracker, Today and Insights.'}</p>
    </div>
    <div class="setting-block">
      <div class="setting-label">Clock format</div>
      <div class="segmented" role="group" aria-label="Clock format">
        <button type="button" class="seg-btn${clockFormat === '24' ? ' is-active' : ''}" data-action="set-clock-format" data-clock-format="24" aria-pressed="${clockFormat === '24'}">24-hour</button>
        <button type="button" class="seg-btn${clockFormat === '12' ? ' is-active' : ''}" data-action="set-clock-format" data-clock-format="12" aria-pressed="${clockFormat === '12'}">12-hour</button>
      </div>
      <p class="setting-hint">${clockFormat === '12' ? 'Today clock shows hours with AM / PM, for example 07:23:15 PM.' : 'Today clock uses 24-hour time, for example 19:23:15.'}</p>
    </div>
  </section>`;

  const reminders = `<section class="card settings-card" id="reminders">
    ${sectionHead('bell', 'Reminders', 'Opt-in nudges while the app is open. No cloud push.')}
    <div class="switch-row">
      <div class="switch-copy">
        <b>Browser nudges while DailyTrack is open</b>
        <span>Status: ${esc(permissionLabel)}</span>
      </div>
      <label class="switch" title="Browser nudges while DailyTrack is open">
        <input type="checkbox" id="notifications-toggle" data-change="notifications" ${notifOn ? 'checked' : ''} ${(!supported || permission === 'denied') ? 'disabled' : ''} aria-label="Browser nudges while DailyTrack is open">
        <span class="switch-track"><span class="switch-thumb"></span></span>
      </label>
    </div>
    <p class="setting-hint">Because there is no account or server, notifications cannot be pushed while the app is closed. For reminders on your phone or computer calendar, edit a habit and use <b>.ics</b>, recurring and private.</p>
    ${reminderHabits.length
      ? `<div class="reminder-chip-row">${reminderHabits.map((h) => `<span class="reminder-chip">${icon('clock')} ${esc(h.name)} · ${esc(formatTimeLabel(h.reminder.time))}</span>`).join('')}</div>`
      : `<p class="setting-hint setting-hint--muted">No habit reminder times yet. Open a habit → Edit to set a time and download its calendar reminder.</p>`}
    ${permission === 'denied' ? '<p class="setting-warning">Notifications are blocked by your browser. Allow them in the site settings for this page to use browser nudges.</p>' : ''}
  </section>`;

  const data = `<section class="card settings-card">
    ${sectionHead('database', 'Your data, your device', 'No account. No cloud. No tracking. Everything is saved locally.')}
    <div class="data-banner">
      <span class="data-banner-icon">${icon('shield')}</span>
      <div>
        <b>Saved on this device only</b>
        <p>Your habits, notes and settings live in this browser. Clearing browser data removes them, so export a backup now and then. Import it on another PC or phone to move your data.</p>
      </div>
    </div>
    <div class="data-stats">
      <div><b>${formatNum(counts.activeHabits)}</b><span>active habits</span></div>
      <div><b>${formatNum(counts.entries)}</b><span>logged days</span></div>
      <div><b>${formatNum(counts.journal)}</b><span>reflections</span></div>
      <div><b>${formatNum(counts.archivedHabits)}</b><span>archived</span></div>
    </div>
    ${migration?.migrated ? `<div class="notice notice-info notice--compact">${icon('checkCircle')} <div><b>Imported from v2:</b> ${migration.habits} habit${migration.habits === 1 ? '' : 's'} and ${migration.entries} entr${migration.entries === 1 ? 'y' : 'ies'} were moved into v3. A backup of the old data is kept locally.</div></div>` : ''}
    <div class="data-actions">
      <button class="btn btn-primary" type="button" data-action="export-json">${icon('download')} Export backup (.json)</button>
      <button class="btn btn-ghost" type="button" data-action="export-csv">${icon('download')} Export CSV</button>
      <button class="btn btn-ghost" type="button" data-action="import-json">${icon('upload')} Import backup</button>
      <input type="file" id="import-file" accept=".json,application/json" hidden>
    </div>
    <p class="setting-hint">JSON backups include every habit, day, note, theme and week-start choice. CSV opens in Excel, Numbers or Google Sheets.</p>
  </section>`;

  const activeRows = active.map((h, i) => manageRow(h, store, { today, weekStart, archived: false, index: i, total: active.length })).join('');
  const archivedRows = archived.map((h, i) => manageRow(h, store, { today, weekStart, archived: true, index: i, total: archived.length })).join('');

  const habits = `<section class="card settings-card settings-habits">
    <div class="section-head">
      <div class="section-title-row">
        <span class="section-icon">${icon('list')}</span>
        <div><h2 class="section-title">Habits</h2><p class="section-sub">Edit, reorder, pause, archive or delete. Deleted habits can be undone right after.</p></div>
      </div>
      <button class="btn btn-primary btn-sm" type="button" data-action="new-habit">${icon('plus')} New habit</button>
    </div>
    ${active.length
      ? `<div class="manage-list">${activeRows}</div>`
      : `<div class="soft-empty-inline"><div class="soft-empty-icon">${icon('flame')}</div><p>No active habits yet. Add one small thing to begin.</p><button class="btn btn-primary btn-sm" type="button" data-action="new-habit">${icon('plus')} Add habit</button></div>`}
    ${archived.length ? `<div class="manage-archived"><h3 class="manage-subhead">${icon('archive')} Archived (${archived.length})</h3><div class="manage-list">${archivedRows}</div></div>` : ''}
  </section>`;

  const about = `<section class="card settings-card settings-about">
    <div class="about-copy">
      <div class="about-brandline">
        <span class="brand-lockup brand-lockup--sm">${logoSvg()}<span class="brand-word">dailytrack</span></span>
        <span class="mini-label">v${esc(APP_VERSION)}</span>
      </div>
      <h2>Small habits, daily glow.</h2>
      <p>A local-first habit tracker that works offline on your computer and phone. No account, no ads and no tracking.</p>
      <p class="about-credit">Created by apache2op. Design inspired by Monkeytype.</p>
      <div class="about-tags">
        <span>${icon('shield')} Private</span>
        <span>${icon('cloud')} Offline-ready</span>
        <span>${icon('heart')} Open source</span>
        <a href="https://github.com/apache2op/DailyTrack" target="_blank" rel="noopener noreferrer">${icon('github')} github</a>
      </div>
    </div>
    <span class="about-watermark" aria-hidden="true">${logoSvg()}</span>
  </section>`;

  return `<div class="view settings-view">
    <header class="view-head">
      <div class="view-head-copy">
        <div class="overline">Make DailyTrack yours</div>
        <h1 class="view-title">settings</h1>
      </div>
    </header>
    <div class="settings-grid">
      ${profile}
      ${appearance}
      ${reminders}
      ${data}
      ${habits}
      ${about}
    </div>
  </div>`;
}
