// Habit detail: flame status, consistency, year heatmap and notes timeline.
import {
  todayISO, formatDateMedium, formatDateLong, startOfMonth, toISO, formatDateShort,
} from '../core/dates.js';
import {
  isPausedOn, isWeeklyFlexible, scheduleLabel, targetSummary, minimumSummary,
} from '../core/schedule.js';
import { timeGroup } from '../core/templates.js';
import {
  getHabitSummary, getHabitHeatmap,
} from '../core/stats.js';
import { icon, flameSvg, flameLabel, tileHtml, percentLabel, statusMeta } from '../ui/ui.js';
import { heatmapHtml, heatmapLegendHtml } from '../ui/widgets.js';
import { esc, clamp01, formatNum } from '../core/util.js';

function statCardHtml({ label, value, caption, barRatio = null, tone = 'ember' }) {
  const bar = barRatio == null ? '' : `<div class="stat-bar"><span style="width:${Math.round(clamp01(barRatio) * 100)}%;background:var(--${tone})"></span></div>`;
  return `<div class="card stat-card">
    <div class="mini-label">${esc(label)}</div>
    <div class="stat-value">${esc(value)}</div>
    ${bar}
    <div class="stat-caption">${esc(caption)}</div>
  </div>`;
}

function flamePanelHtml(habit, summary, asOf, weekStart) {
  const { streaks, flame } = summary;
  const isOff = flame.tier === 'off';
  const unitShort = streaks.unit === 'week' ? 'wk' : 'd';
  const ladder = flame.ladder.map((level) => {
    const threshold = level.threshold;
    const reached = flame.stepIndex >= level.step;
    const active = flame.stepIndex === level.step;
    const levelName = level.name.replace(' flame', '');
    return `<span class="tier-step${reached ? ' is-reached' : ''}${active ? ' is-active' : ''}" title="${esc(`${level.name} at ${threshold} ${streaks.unit}${threshold === 1 ? '' : 's'}`)}">
      <i class="tier-dot tier-dot--${level.id}"></i>
      <span class="tier-name">${esc(levelName)}</span>
      <small>${threshold}${unitShort}</small>
    </span>`;
  }).join('');

  const nextText = flame.nextAt == null
    ? 'Mega flame reached, your flame is at its biggest.'
    : `Next: ${flame.nextName} at ${flame.nextAt} ${streaks.unit}${flame.nextAt === 1 ? '' : 's'}`;
  const progress = isOff ? 0 : Math.round(flame.progress * 100);
  const unitLabel = `${streaks.unit}${streaks.current === 1 ? '' : 's'}`;
  const desc = isOff
    ? 'Flame is out. A missed scheduled day puts it out, rest days and skips never do. Check in again to relight it.'
    : flame.description;

  return `<section class="flame-panel" data-tier="${esc(flame.tier)}" aria-label="Flame and streak">
    <div class="flame-panel-head">
      <span class="streak-tier">${icon('flame')} ${esc(flameLabel(flame))}</span>
      <span class="flame-panel-habit">${tileHtml(habit, 'xs')} ${esc(habit.name)}</span>
    </div>
    <div class="flame-panel-body">
      <div class="flame-panel-art">${flameSvg(flame, { size: 'xl' })}</div>
      <div class="flame-panel-copy">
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
    <div class="flame-ladder" aria-label="Flame sizes by streak length">${ladder}</div>
    <p class="flame-note">${icon('info')} The flame grows from spark to small, medium, big and mega as your streak rises. At 0 it goes out; a single check-in relights it.</p>
  </section>`;
}

