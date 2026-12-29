// Today view: the daily check-in home.
import {
  todayISO, formatDateLong, formatWeekRange, getWeekDates, greetingFor, startOfMonth,
  formatTimeLabel, timeToMinutes, WEEKDAY_SHORT,
} from '../dates.js';
import { TIME_GROUPS } from '../templates.js';
import { isWeeklyFlexible, scheduleLabel } from '../schedule.js';
import {
  getTodaySummary, getBestFlameHabit, getStreaks, getFlameInfo, getRangeAggregate, countWeekSuccesses,
} from '../stats.js';
import {
  icon, flameSvg, flameLabel, tileHtml, ringHtml, percentLabel, mascotSvg,
} from '../ui.js';
import { weekStripHtml } from '../widgets.js';
import { esc, formatNum, clamp01 } from '../util.js';

function targetText(habit) {
  if (habit.type === 'count') return `${formatNum(habit.target)} ${habit.unit || 'times'}`.trim();
  if (habit.type === 'duration') return `${formatNum(habit.target)} min`;
  return '';
}

function stepFor(habit) {
  if (habit.type === 'duration') return Math.min(5, Math.max(1, Number(habit.target) || 5));
  return 1;
}

function stepLabel(habit) {
  const step = stepFor(habit);
  if (habit.type === 'duration') return `${formatNum(step)} min`;
  return `${formatNum(step)} ${habit.unit || ''}`.trim();
}

function percentOf(value, target) {
  if (!target) return 0;
  return clamp01(Number(value) / Number(target));
}

export function todayRowHtml(item, { today, weekStart, now }) {
  const h = item.habit;
  const entry = item.entry;
  const status = item.status;
  const success = item.success;
  const entries = item.entries;
  const streaks = getStreaks(h, entries, today, weekStart);
  const flame = getFlameInfo(streaks.current, streaks.unit);
  const isFlex = isWeeklyFlexible(h);
  const value = Number(entry?.value) || 0;
  const target = Number(h.target) || 1;
  const nowMins = now.getHours() * 60 + now.getMinutes();

  let sub = '';
  if (success) {
    const label = status === 'minimum' ? 'Minimum day' : 'Done';
    sub += `<span class="sub-done">${icon('check')} ${label}</span>`;
    if (h.type !== 'check') {
      sub += `<span class="sep"></span><span>${value >= target ? esc(targetText(h)) : `${formatNum(value)} of ${esc(targetText(h))}`}</span>`;
    } else if (isFlex) {
      const weekDone = countWeekSuccesses(h, entries, getWeekDates(today, weekStart)[0]);
      sub += `<span class="sep"></span><span>${weekDone} of ${h.schedule.timesPerWeek} this week</span>`;
    }
    if (entry?.late) sub += `<span class="tag tag-late">Logged late</span>`;
  } else if (isFlex) {
    const weekDone = countWeekSuccesses(h, entries, getWeekDates(today, weekStart)[0]);
    sub += `<span>${weekDone} of ${h.schedule.timesPerWeek} this week</span>`;
    if (h.type !== 'check') sub += `<span class="sep"></span><span>${formatNum(value)} of ${esc(targetText(h))}</span>`;
  } else if (h.type !== 'check') {
    sub += value > 0
      ? `<span class="sub-partial">${formatNum(value)} of ${esc(targetText(h))}</span>`
      : `<span>${esc(targetText(h))}</span>`;
    if (value > 0) {
      const pct = Math.round(percentOf(value, target) * 100);
      sub += `<span class="sep"></span><span>${pct}%</span>`;
    }
  } else {
    sub += `<span>${esc(scheduleLabel(h.schedule, weekStart))}</span>`;
  }

  if (h.reminder?.enabled) {
    const due = nowMins >= (timeToMinutes(h.reminder.time) ?? 0);
    sub += `<span class="tag tag-reminder${!success && due ? ' is-due' : ''}">${icon('clock')}${esc(formatTimeLabel(h.reminder.time))}</span>`;
  }

  let trail = '';
  if (streaks.current > 0) {
    trail += `<span class="streak-mini" title="${esc(`${streaks.current} ${streaks.unit} streak`)}">${flameSvg(flame, { size: 'xs' })}<b>${streaks.current}</b></span>`;
  }

  if (!success) {
    trail += `<button class="icon-action skip-btn" type="button" data-action="skip-habit" data-habit="${esc(h.id)}" data-date="${today}" aria-label="Skip ${esc(h.name)} today" title="Skip today, rest days never break the flame">${icon('leaf')}</button>`;
  }

  if (success) {
    trail += `<button class="check-btn is-done" type="button" data-action="toggle-check" data-habit="${esc(h.id)}" data-date="${today}" aria-label="Mark ${esc(h.name)} as not done" aria-pressed="true">${icon('check')}</button>`;
  } else if (h.type !== 'check') {
    const ratio = percentOf(value, target);
    const ringText = target <= 20 ? `${formatNum(value)}/${formatNum(target)}` : `${Math.round(ratio * 100)}%`;
    trail += `<button class="count-btn" type="button" data-action="increment-habit" data-habit="${esc(h.id)}" data-date="${today}" aria-label="Add ${esc(stepLabel(h))} to ${esc(h.name)}">
      ${ringHtml(ratio, { size: 44, thickness: 4.5, color: 'var(--ember)', inner: `<span class="count-num">${ringText}</span>` })}
      <span class="count-plus">${icon('plus')}</span>
    </button>`;
  } else {
    trail += `<button class="check-btn" type="button" data-action="toggle-check" data-habit="${esc(h.id)}" data-date="${today}" aria-label="Mark ${esc(h.name)} done" aria-pressed="false">${icon('plus')}</button>`;
  }

  return `<div class="habit-row today-row" data-habit-id="${esc(h.id)}">
    <button class="habit-main" type="button" data-action="open-day" data-habit="${esc(h.id)}" data-date="${today}">
      ${tileHtml(h, 'md')}
      <span class="habit-info">
        <span class="habit-name">${esc(h.name)}</span>
        <span class="habit-sub">${sub}</span>
      </span>
    </button>
    <div class="habit-trail">${trail}</div>
  </div>`;
}

