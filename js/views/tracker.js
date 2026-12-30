// Tracker view: week pager (mobile-friendly) + calendar-aligned month matrix.
import {
  todayISO, addDays, getWeekDates, startOfWeek, formatWeekRange, formatMonthYear,
  formatDateMedium, formatDateShort, weekdayShort, weekdayNarrow, monthMatrix, WEEKDAY_SHORT,
} from '../core/dates.js';
import {
  getStatusOn, getStreaks, getFlameInfo, countWeekSuccesses,
} from '../core/stats.js';
import { isWeeklyFlexible, isPausedOn, scheduleLabel } from '../core/schedule.js';
import { icon, flameSvg, flameLabel, tileHtml, statusMeta } from '../ui/ui.js';
import { esc, formatNum } from '../core/util.js';

function flameChip(habit, entries, today, weekStart) {
  const streaks = getStreaks(habit, entries, today, weekStart);
  const flame = getFlameInfo(streaks.current, streaks.unit);
  const lit = flame.tier !== 'off';
  const text = lit ? `${streaks.current} ${streaks.unit}${streaks.current === 1 ? '' : 's'}` : 'Flame out';
  return `<span class="tr-flame ${lit ? 'is-lit' : 'is-off'}" title="${esc(flameLabel(flame))}">${flameSvg(flame, { size: 'xs' })}<span>${esc(text)}</span></span>`;
}

function habitCellHtml(habit, entries, today, weekStart, extra = '') {
  const paused = isPausedOn(habit, today);
  const pausedBadge = paused ? `<span class="pill pill-soft pill-xs">Paused</span>` : '';
  return `<a class="tr-habit" href="#/habit/${esc(habit.id)}">
    ${tileHtml(habit, 'sm')}
    <span class="tr-habit-copy">
      <span class="tr-habit-name">${esc(habit.name)} ${pausedBadge}</span>
      <span class="tr-habit-sub">${extra || `${esc(scheduleLabel(habit.schedule, weekStart))} · ${flameChip(habit, entries, today, weekStart)}`}</span>
    </span>
  </a>`;
}

function cellTitle(habit, date, status, entry, today) {
  const dateLabel = formatDateMedium(date);
  const meta = statusMeta(status);
  let text = `${dateLabel} · ${habit.name} · ${meta.label}`;
  if (entry?.value != null && entry.value > 0 && habit.type !== 'check' && entry.status !== 'skipped') {
    const unit = habit.type === 'duration' ? 'min' : (habit.unit || '');
    text += ` (${formatNum(entry.value)} ${unit})`.trimEnd();
  }
  if (entry?.note && entry.note.trim()) {
    const snippet = entry.note.trim().replace(/\s+/g, ' ').slice(0, 70);
    text += `, "${snippet}${entry.note.trim().length > 70 ? '...' : ''}"`;
  }
  if (date === today) text += ' · Today';
  return text;
}

function cellContent(status, entry) {
  let content = '';
  if (status === 'done') content = icon('check');
  else if (status === 'minimum') content = icon('minus');
  else if (status === 'skipped') content = icon('leaf');
  else if (status === 'missed') content = icon('x');
  else if (status === 'pending') content = icon('plus');
  else if (status === 'open') content = icon('plus');
  const noteDot = entry?.note?.trim() ? '<i class="cell-note-dot" aria-hidden="true"></i>' : '';
  const lateDot = entry?.late && (status === 'done' || status === 'minimum' || status === 'skipped') ? ' cell-late' : '';
  return `${content}${noteDot}${lateDot ? '<i class="cell-late-dot" aria-hidden="true"></i>' : ''}`;
}

// Returns button or span for a day cell.
function dayCell({
  habit, date, status, entry, clickable, className = '', label = '', compact = false,
}) {
  const cls = `tracker-cell is-${status} ${className}`.trim();
  const content = cellContent(status, entry);
  if (!clickable) {
    return `<span class="${cls}" aria-label="${esc(label)}" role="img">${content}</span>`;
  }
  return `<button type="button" class="${cls}" data-action="open-day" data-habit="${esc(habit.id)}" data-date="${date}" title="${esc(label)}" aria-label="${esc(label)}">${content}</button>`;
}

