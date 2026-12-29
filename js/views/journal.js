// Journal: searchable, filterable timeline of daily reflections + habit notes.
import {
  todayISO, formatDateLong, formatDateMedium, formatTimestamp, addDays,
} from '../dates.js';
import { icon, tileHtml, statusMeta } from '../ui.js';
import { esc } from '../util.js';

function getFilterState(ui) {
  const f = ui?.journalFilters || {};
  return {
    query: String(f.query || ''),
    source: String(f.source || 'all'),
    mood: String(f.mood || 'all'),
  };
}

function collectItems(store) {
  const items = [];
  for (const note of store.state.journal.values()) {
    if (note.date > todayISO()) continue;
    items.push({
      type: 'daily',
      date: note.date,
      text: note.text || '',
      mood: note.mood || null,
      energy: note.energy || null,
      updatedAt: note.updatedAt || note.createdAt || '',
    });
  }
  for (const habit of store.state.habits) {
    const entries = store.entriesFor(habit.id);
    for (const entry of entries.values()) {
      if (!entry.note || !entry.note.trim()) continue;
      items.push({
        type: 'habit',
        date: entry.date,
        habitId: habit.id,
        habitName: habit.name,
        habitColor: habit.color,
        habitIcon: habit.icon,
        status: entry.status || null,
        value: entry.value || 0,
        late: !!entry.late,
        text: entry.note.trim(),
        updatedAt: entry.updatedAt || entry.createdAt || '',
      });
    }
  }
  return items;
}

function moodBucket(mood) {
  const m = Number(mood);
  if (!m) return null;
  if (m <= 2) return 'low';
  if (m === 3) return 'mid';
  return 'good';
}

function matchesFilters(item, filters) {
  if (filters.source === 'daily' && item.type !== 'daily') return false;
  if (filters.source.startsWith('habit:') && (item.type !== 'habit' || item.habitId !== filters.source.slice(6))) return false;
  if (filters.mood !== 'all') {
    if (item.type !== 'daily') return false;
    if (moodBucket(item.mood) !== filters.mood) return false;
  }
  const q = filters.query.trim().toLowerCase();
  if (q) {
    const haystack = [
      item.text,
      item.habitName || '',
      formatDateLong(item.date),
      formatDateMedium(item.date),
      item.date,
    ].join(' ').toLowerCase();
    if (!q.split(/\s+/).every((token) => haystack.includes(token))) return false;
  }
  return true;
}

function dateHeading(date, today) {
  if (date === today) return `Today · ${formatDateLong(date)}`;
  if (date === addDays(today, -1)) return `Yesterday · ${formatDateLong(date)}`;
  const year = date.slice(0, 4);
  return year === today.slice(0, 4) ? formatDateLong(date) : `${formatDateLong(date)} ${year}`;
}

function itemHtml(item, today) {
  if (item.type === 'daily') {
    const chips = [];
    if (item.mood) chips.push(`<span class="pill pill-soft">${icon('heart')} Mood ${item.mood}/5</span>`);
    if (item.energy) chips.push(`<span class="pill pill-soft">${icon('flame')} Energy ${item.energy}/5</span>`);
    return `<article class="journal-item journal-item--daily">
      <div class="journal-item-main">
        <span class="journal-tile journal-tile--daily">${icon('pen')}</span>
        <div class="journal-item-copy">
          <div class="journal-item-meta">
            <span class="journal-source">Daily reflection</span>
            ${chips.join('')}
          </div>
          ${item.text ? `<p class="journal-text">${esc(item.text)}</p>` : '<p class="journal-text journal-text--muted">A mood and energy check-in, no words needed.</p>'}
          ${item.updatedAt ? `<div class="journal-item-foot">${icon('clock')} Saved ${esc(formatTimestamp(item.updatedAt))}</div>` : ''}
        </div>
        <button class="btn btn-ghost btn-sm journal-open" type="button" data-action="open-daily-note" data-date="${item.date}" aria-label="Edit reflection for ${esc(formatDateMedium(item.date))}">${icon('edit')} <span>Edit</span></button>
      </div>
    </article>`;
  }
  const meta = item.status ? statusMeta(item.status) : null;
  const statusPill = item.status
    ? `<span class="pill pill-status pill-${esc(item.status)}">${icon(meta.icon)} ${esc(item.status === 'done' ? 'Done' : meta.label)}</span>`
    : '<span class="pill pill-soft">Note only</span>';
  const habitTile = tileHtml({ color: item.habitColor, icon: item.habitIcon }, 'sm');
  return `<article class="journal-item journal-item--habit" style="--habit:${esc(item.habitColor)}">
    <div class="journal-item-main">
      ${habitTile}
      <div class="journal-item-copy">
        <div class="journal-item-meta">
          <a class="journal-source journal-source--link" href="#/habit/${esc(item.habitId)}">${esc(item.habitName)}</a>
          ${statusPill}
          ${item.late ? '<span class="tag tag-late">Logged late</span>' : ''}
        </div>
        <p class="journal-text">${esc(item.text)}</p>
        <div class="journal-item-foot">${icon('calendar')} ${esc(formatDateLong(item.date))}</div>
      </div>
      <button class="btn btn-ghost btn-sm journal-open" type="button" data-action="open-day" data-habit="${esc(item.habitId)}" data-date="${item.date}" aria-label="Open ${esc(item.habitName)} on ${esc(formatDateMedium(item.date))}">${icon('edit')} <span>Open day</span></button>
    </div>
  </article>`;
}