function restRowHtml(item, { today }) {
  const h = item.habit;
  const reasons = {
    not_scheduled: 'Rest day, not scheduled today',
    weekly_met: 'Weekly goal met, lovely work',
    skipped: 'Skipped today · no streak penalty',
  };
  const undo = item.reason === 'skipped'
    ? `<button class="btn btn-ghost btn-xs" type="button" data-action="skip-habit" data-habit="${esc(h.id)}" data-date="${today}">Undo</button>`
    : '';
  return `<div class="habit-row rest-row">
    <div class="habit-main is-static">
      ${tileHtml(h, 'sm')}
      <span class="habit-info">
        <span class="habit-name">${esc(h.name)}</span>
        <span class="habit-sub">${esc(reasons[item.reason] || item.label)}</span>
      </span>
    </div>
    <div class="habit-trail">
      <span class="pill pill-soft">${esc(item.label)}</span>
      ${undo}
    </div>
  </div>`;
}

function progressCardHtml(summary, { activeCount, today, weekStart, habits, entries }) {
  const total = summary.total;
  const completed = summary.completed;
  const p = summary.pct;
  const ringColor = total === 0 ? 'var(--line-strong)' : (p >= 1 ? 'var(--leaf)' : 'var(--ember)');
  const inner = total === 0
    ? `<span class="ring-rest">${icon('leaf')}</span>`
    : `<span class="ring-num">${completed}<small>/${total}</small></span>`;

  let headline;
  let caption;
  if (total === 0) {
    headline = 'A rest day, fully allowed.';
    caption = summary.skipped > 0
      ? 'Rest day logged, see you tomorrow.'
      : (summary.rest.length > 0 ? 'Nothing scheduled today. Enjoy the pause.' : 'All habits are paused. Resume one whenever you are ready.');
  } else if (completed === total) {
    headline = 'All scheduled habits done.';
    caption = 'Beautifully done. Let the glow settle.';
  } else {
    headline = `${completed} of ${total} done`;
    caption = summary.skipped > 0 ? 'One rest day, zero pressure. Still time for the rest.' : 'Still time, one small step is enough.';
  }

  const mobileWeek = weekStripHtml(getWeekDates(today, weekStart), {
    habits, entries, today, weekStart, className: 'week-strip--compact',
  });

  return `<section class="card progress-card" aria-label="Today's progress">
    <div class="progress-main">
      ${ringHtml(p ?? 0, { size: 68, thickness: 7, color: ringColor, inner, label: total === 0 ? 'No habits due today' : `${completed} of ${total} done` })}
      <div class="progress-copy">
        <div class="mini-label">Today's rhythm</div>
        <div class="progress-headline">${esc(headline)}</div>
        <div class="progress-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p == null ? 0 : Math.round(p * 100)}"><span style="width:${p == null ? 0 : Math.round(p * 100)}%"></span></div>
        <p class="progress-note">${esc(caption)}</p>
      </div>
    </div>
    <div class="progress-week-mobile">${mobileWeek}</div>
  </section>`;
}