function notesTimelineHtml(habit, entries, asOf, today) {
  const notes = [...entries.values()]
    .filter((e) => e.note && e.note.trim())
    .sort((a, b) => b.date.localeCompare(a.date));
  const archived = !!habit.archivedAt;
  const paused = isPausedOn(habit, today);
  const canAddToday = !archived && !paused;

  const items = notes.map((entry) => {
    const meta = statusMeta(entry.status || 'open');
    const badges = [];
    if (entry.status) badges.push(`<span class="pill pill-status pill-${esc(entry.status)}">${icon(meta.icon)} ${esc(entry.status === 'done' ? 'Done' : meta.label)}</span>`);
    else badges.push(`<span class="pill pill-soft">Note only</span>`);
    if (entry.late) badges.push('<span class="tag tag-late">Logged late</span>');
    return `<article class="note-entry">
      <div class="note-entry-head">
        <button type="button" class="note-date-btn" data-action="open-day" data-habit="${esc(habit.id)}" data-date="${entry.date}">${esc(formatDateLong(entry.date))}</button>
        <div class="note-entry-badges">${badges.join('')}</div>
      </div>
      <p class="note-entry-text">${esc(entry.note)}</p>
    </article>`;
  }).join('');

  return `<section class="card detail-notes" aria-label="Notes timeline">
    <div class="section-head">
      <div><h2 class="section-title">Notes</h2><p class="section-sub">${notes.length ? `${notes.length} note${notes.length === 1 ? '' : 's'} saved with this habit` : 'Little moments, remembered.'}</p></div>
      ${canAddToday ? `<button class="btn btn-soft btn-sm" type="button" data-action="open-day" data-habit="${esc(habit.id)}" data-date="${today}">${icon('pen')} Add a note</button>` : ''}
    </div>
    ${notes.length ? `<div class="note-timeline">${items}</div>` : `<div class="soft-empty-inline"><div class="soft-empty-icon">${icon('pen')}</div><p>No notes yet. Tap any day in the tracker or Today and add a line, future you will love reading it.</p></div>`}
  </section>`;
}

