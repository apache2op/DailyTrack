// Insights: weekly review, trends, weekday pattern, mood, heatmap and per-habit cards.
import {
  todayISO, startOfMonth, formatDateShort, formatWeekRange, weekdayShort, weekdayLong,
  orderedWeekdays, WEEKDAY_SHORT,
} from '../core/dates.js';
import { isWeeklyFlexible, scheduleLabel } from '../core/schedule.js';
import {
  getWeeklyReview, getWeeklyTrend, getWeekdayPattern, getAggregateHeatmap,
  getMoodInsight, getHabitSummary,
} from '../core/stats.js';
import {
  icon, flameSvg, flameLabel, tileHtml, ringHtml, percentLabel, logoSvg,
} from '../ui/ui.js';
import { heatmapHtml, heatmapLegendHtml } from '../ui/widgets.js';
import { esc, clamp01, formatNum } from '../core/util.js';

function trendBarsHtml(trend) {
  const bars = trend.map((week) => {
    const pct = week.rate == null ? null : Math.round(clamp01(week.rate) * 100);
    const height = pct == null ? 0 : Math.max(5, pct);
    const label = week.isCurrent ? 'This week' : `Week of ${formatDateShort(week.weekStart)}`;
    const fill = pct != null && pct > 0
      ? `<span class="bar-fill${pct >= 100 ? ' is-full' : ''}" style="height:${height}%"></span>`
      : '';
    return `<div class="bar-col${week.isCurrent ? ' is-current' : ''}" title="${esc(`${label}: ${pct == null ? 'no data' : `${pct}%`}`)}">
      <span class="bar-val">${pct == null ? '-' : `${pct}%`}</span>
      <div class="bar-track" role="img" aria-label="${esc(`${label}: ${pct == null ? 'no scheduled check-ins' : `${pct} percent`}`)}">
        ${fill}
      </div>
      <span class="bar-week">${esc(week.isCurrent ? 'Now' : formatDateShort(week.weekStart).split(' ')[0])}</span>
      <span class="bar-month">${esc(week.isCurrent ? formatDateShort(week.weekStart).split(' ')[1] || '' : formatDateShort(week.weekStart).split(' ')[1] || '')}</span>
    </div>`;
  }).join('');
  return `<div class="bar-chart" role="group" aria-label="Consistency over the last 8 weeks">${bars}</div>`;
}

function weekdayChartHtml(pattern, weekStart) {
  const order = orderedWeekdays(weekStart).map((d) => pattern[d]);
  const measured = order.filter((d) => d.due > 0 && d.rate != null);
  const strongest = [...measured].sort((a, b) => b.rate - a.rate || b.due - a.due)[0] || null;
  const bars = order.map((d) => {
    const pct = d.rate == null ? null : Math.round(clamp01(d.rate) * 100);
    const height = pct == null ? 0 : Math.max(5, pct);
    const fill = pct != null && pct > 0
      ? `<span class="wd-bar-fill${pct >= 100 ? ' is-full' : ''}" style="height:${height}%"></span>`
      : '';
    return `<div class="wd-bar-col" title="${esc(`${weekdayLong(d.weekday)}: ${pct == null ? 'no data yet' : `${pct}% (${d.success} of ${d.due})`}`)}">
      <span class="wd-bar-val">${pct == null ? '-' : `${pct}%`}</span>
      <div class="wd-bar-track" role="img" aria-label="${esc(`${weekdayLong(d.weekday)}: ${pct == null ? 'no data' : `${pct} percent`}`)}">
        ${fill}
      </div>
      <span class="wd-bar-label">${esc(WEEKDAY_SHORT[d.weekday].slice(0, 2))}</span>
    </div>`;
  }).join('');
  const line = strongest
    ? `<p class="section-sub">Strongest day lately: <b>${esc(weekdayLong(strongest.weekday))}</b>${strongest.rate != null ? ` (${Math.round(strongest.rate * 100)}% over ${strongest.due} check-ins)` : ''}.</p>`
    : '<p class="section-sub">A few more check-ins will reveal your strongest weekday.</p>';
  return { html: `<div class="weekday-chart" role="group" aria-label="Consistency by weekday">${bars}</div>${line}`, strongest };
}

