import { store } from '../data/store.js';
import { todayISO } from '../core/dates.js';
import { scheduleLabel } from '../core/schedule.js';
import { openModal, icon, showToast } from '../ui/ui.js';
import { openHabitForm } from './habitForm.js';
import { openDailyNote } from './dailyNote.js';
import { downloadJSONBackup, downloadCSVExport } from '../features/downloads.js';
import { esc } from '../core/util.js';

export function openCommandPalette() {
  const today = todayISO();
  const weekStart = store.state.settings.weekStart ?? 1;
  const resolvedTheme = document.documentElement.dataset.theme || 'light';
  const go = (hash) => () => {
    if (location.hash !== hash) location.hash = hash;
  };

  const commands = [
    { group: 'Go to', id: 'today', label: 'Today', sub: 'Daily check-in', icon: 'sun', hint: '1', keywords: 'home today check in', run: go('#/today') },
    { group: 'Go to', id: 'tracker', label: 'Tracker', sub: 'Week and month view', icon: 'calendar', hint: '2', keywords: 'tracker calendar week month', run: go('#/tracker') },
    { group: 'Go to', id: 'insights', label: 'Insights', sub: 'Weekly review, trends, heatmap', icon: 'chart', hint: '3', keywords: 'insights stats trends heatmap review', run: go('#/insights') },
    { group: 'Go to', id: 'journal', label: 'Journal', sub: 'Search your reflections', icon: 'journal', hint: '4', keywords: 'journal notes reflections search', run: go('#/journal') },
    { group: 'Go to', id: 'settings', label: 'Settings', sub: 'Theme, data, reminders, habits', icon: 'settings', hint: '5', keywords: 'settings preferences theme data export', run: go('#/settings') },
    { group: 'Create', id: 'new-habit', label: 'New habit', sub: 'Start something small', icon: 'plus', hint: 'N', keywords: 'new add create habit', run: () => openHabitForm() },
    { group: 'Create', id: 'daily-note', label: "Today's reflection", sub: 'Write a line for today', icon: 'pen', hint: 'D', keywords: 'journal daily note reflection mood', run: () => openDailyNote(today) },
    ...store.activeHabits().map((h) => ({
      group: 'Habits',
      id: `habit-${h.id}`,
      label: h.name,
      sub: `Open habit · ${scheduleLabel(h.schedule, weekStart)}`,
      icon: h.icon,
      keywords: `habit ${h.name} ${scheduleLabel(h.schedule, weekStart)}`,
      run: go(`#/habit/${h.id}`),
    })),
    { group: 'Data', id: 'export-json', label: 'Export backup (.json)', sub: 'Download all local data', icon: 'download', keywords: 'export backup json download data', run: () => { const name = downloadJSONBackup(); showToast(`Backup downloaded, ${name}`, { tone: 'success' }); } },
    { group: 'Data', id: 'export-csv', label: 'Export CSV', sub: 'Spreadsheet-friendly export', icon: 'download', keywords: 'export csv excel spreadsheet data', run: () => { const name = downloadCSVExport(); showToast(`CSV downloaded, ${name}`, { tone: 'success' }); } },
    { group: 'Appearance', id: 'toggle-theme', label: `Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`, sub: `Currently ${resolvedTheme}`, icon: resolvedTheme === 'dark' ? 'sun' : 'moon', keywords: 'theme dark light toggle appearance', run: async () => { const next = resolvedTheme === 'dark' ? 'light' : 'dark'; await store.updateSettings({ theme: next }); showToast(`${next === 'dark' ? 'Dark' : 'Light'} mode on.`, { tone: 'success' }); } },
  ];

  let filtered = commands;
  let activeIndex = 0;
  let chosen = null;

  const html = `<div class="modal-card command-card">
    <div class="cp-search">
      <span class="cp-search-ic">${icon('search')}</span>
      <input id="cp-input" type="text" placeholder="Search habits, pages, commands…" autocomplete="off" spellcheck="false" aria-label="Search commands" role="combobox" aria-expanded="true" aria-controls="cp-list" aria-autocomplete="list">
      <kbd>Esc</kbd>
    </div>
    <div class="cp-list" id="cp-list" role="listbox" aria-label="Commands"></div>
    <div class="cp-foot">
      <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
      <span><kbd>Enter</kbd> select</span>
      <span class="cp-local">${icon('shield')} Local &amp; private</span>
    </div>
  </div>`;

  return openModal({
    html,
    className: 'modal-command',
    onMount(api) {
      const input = api.dialog.querySelector('#cp-input');
      const list = api.dialog.querySelector('#cp-list');

      function filterCommands(query) {
        const q = query.trim().toLowerCase();
        if (!q) return commands;
        const tokens = q.split(/\s+/);
        return commands.filter((cmd) => {
          const hay = `${cmd.label} ${cmd.sub || ''} ${cmd.group} ${cmd.keywords || ''}`.toLowerCase();
          return tokens.every((token) => hay.includes(token));
        });
      }

      function renderList({ keepScroll = false } = {}) {
        if (filtered.length === 0) {
          list.innerHTML = `<div class="cp-empty">No commands found. Try "habit", "journal", "export", or a habit name.</div>`;
          return;
        }
        let htmlParts = '';
        let lastGroup = '';
        filtered.forEach((cmd, index) => {
          if (cmd.group !== lastGroup) {
            htmlParts += `<div class="cp-group" role="presentation">${esc(cmd.group)}</div>`;
            lastGroup = cmd.group;
          }
          const active = index === activeIndex;
          htmlParts += `<button type="button" class="cp-item${active ? ' is-active' : ''}" data-index="${index}" role="option" aria-selected="${active}" id="cp-item-${index}">
            <span class="cp-icon">${icon(cmd.icon)}</span>
            <span class="cp-copy"><b>${esc(cmd.label)}</b><small>${esc(cmd.sub || '')}</small></span>
            ${cmd.hint ? `<kbd>${esc(cmd.hint)}</kbd>` : ''}
          </button>`;
        });
        list.innerHTML = htmlParts;
        if (!keepScroll) list.scrollTop = 0;
        list.querySelector('.cp-item.is-active')?.scrollIntoView({ block: 'nearest' });
        input.setAttribute('aria-activedescendant', `cp-item-${activeIndex}`);
      }

      function execute(cmd) {
        if (!cmd) return;
        chosen = cmd;
        api.close('run');
      }

      input.addEventListener('input', () => {
        filtered = filterCommands(input.value);
        activeIndex = 0;
        renderList();
      });

      input.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          if (!filtered.length) return;
          activeIndex = (activeIndex + 1) % filtered.length;
          renderList({ keepScroll: true });
        } else if (event.key === 'ArrowUp') {
          event.preventDefault();
          if (!filtered.length) return;
          activeIndex = (activeIndex - 1 + filtered.length) % filtered.length;
          renderList({ keepScroll: true });
        } else if (event.key === 'Enter') {
          event.preventDefault();
          execute(filtered[activeIndex]);
        }
      });

      list.addEventListener('click', (event) => {
        const item = event.target.closest('.cp-item');
        if (!item) return;
        execute(filtered[Number(item.dataset.index)]);
      });
      list.addEventListener('mousemove', (event) => {
        const item = event.target.closest('.cp-item');
        if (!item) return;
        const idx = Number(item.dataset.index);
        if (idx === activeIndex) return;
        activeIndex = idx;
        list.querySelectorAll('.cp-item').forEach((el) => {
          const on = Number(el.dataset.index) === activeIndex;
          el.classList.toggle('is-active', on);
          el.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        input.setAttribute('aria-activedescendant', `cp-item-${activeIndex}`);
      });

      renderList();
      input.focus({ preventScroll: true });
    },
    onClose(reason) {
      if (reason === 'run' && chosen) {
        Promise.resolve()
          .then(() => chosen.run())
          .catch((err) => {
            console.error(err);
            showToast(err?.message || 'That command could not run.', { tone: 'error' });
          });
      }
    },
  });
}