function weekTable(active, store, { anchor, today, weekStart, mode }) {
  const weekDates = getWeekDates(anchor, weekStart);
  const currentWeekStart = startOfWeek(today, weekStart);
  const shownWeekStart = startOfWeek(anchor, weekStart);
  const isCurrentWeek = shownWeekStart === currentWeekStart;
  const dayHeaders = weekDates.map((date) => {
    const isToday = date === today;
    const future = date > today;
    return `<div class="tw-day${isToday ? ' is-today' : ''}${future ? ' is-future' : ''}" aria-label="${esc(formatDateMedium(date))}">
      <span class="tw-day-name">${esc(weekdayShort(new Date(`${date}T12:00:00`).getDay()))}</span>
      <span class="tw-day-num">${Number(date.slice(8, 10))}</span>
    </div>`;
  }).join('');

  const rows = active.map((habit) => {
    const entries = store.entriesFor(habit.id);
    let extra = '';
    if (isWeeklyFlexible(habit)) {
      const done = countWeekSuccesses(habit, entries, shownWeekStart);
      extra = `${done}/${habit.schedule.timesPerWeek} ${isCurrentWeek ? 'this week' : 'that week'}`;
    }
    const cells = weekDates.map((date) => {
      const status = getStatusOn(habit, date, entries, today);
      const entry = entries.get(date) || null;
      const clickable = date <= today && (status !== 'notdue' || !!entry) && (date >= habit.startDate);
      const label = cellTitle(habit, date, status, entry, today);
      return dayCell({
        habit, date, status, entry, clickable, label,
        className: `tw-cell${date === today ? ' is-today' : ''}${date > today ? ' is-future' : ''}`,
      });
    }).join('');
    return `<div class="tw-row">
      ${habitCellHtml(habit, entries, today, weekStart, extra)}
      <div class="tw-cells">${cells}</div>
    </div>`;
  }).join('');

  return `<div class="card tracker-week" role="region" aria-label="Week tracker">
    <div class="tracker-scroll-hint">${icon('info')} Swipe sideways to see the whole week.</div>
    <div class="tw-head">
      <div class="tw-corner">Habit</div>
      <div class="tw-days">${dayHeaders}</div>
    </div>
    <div class="tw-body">${rows}</div>
  </div>`;
}

function monthColumns(year, month, weekStart) {
  const weeks = monthMatrix(year, month, weekStart);
  const cols = [];
  weeks.forEach((week, weekIndex) => {
    week.forEach((date, idx) => {
      cols.push({ date, weekStart: weekIndex > 0 && idx === 0, blank: !date });
    });
  });
  return cols;
}

function monthTable(active, store, { year, month, today, weekStart }) {
  const cols = monthColumns(year, month, weekStart);
  const todayMonth = Number(today.slice(5, 7)) - 1;
  const todayYear = Number(today.slice(0, 4));

  const head = cols.map((col) => {
    if (col.blank) return `<th class="tm-th tm-blank${col.weekStart ? ' week-start' : ''}" scope="col" aria-hidden="true"></th>`;
    const date = col.date;
    const wd = new Date(`${date}T12:00:00`).getDay();
    const isToday = date === today;
    const future = date > today;
    return `<th class="tm-th${isToday ? ' is-today' : ''}${future ? ' is-future' : ''}${col.weekStart ? ' week-start' : ''}" scope="col" title="${esc(formatDateMedium(date))}">
      <span class="tm-wd">${esc(WEEKDAY_SHORT[wd].slice(0, 2))}</span>
      <span class="tm-num">${Number(date.slice(8, 10))}</span>
    </th>`;
  }).join('');

  const rows = active.map((habit) => {
    const entries = store.entriesFor(habit.id);
    const monthCount = [...entries.values()].filter((e) => String(e.date).startsWith(`${year}-${String(month + 1).padStart(2, '0')}`) && (e.status === 'done' || e.status === 'minimum')).length;
    const extra = `${esc(scheduleLabel(habit.schedule, weekStart))} · ${monthCount} done`;
    const cells = cols.map((col) => {
      if (col.blank) return `<td class="tm-td tm-blank${col.weekStart ? ' week-start' : ''}"></td>`;
      const date = col.date;
      const status = getStatusOn(habit, date, entries, today);
      const entry = entries.get(date) || null;
      const clickable = date <= today && (status !== 'notdue' || !!entry) && date >= habit.startDate;
      const label = cellTitle(habit, date, status, entry, today);
      const cls = `tm-td${col.weekStart ? ' week-start' : ''}${date === today ? ' is-today' : ''}`;
      return `<td class="${cls}">${dayCell({
        habit, date, status, entry, clickable, label, className: 'tm-cell',
      })}</td>`;
    }).join('');
    return `<tr class="tm-row">
      <th class="tm-habit" scope="row">${habitCellHtml(habit, entries, today, weekStart, extra)}</th>
      ${cells}
    </tr>`;
  }).join('');

  return `<div class="card tracker-month-card">
    <div class="tracker-scroll-hint">${icon('info')} Swipe sideways to see the whole month.</div>
    <div class="tm-scroll" data-autoscroll-month="today" tabindex="0" role="region" aria-label="Month tracker table">
      <table class="tracker-month">
        <thead><tr><th class="tm-habit tm-habit-head" scope="col">Habit</th>${head}</tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  </div>`;
}