function streakHeroHtml({ best, today, weekStart }) {
  if (!best) return '';
  const { habit, streaks, flame } = best;
  const isOff = flame.tier === 'off';
  const tierName = flameLabel(flame);
  const nextAt = flame.nextAt;
  const nextText = nextAt == null
    ? 'Max glow reached, legendary.'
    : `Next: ${flame.nextName} at ${nextAt} ${streaks.unit}${nextAt === 1 ? '' : 's'}`;
  const progress = isOff ? 0 : Math.round(flame.progress * 100);
  const desc = isOff
    ? (streaks.best > 0
      ? 'A missed scheduled day put the flame out. Rest days are safe, check in today to relight it.'
      : 'Check in today to light your first spark. The flame changes color as your streak grows.')
    : flame.description;
  const unitLabel = `${streaks.unit}${streaks.current === 1 ? '' : 's'}`;

  return `<section class="card streak-card" data-tier="${esc(flame.tier)}" aria-label="Streak flame">
    <div class="streak-top">
      <span class="streak-tier">${icon('flame')} ${esc(tierName)}</span>
      <a class="streak-habit" href="#/habit/${esc(habit.id)}">${tileHtml(habit, 'xs')}<span>${esc(habit.name)}</span></a>
    </div>
    <div class="streak-body">
      <div class="streak-flame">${flameSvg(flame, { size: 'xl' })}</div>
      <div class="streak-copy">
        <div class="streak-number-line">
          <span class="streak-number">${streaks.current}</span>
          <span class="streak-unit">${unitLabel}<small>Best streak · ${streaks.best}</small></span>
        </div>
        <p class="streak-desc">${esc(desc)}</p>
      </div>
    </div>
    <div class="streak-next">
      <div class="streak-next-row"><span>${esc(nextText)}</span><b>${isOff ? '0%' : `${progress}%`}</b></div>
      <div class="streak-bar"><span style="width:${isOff ? 0 : progress}%"></span></div>
    </div>
    <a class="streak-link" href="#/habit/${esc(habit.id)}">Open habit ${icon('arrowRight')}</a>
  </section>`;
}

function weekCardHtml({ habits, entries, today, weekStart }) {
  const active = habits.filter((h) => !h.archivedAt);
  const monthAgg = getRangeAggregate(active, entries, startOfMonth(today), today, today, weekStart);
  let bestStreak = 0;
  for (const h of active) {
    const s = getStreaks(h, entries.get(h.id) || new Map(), today, weekStart);
    if (s.best > bestStreak) bestStreak = s.best;
  }
  const ratePct = monthAgg.rate == null ? 0 : Math.round(clamp01(monthAgg.rate) * 100);
  const caption = monthAgg.due > 0
    ? `${monthAgg.success} of ${monthAgg.due} scheduled check-ins${bestStreak ? ` · best streak ${bestStreak}` : ''}`
    : 'No scheduled days yet this month.';
  return `<section class="card week-card" aria-label="This week and month">
    <div class="card-head"><h2>This week</h2><span class="range">${esc(formatWeekRange(today, weekStart))}</span></div>
    ${weekStripHtml(getWeekDates(today, weekStart), { habits, entries, today, weekStart })}
    <div class="week-divider"></div>
    <div class="week-foot">
      <div class="week-pct-wrap">
        <div class="mini-label">This month</div>
        <div class="week-pct">${percentLabel(monthAgg.rate)}${monthAgg.rate != null && monthAgg.rate >= 0.8 ? '<small>On track</small>' : ''}</div>
      </div>
      <div class="week-foot-right">
        <div class="week-bar"><span style="width:${ratePct}%"></span></div>
        <p>${esc(caption)}</p>
      </div>
    </div>
  </section>`;
}

function noteCardHtml(store, today) {
  const note = store.getJournal(today);
  const text = note?.text?.trim() || '';
  const hasNote = !!(text || note?.mood || note?.energy);
  const meta = [];
  if (note?.mood) meta.push(`<span class="pill pill-soft">Mood ${note.mood}/5</span>`);
  if (note?.energy) meta.push(`<span class="pill pill-soft">Energy ${note.energy}/5</span>`);
  return `<section class="card note-card" aria-label="Daily reflection">
    <div class="card-head">
      <h2>A line for today</h2>
      <span class="journal-pill">Journal</span>
    </div>
    ${hasNote
      ? `${text ? `<p class="note-text">${esc(text)}</p>` : '<p class="note-text note-text--muted">No words today, just a check-in.</p>'}
         ${meta.length ? `<div class="note-meta">${meta.join('')}</div>` : ''}`
      : '<p class="note-text note-text--placeholder">How did today feel? One line is enough, no one else will read it.</p>'}
    <div class="note-foot">
      <span class="note-saved">${hasNote ? `${icon('cloud')} Saved on this device` : 'Private · local only'}</span>
      <button class="btn btn-soft btn-sm" type="button" data-action="open-daily-note" data-date="${today}">${icon('pen')} ${hasNote ? 'Edit note' : 'Add note'}</button>
    </div>
  </section>`;
}