function moodCardHtml(mood, today, hasJournal) {
  if (!mood) {
    return `<section class="card insight-mood">
      <div class="section-head">
        <div><h2 class="section-title">Mood &amp; habits</h2><p class="section-sub">A pattern, not proof.</p></div>
        <button class="btn btn-soft btn-sm" type="button" data-action="open-daily-note" data-date="${today}">${icon('pen')} Add today's reflection</button>
      </div>
      <p class="mood-empty">${hasJournal ? 'Add a mood (1–5) to your daily reflections and a comparison will appear here after a few entries.' : 'Once you reflect on a few days, DailyTrack can compare your mood with your habits. The comparison stays on this device.'}</p>
    </section>`;
  }
  const compare = mood.type === 'compare';
  return `<section class="card insight-mood">
    <div class="section-head">
      <div><h2 class="section-title">Mood &amp; habits</h2><p class="section-sub">From your own reflections, a pattern, not proof.</p></div>
      <span class="pill pill-soft">${icon('heart')} Private insight</span>
    </div>
    <div class="mood-body">
      ${compare ? `<div class="mood-compare">
        <div class="mood-stat"><span class="mini-label">Days with a check-in</span><b>${mood.activeAvg.toFixed(1)}<small>/5</small></b><span>${mood.activeDays} reflections</span></div>
        <div class="mood-vs">vs</div>
        <div class="mood-stat"><span class="mini-label">Days without one</span><b>${mood.inactiveAvg.toFixed(1)}<small>/5</small></b><span>${mood.inactiveDays} reflections</span></div>
      </div>` : ''}
      <p class="mood-text">${esc(mood.text)}</p>
    </div>
  </section>`;
}

function habitCardHtml(habit, store, today, weekStart) {
  const entries = store.entriesFor(habit.id);
  const summary = getHabitSummary(habit, entries, today, weekStart);
  const { streaks, flame, month } = summary;
  const flex = isWeeklyFlexible(habit);
  const weekRatio = flex ? summary.weekCount / summary.weekTarget : summary.week.rate;
  const monthPct = month.rate == null ? 0 : Math.round(clamp01(month.rate) * 100);
  const weekPct = weekRatio == null ? 0 : Math.round(clamp01(weekRatio) * 100);
  const weekText = flex ? `${summary.weekCount}/${summary.weekTarget}` : percentLabel(summary.week.rate);
  const lit = flame.tier !== 'off';
  const units = `${streaks.unit}${streaks.current === 1 ? '' : 's'}`;
  return `<a class="card ih-card" href="#/habit/${esc(habit.id)}" aria-label="Open ${esc(habit.name)}">
    <div class="ih-head">
      ${tileHtml(habit, 'md')}
      <div class="ih-title">
        <b>${esc(habit.name)}</b>
        <span>${esc(scheduleLabel(habit.schedule, weekStart))}</span>
      </div>
      <span class="ih-flame${lit ? ' is-lit' : ' is-off'}" title="${esc(flameLabel(flame))}">
        ${flameSvg(flame, { size: 'sm' })}
        <span><b>${streaks.current}</b> ${lit ? units : 'out'}</span>
      </span>
    </div>
    <div class="ih-rows">
      <div class="ih-row"><span>This month</span><div class="ih-bar"><span style="width:${monthPct}%"></span></div><b>${percentLabel(month.rate)}</b></div>
      <div class="ih-row"><span>This week</span><div class="ih-bar ih-bar--leaf"><span style="width:${weekPct}%"></span></div><b>${weekText}</b></div>
    </div>
    <div class="ih-foot">
      <span>Best streak · ${streaks.best} ${streaks.unit}${streaks.best === 1 ? '' : 's'}</span>
      <span class="ih-open">Open ${icon('arrowRight')}</span>
    </div>
  </a>`;
}