export function journalListHtml(ctx, today = todayISO()) {
  const { store, ui } = ctx;
  const filters = getFilterState(ui);
  const all = collectItems(store);
  const filtered = all.filter((item) => matchesFilters(item, filters));

  // Count for the header line.
  const countText = filtered.length === 0
    ? 'No reflections found'
    : `${filtered.length} reflection${filtered.length === 1 ? '' : 's'}${filtered.length !== all.length ? ` of ${all.length}` : ''}`;

  if (filtered.length === 0) {
    if (all.length === 0) {
      return {
        countText,
        html: `<div class="card empty-block journal-empty">
          <div class="empty-icon">${icon('journal')}</div>
          <h2>No reflections yet</h2>
          <p>Add a line to any habit day, or write a daily reflection. Everything stays on this device.</p>
          <div class="empty-action"><button class="btn btn-primary" type="button" data-action="open-daily-note" data-date="${today}">${icon('pen')} Write today's line</button></div>
        </div>`,
      };
    }
    return {
      countText,
      html: `<div class="card empty-block journal-empty">
        <div class="empty-icon">${icon('search')}</div>
        <h2>No reflections match those filters</h2>
        <p>Try a different search, source, or mood, or clear the filters to see every entry.</p>
        <div class="empty-action"><button class="btn btn-ghost" type="button" data-action="clear-journal-filters">Clear filters</button></div>
      </div>`,
    };
  }

  const groups = new Map();
  for (const item of filtered) {
    if (!groups.has(item.date)) groups.set(item.date, []);
    groups.get(item.date).push(item);
  }
  const dates = [...groups.keys()].sort((a, b) => b.localeCompare(a));
  const html = dates.map((date) => {
    const items = groups.get(date).sort((a, b) => {
      if (a.type !== b.type) return a.type === 'daily' ? -1 : 1;
      return String(b.updatedAt).localeCompare(String(a.updatedAt));
    });
    return `<section class="journal-day" aria-label="${esc(formatDateLong(date))}">
      <h2 class="journal-day-title">${esc(dateHeading(date, today))}</h2>
      <div class="journal-day-items">${items.map((item) => itemHtml(item, today)).join('')}</div>
    </section>`;
  }).join('');

  return { countText, html };
}

function sourceOptions(store) {
  const options = [
    { value: 'all', label: 'All reflections' },
    { value: 'daily', label: 'Daily reflections' },
  ];
  for (const habit of store.activeHabits()) options.push({ value: `habit:${habit.id}`, label: habit.name });
  for (const habit of store.archivedHabits()) options.push({ value: `habit:${habit.id}`, label: `${habit.name} (archived)` });
  return options;
}

function moodOptions() {
  return [
    { value: 'all', label: 'Any mood' },
    { value: 'good', label: 'Good (4–5)' },
    { value: 'mid', label: 'Okay (3)' },
    { value: 'low', label: 'Low (1–2)' },
  ];
}

export function renderJournal(ctx) {
  const { store, ui } = ctx;
  const today = todayISO();
  const filters = getFilterState(ui);
  const sources = sourceOptions(store);
  // If a previously selected habit was deleted, fall back safely to all.
  if (filters.source.startsWith('habit:') && !sources.some((o) => o.value === filters.source)) filters.source = 'all';
  const { html, countText } = journalListHtml({ store, ui: { ...ui, journalFilters: filters } }, today);

  const head = `<header class="view-head">
    <div class="view-head-copy">
      <div class="overline">Reflections · private by default</div>
      <h1 class="view-title">Journal</h1>
    </div>
    <div class="head-tools">
      <button class="btn btn-primary" type="button" data-action="open-daily-note" data-date="${today}">${icon('pen')} <span>Today's line</span></button>
    </div>
  </header>`;

  const filtersBar = `<div class="card journal-filters">
    <label class="journal-search-wrap" for="journal-search">
      ${icon('search')}
      <span class="sr-only">Search reflections and notes</span>
      <input id="journal-search" class="journal-search" type="search" placeholder="Search reflections, habits, dates…" autocomplete="off" value="${esc(filters.query)}">
    </label>
    <label class="journal-select-wrap">
      <span class="sr-only">Filter by source</span>
      <select id="journal-habit" class="journal-select" aria-label="Filter by source">
        ${sources.map((o) => `<option value="${esc(o.value)}"${o.value === filters.source ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}
      </select>
      ${icon('chevronDown')}
    </label>
    <label class="journal-select-wrap">
      <span class="sr-only">Filter by mood</span>
      <select id="journal-mood" class="journal-select" aria-label="Filter by mood">
        ${moodOptions().map((o) => `<option value="${esc(o.value)}"${o.value === filters.mood ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}
      </select>
      ${icon('chevronDown')}
    </label>
  </div>
  <div class="journal-summary"><span id="journal-count" class="journal-count">${esc(countText)}</span><span class="journal-summary-note">${icon('shield')} Stored only on this device</span></div>`;

  return `<div class="view journal-view">
    ${head}
    ${filtersBar}
    <div id="journal-list" class="journal-list">${html}</div>
  </div>`;
}