function shortcutStripHtml() {
  return `<div class="shortcut-strip" aria-label="Keyboard shortcuts">
    <span class="shortcut-label">Shortcuts</span>
    <span class="kbd-group"><kbd>N</kbd><span>New habit</span></span>
    <span class="kbd-group"><kbd>D</kbd><span>Daily note</span></span>
    <span class="kbd-group"><kbd>Ctrl</kbd><kbd>K</kbd><span>Commands</span></span>
    <span class="kbd-group"><kbd>1</kbd>–<kbd>4</kbd><span>Views</span></span>
  </div>`;
}

export function renderToday({ store, ui }) {
  const today = todayISO();
  const now = ui?.now instanceof Date ? ui.now : new Date();
  const settings = store.state.settings;
  const weekStart = settings.weekStart ?? 1;
  const habits = store.state.habits;
  const entries = store.state.entries;
  const active = store.activeHabits();
  const summary = getTodaySummary(habits, entries, today, weekStart);
  const name = settings.name?.trim();
  const greeting = `${greetingFor(now)}${name ? `, ${name}` : ''}`;

  const head = `<header class="view-head today-head">
    <div class="view-head-copy">
      <div class="overline">${esc(formatDateLong(today))}</div>
      <h1 class="view-title">${esc(greeting)}</h1>
    </div>
    <div class="head-tools">
      <button class="icon-btn hide-mobile" type="button" data-action="open-command" aria-label="Search and commands" title="Search and commands (Ctrl+K)">${icon('search')}</button>
      <button class="btn btn-primary" type="button" data-action="new-habit" aria-label="New habit">${icon('plus')}<span class="btn-label">New habit</span></button>
    </div>
  </header>`;

  if (active.length === 0) {
    return `<div class="view today-view">${head}
      <div class="card today-empty">
        <div class="empty-art">${mascotSvg()}</div>
        <h2>Start with one small thing</h2>
        <p>No habits yet. Pick something tiny enough for your busiest day, your flame will do the rest.</p>
        <div class="empty-actions">
          <button class="btn btn-primary btn-lg" type="button" data-action="new-habit">${icon('plus')} Add your first habit</button>
        </div>
        <div class="empty-tips">
          <span>${icon('shield')} Local-first</span>
          <span>${icon('cloud')} Works offline</span>
          <span>${icon('flame')} Rest days keep your streak</span>
        </div>
      </div>
    </div>`;
  }

  const groups = TIME_GROUPS
    .map((g) => ({ ...g, items: summary.due.filter((item) => item.habit.timeOfDay === g.id) }))
    .filter((g) => g.items.length);

  let dueHtml = '';
  if (summary.due.length > 0) {
    const groupHtml = groups.map((g) => {
      const doneCount = g.items.filter((i) => i.success).length;
      return `<div class="habit-group-head">
          <span class="group-label">${icon(g.icon)} ${esc(g.label)}</span>
          <span class="group-count">${doneCount}/${g.items.length}</span>
        </div>
        ${g.items.map((item) => todayRowHtml(item, { today, weekStart, now })).join('')}`;
    }).join('');
    dueHtml = `<section class="card habit-list today-list" aria-label="Today's habits">${groupHtml}</section>`;
  } else if (summary.rest.length === 0) {
    dueHtml = `<div class="card soft-empty">
      <div class="soft-empty-icon">${icon('pause')}</div>
      <div class="soft-empty-copy"><h2>All habits are paused</h2><p>Resume one from Settings whenever you are ready. Rest days never break a streak.</p></div>
      <a class="btn btn-ghost btn-sm" href="#/settings">Open settings</a>
    </div>`;
  }

  const restHtml = summary.rest.length > 0
    ? `<section class="card rest-card" aria-label="Resting today">
        <div class="rest-head"><h2>Resting today</h2><span class="pill pill-soft">${summary.rest.length} ${summary.rest.length === 1 ? 'habit' : 'habits'}</span></div>
        ${summary.rest.map((item) => restRowHtml(item, { today })).join('')}
      </section>`
    : '';

  const best = getBestFlameHabit(habits, entries, today, weekStart);

  return `<div class="view today-view">
    ${head}
    <div class="today-layout">
      <div class="today-left">
        ${progressCardHtml(summary, { activeCount: active.length, today, weekStart, habits, entries })}
        ${dueHtml}
        ${restHtml}
        ${shortcutStripHtml()}
      </div>
      <aside class="today-right" aria-label="Streaks and reflection">
        ${streakHeroHtml({ best, today, weekStart })}
        ${weekCardHtml({ habits, entries, today, weekStart })}
        ${noteCardHtml(store, today)}
      </aside>
    </div>
  </div>`;
}