function legendHtml() {
  return `<div class="tracker-legend" aria-label="Legend">
    <span><i class="lg-dot lg-done">${icon('check')}</i>Done</span>
    <span><i class="lg-dot lg-min">${icon('minus')}</i>Minimum</span>
    <span><i class="lg-dot lg-skip">${icon('leaf')}</i>Rest</span>
    <span><i class="lg-dot lg-missed">${icon('x')}</i>Missed</span>
    <span><i class="lg-dot lg-open">${icon('plus')}</i>Open today</span>
  </div>`;
}

export function renderTracker(ctx) {
  const { store, ui } = ctx;
  const today = todayISO();
  const now = ui?.now instanceof Date ? ui.now : new Date();
  const weekStart = store.state.settings.weekStart ?? 1;
  const active = store.activeHabits();
  const mode = ui.trackerMode === 'month' ? 'month' : 'week';
  const anchor = ui.trackerAnchor || today;

  let year;
  let month;
  if (ui.trackerMonth && Number.isInteger(ui.trackerMonth.year) && Number.isInteger(ui.trackerMonth.month)) {
    year = ui.trackerMonth.year;
    month = ui.trackerMonth.month;
  } else {
    year = now.getFullYear();
    month = now.getMonth();
  }

  const periodTitle = mode === 'month'
    ? formatMonthYear(year, month)
    : formatWeekRange(anchor, weekStart);

  const head = `<header class="view-head">
    <div class="view-head-copy">
      <div class="overline">${mode === 'month' ? 'Month view' : 'Week view'} · aligned by weekday</div>
      <h1 class="view-title">Tracker</h1>
    </div>
    <div class="head-tools">
      <button class="btn btn-primary" type="button" data-action="new-habit" aria-label="New habit">${icon('plus')}<span class="btn-label">New habit</span></button>
    </div>
  </header>`;

  if (active.length === 0) {
    return `<div class="view tracker-view">${head}
      <div class="card empty-block">
        <div class="empty-icon">${icon('calendar')}</div>
        <h2>No habits to track yet</h2>
        <p>Add one small habit and your week will appear here, aligned by weekday.</p>
        <div class="empty-action"><button class="btn btn-primary" type="button" data-action="new-habit">${icon('plus')} Add a habit</button></div>
      </div>
    </div>`;
  }

  const toolbar = `<div class="card tracker-toolbar">
    <div class="tracker-nav">
      <button class="icon-btn" type="button" data-action="tracker-prev" aria-label="Previous ${mode}">${icon('chevronLeft')}</button>
      <div class="tracker-period">
        <div class="tracker-period-title">${esc(periodTitle)}</div>
        <div class="tracker-period-sub">${mode === 'month' ? 'Calendar month' : 'Tap a day to log or add a note'}</div>
      </div>
      <button class="icon-btn" type="button" data-action="tracker-next" aria-label="Next ${mode}">${icon('chevronRight')}</button>
    </div>
    <div class="tracker-controls">
      <button class="btn btn-ghost btn-sm tracker-today-btn" type="button" data-action="tracker-today">Today</button>
      <div class="segmented tracker-mode" role="group" aria-label="Tracker range">
        <button type="button" class="seg-btn${mode === 'week' ? ' is-active' : ''}" data-action="tracker-mode" data-mode="week" aria-pressed="${mode === 'week'}">Week</button>
        <button type="button" class="seg-btn${mode === 'month' ? ' is-active' : ''}" data-action="tracker-mode" data-mode="month" aria-pressed="${mode === 'month'}">Month</button>
      </div>
    </div>
  </div>`;

  const content = mode === 'month'
    ? monthTable(active, store, { year, month, today, weekStart })
    : weekTable(active, store, { anchor, today, weekStart, mode });

  return `<div class="view tracker-view" data-tracker-mode="${mode}">
    ${head}
    ${toolbar}
    ${legendHtml()}
    ${content}
    <p class="tracker-hint">${icon('info')} Future days stay locked. Click or tap an open day to log, backfill, skip as a rest day, or add a note. Rest days never break a flame.</p>
  </div>`;
}