export function renderHabit(ctx, habitId) {
  const { store } = ctx;
  const today = todayISO();
  const habit = store.getHabit(habitId);
  const weekStart = store.state.settings.weekStart ?? 1;

  const back = `<button type="button" class="back-link" data-action="go-back">${icon('arrowLeft')} Back</button>`;
  if (!habit) {
    return `<div class="view habit-view">${back}<div class="card empty-block"><div class="empty-icon">${icon('search')}</div><h2>That habit could not be found</h2><p>It may have been deleted or archived on another device. Head back to Today to see what is here.</p><div class="empty-action"><a class="btn btn-primary" href="#/today">Go to Today</a></div></div></div>`;
  }

  const entries = store.entriesFor(habit.id);
  let asOf = today;
  if (habit.archivedAt) {
    const archivedDate = toISO(new Date(habit.archivedAt));
    if (archivedDate && archivedDate < asOf) asOf = archivedDate;
  }
  const archived = !!habit.archivedAt;
  const paused = isPausedOn(habit, today);
  const summary = getHabitSummary(habit, entries, asOf, weekStart);
  const { streaks, flame, week, month, allTime } = summary;
  const isFlex = isWeeklyFlexible(habit);
  const group = timeGroup(habit.timeOfDay);

  const weekCard = isFlex
    ? statCardHtml({
      label: 'This week',
      value: `${summary.weekCount}/${summary.weekTarget}`,
      caption: `${summary.weekTarget === 1 ? 'time' : 'times'} per week goal`,
      barRatio: summary.weekCount / summary.weekTarget,
      tone: 'leaf',
    })
    : statCardHtml({
      label: 'This week',
      value: percentLabel(week.rate),
      caption: week.due > 0 ? `${week.success} of ${week.due} scheduled days` : 'No scheduled days yet',
      barRatio: week.rate,
      tone: 'leaf',
    });

  const monthCard = statCardHtml({
    label: 'This month',
    value: percentLabel(month.rate),
    caption: month.due > 0 ? `${month.success} of ${month.due} check-ins` : 'Nothing due yet this month',
    barRatio: month.rate,
    tone: 'ember',
  });

  const allTimeCard = statCardHtml({
    label: 'All-time check-ins',
    value: formatNum(allTime.success),
    caption: `${percentLabel(allTime.rate)} consistency since ${formatDateShort(habit.startDate)}`,
    barRatio: allTime.rate,
    tone: 'leaf',
  });

  const notes = [...entries.values()].filter((e) => e.note && e.note.trim());
  const notesCard = statCardHtml({
    label: 'Notes',
    value: formatNum(notes.length),
    caption: notes.length ? 'Reflections saved with this habit' : 'Add a line to any day',
    barRatio: null,
  });

  const heat = getHabitHeatmap(habit, entries, asOf, weekStart, 53);
  const yearSuccess = heat.columns.flat().filter((c) => c.kind === 'done' || c.kind === 'minimum').length;

  const pauseLabel = paused ? 'Resume habit' : 'Pause habit';
  const pauseIcon = paused ? 'play' : 'pause';
  const icsDisabled = isFlex;
  const icsTitle = icsDisabled ? 'Calendar (.ics) export works for fixed-day schedules' : 'Download a recurring calendar reminder (.ics)';

  const headerCard = `<section class="card habit-hero">
    <div class="habit-hero-main">
      ${tileHtml(habit, 'xl')}
      <div class="habit-hero-copy">
        <div class="habit-hero-tags">
          <span class="pill pill-soft">${icon(group.icon)} ${esc(group.label)}</span>
          <span class="pill pill-soft">${esc(scheduleLabel(habit.schedule, weekStart))}</span>
          ${isFlex ? `<span class="pill pill-soft">${summary.weekTarget}× per week</span>` : ''}
          ${paused ? `<span class="pill pill-warn">${icon('pause')} Paused</span>` : ''}
          ${archived ? `<span class="pill pill-soft">${icon('archive')} Archived</span>` : ''}
        </div>
        <h1 class="habit-hero-title">${esc(habit.name)}</h1>
        <p class="habit-hero-sub">${esc(targetSummary(habit))}${habit.type !== 'check' && minimumSummary(habit) ? ` · minimum ${esc(minimumSummary(habit))} still counts` : ''} · started ${esc(formatDateMedium(habit.startDate))}</p>
      </div>
    </div>
    <div class="habit-hero-actions">
      <button class="btn btn-ghost btn-sm" type="button" data-action="edit-habit" data-habit="${esc(habit.id)}">${icon('edit')} Edit</button>
      ${!archived ? `<button class="btn btn-ghost btn-sm" type="button" data-action="pause-habit" data-habit="${esc(habit.id)}">${icon(pauseIcon)} ${pauseLabel}</button>` : ''}
      <button class="btn btn-ghost btn-sm" type="button" data-action="download-ics" data-habit="${esc(habit.id)}" ${icsDisabled ? 'disabled' : ''} title="${esc(icsTitle)}">${icon('calendar')} .ics</button>
      <button class="btn btn-ghost btn-sm" type="button" data-action="archive-habit" data-habit="${esc(habit.id)}" data-archived="${archived ? 'true' : 'false'}">${icon(archived ? 'restore' : 'archive')} ${archived ? 'Restore' : 'Archive'}</button>
      <button class="btn btn-danger-ghost btn-sm" type="button" data-action="delete-habit" data-habit="${esc(habit.id)}">${icon('trash')} Delete</button>
    </div>
  </section>`;

  const notice = archived
    ? `<div class="notice notice-info">${icon('archive')} <div><b>This habit is archived.</b> Its history and notes are safe. Restore it whenever you want to start checking in again.</div></div>`
    : (paused
      ? `<div class="notice notice-warm">${icon('pause')} <div><b>This habit is paused.</b> Paused days do not break streaks. Resume whenever you like.</div></div>`
      : '');

  return `<div class="view habit-view">
    <div class="habit-top">${back}<span class="crumb-sep">/</span><span class="crumb-current">Habit</span></div>
    ${headerCard}
    ${notice}
    <div class="detail-grid">
      ${flamePanelHtml(habit, summary, asOf, weekStart)}
      <div class="detail-stats">
        ${weekCard}
        ${monthCard}
        ${allTimeCard}
        ${notesCard}
      </div>
    </div>
    <section class="card detail-heatmap" aria-label="Year heatmap">
      <div class="section-head">
        <div>
          <h2 class="section-title">The last year</h2>
          <p class="section-sub">${yearSuccess} day${yearSuccess === 1 ? '' : 's'} logged done or minimum in the last 12 months.</p>
        </div>
        ${heatmapLegendHtml('var(--main-color)', { showRest: true, showFuture: false })}
      </div>
      ${heatmapHtml({ columns: heat.columns, color: 'var(--main-color)', kind: 'habit', weekStart, ariaLabel: `${habit.name} year heatmap` })}
    </section>
    ${notesTimelineHtml(habit, entries, asOf, today)}
  </div>`;
}