export function renderInsights(ctx) {
  const { store } = ctx;
  const today = todayISO();
  const weekStart = store.state.settings.weekStart ?? 1;
  const habits = store.state.habits;
  const entries = store.state.entries;
  const active = store.activeHabits();

  const head = `<header class="view-head">
    <div class="view-head-copy">
      <div class="overline">Your week at a glance</div>
      <h1 class="view-title">Insights</h1>
    </div>
    <div class="head-tools">
      <button class="btn btn-ghost btn-sm" type="button" data-action="download-recap" aria-label="Save weekly recap image">${icon('share')} <span>Recap card</span></button>
    </div>
  </header>`;

  if (active.length === 0) {
    return `<div class="view insights-view">${head}
      <div class="card empty-block">
        <div class="empty-art empty-art--small">${logoSvg()}</div>
        <h2>Nothing to reflect on yet</h2>
        <p>Add a habit and check in for a few days. Your weekly review, trends and heatmap will show up here.</p>
        <div class="empty-action"><button class="btn btn-primary" type="button" data-action="new-habit">${icon('plus')} Add a habit</button></div>
      </div>
    </div>`;
  }

  const review = getWeeklyReview(habits, entries, today, weekStart);
  const trend = getWeeklyTrend(active, entries, today, weekStart, 8);
  const pattern = getWeekdayPattern(active, entries, today, 84);
  const weekday = weekdayChartHtml(pattern, weekStart);
  const mood = getMoodInsight(store.state.journal, active, entries, today);
  const aggregateHeat = getAggregateHeatmap(active, entries, today, weekStart, 53);
  const reviewPct = review.rate == null ? null : Math.round(clamp01(review.rate) * 100);
  const reviewColor = review.rate == null ? 'var(--line-strong)' : (review.rate >= 1 ? 'var(--leaf)' : 'var(--ember)');
  const reviewInner = reviewPct == null
    ? '<span class="ring-num">-</span>'
    : `<span class="ring-num">${reviewPct}<small>%</small></span>`;

  const reviewHtml = `<section class="card insight-review" aria-label="Weekly review">
    <div class="review-copy">
      <div class="review-eyebrow"><span class="streak-tier">${icon('calendar')} Weekly review</span><span class="range">${esc(formatWeekRange(today, weekStart))}</span></div>
      <h2 class="review-title">${esc(review.summary)}</h2>
      ${review.details.length ? `<ul class="review-list">${review.details.map((d) => `<li>${icon('check')} ${esc(d)}</li>`).join('')}</ul>` : '<p class="section-sub">One small check-in is enough to begin. Your weekly review is built from your own data, on this device.</p>'}
    </div>
    <div class="review-ring">
      ${ringHtml(review.rate ?? 0, { size: 104, thickness: 9, color: reviewColor, inner: reviewInner, label: reviewPct == null ? 'No scheduled check-ins yet' : `${reviewPct}% of this week's check-ins complete` })}
      <span class="mini-label">${review.due ? `${review.success} of ${review.due} check-ins` : 'Week so far'}</span>
    </div>
  </section>`;

  const trendHtml = `<section class="card insight-trend" aria-label="Eight week trend">
    <div class="section-head">
      <div><h2 class="section-title">Eight-week rhythm</h2><p class="section-sub">Consistency across the last eight weeks, including this one.</p></div>
    </div>
    ${trendBarsHtml(trend)}
  </section>`;

  const weekdayHtml = `<section class="card insight-weekday" aria-label="Weekday pattern">
    <div class="section-head">
      <div><h2 class="section-title">Your week, by weekday</h2><p class="section-sub">Consistency over the last 12 weeks.</p></div>
    </div>
    ${weekday.html}
  </section>`;

  const heatHtml = `<section class="card insight-heatmap" aria-label="Year heatmap">
    <div class="section-head">
      <div><h2 class="section-title">A year in pixels</h2><p class="section-sub">Each square is a day. Brighter squares mean more of that day's scheduled check-ins were completed. Empty days had nothing due.</p></div>
      ${heatmapLegendHtml('var(--main-color)', { showRest: true, showFuture: false })}
    </div>
    ${heatmapHtml({ columns: aggregateHeat.columns, color: 'var(--main-color)', kind: 'aggregate', weekStart, ariaLabel: 'All-habits year heatmap' })}
  </section>`;

  const habitCards = active.map((h) => habitCardHtml(h, store, today, weekStart)).join('');

  return `<div class="view insights-view" data-view="insights">
    ${head}
    <div class="insights-grid">
      ${reviewHtml}
      ${trendHtml}
      ${weekdayHtml}
      ${heatHtml}
      ${moodCardHtml(mood, today, store.state.journal.size > 0)}
      <section class="insight-habits" aria-label="Habits at a glance">
        <div class="section-head section-head--plain">
          <div><h2 class="section-title">By habit</h2><p class="section-sub">Every flame has its own story. Open a card for the full year.</p></div>
        </div>
        <div class="ih-grid">${habitCards}</div>
      </section>
    </div>
  </div>`;
}
