// Reusable visual widgets shared by multiple views.
import {
  addDays, weekdayOf, WEEKDAY_SHORT, formatDateMedium,
} from '../core/dates.js';
import { iconSvg } from './icons.js';
import { getDayAggregate } from '../core/stats.js';
import { esc, clamp01 } from '../core/util.js';
import { ringHtml } from './ui.js';

export function weekStripHtml(weekDates, { habits, entries, today, weekStart = 1, className = '' } = {}) {
  const items = weekDates.map((date) => {
    const isFuture = date > today;
    const isToday = date === today;
    const dayNum = Number(date.slice(8, 10));
    const label = `${WEEKDAY_SHORT[weekdayOf(date)]} ${dayNum}`;
    const letter = WEEKDAY_SHORT[weekdayOf(date)].slice(0, 2);
    let inner = '';
    let state = 'rest';
    let detail = 'No habits due';

    if (isFuture) {
      state = 'future';
      detail = 'Upcoming';
      inner = `<span class="wd-circle">${dayNum}</span>`;
    } else {
      const agg = getDayAggregate(date, habits, entries, today, weekStart);
      if (agg.due === 0) {
        state = 'rest';
        detail = 'Rest day';
        inner = `<span class="wd-circle">${dayNum}</span>`;
      } else if (agg.ratio >= 1) {
        state = 'done';
        detail = `${agg.success} of ${agg.due} done`;
        inner = `<span class="wd-circle wd-circle--done">${iconSvg('check')}</span>`;
      } else {
        state = 'partial';
        detail = `${agg.success} of ${agg.due} done`;
        const ringColor = isToday ? 'var(--ember)' : 'var(--leaf)';
        inner = ringHtml(agg.ratio || 0, {
          size: 40,
          thickness: 4.5,
          color: ringColor,
          className: 'wd-ring',
          inner: `<span class="wd-num">${dayNum}</span>`,
        });
      }
    }
    const todayCls = isToday ? ' today' : '';
    return `<div class="wd wd--${state}${todayCls}" title="${esc(`${label}: ${detail}`)}" aria-label="${esc(`${label}: ${detail}`)}">
      <span class="wd-letter" aria-hidden="true">${letter}</span>
      ${inner}
      <span class="wd-dot" aria-hidden="true"></span>
    </div>`;
  });
  return `<div class="week-strip ${className}" role="group" aria-label="This week">${items.join('')}</div>`;
}

const HEATMAP_KIND_MAP = {
  done: 'done',
  minimum: 'minimum',
  skipped: 'skipped',
  missed: 'missed',
  pending: 'pending',
  full: 'done',
  partial: 'minimum',
  none: 'none',
  future: 'future',
  notdue: 'none',
  open: 'none',
};

export function heatmapHtml({
  columns,
  color = 'var(--main-color)',
  kind = 'aggregate',
  weekStart = 1,
  ariaLabel = 'Activity heatmap',
  autoscroll = true,
} = {}) {
  const cells = [];
  const labels = [];
  let lastMonth = null;
  const monthOf = (dateStr) => new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(new Date(`${dateStr}T12:00:00`));
  columns.forEach((col, index) => {
    if (!col?.length) return;
    const firsts = col.filter((c) => c.date.endsWith('-01') && c.kind !== 'future');
    if (index === 0) {
      const startDate = firsts.length ? firsts[0].date : col[0].date;
      labels.push({ index, label: monthOf(startDate) });
      lastMonth = startDate.slice(0, 7);
      for (const f of firsts) {
        if (f.date.slice(0, 7) !== lastMonth) {
          labels.push({ index, label: monthOf(f.date) });
          lastMonth = f.date.slice(0, 7);
        }
      }
    } else {
      for (const f of firsts) {
        const m = f.date.slice(0, 7);
        if (m !== lastMonth) {
          labels.push({ index, label: monthOf(f.date) });
          lastMonth = m;
        }
      }
    }
  });
  const labelByIndex = new Map(labels.map((l) => [l.index, l.label]));
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const weekOrder = Array.from({ length: 7 }, (_, i) => (weekStart + i) % 7);

  columns.forEach((col, colIndex) => {
    const month = labelByIndex.get(colIndex);
    const colCells = col.map((cell) => {
      const mapped = HEATMAP_KIND_MAP[cell.kind] || 'none';
      let ratio = cell.ratio;
      if (kind === 'habit') {
        if (mapped === 'done') ratio = 1;
        else if (mapped === 'minimum') ratio = 0.55;
        else ratio = 0;
      }
      const mix = mapped === 'minimum' ? Math.round(30 + clamp01(ratio ?? 0.5) * 55) : 100;
      let title = formatDateMedium(cell.date);
      if (cell.kind === 'done') title += ' · Done';
      else if (cell.kind === 'minimum') title += ' · Minimum day';
      else if (cell.kind === 'full') title += ` · ${Math.round((cell.ratio || 0) * 100)}% complete`;
      else if (cell.kind === 'partial') title += ` · ${cell.success} of ${cell.due} done`;
      else if (cell.kind === 'skipped') title += ' · Rest day';
      else if (cell.kind === 'missed') title += cell.due ? ` · ${cell.success ?? 0} of ${cell.due} done` : ' · Missed';
      else if (cell.kind === 'pending') title += ' · Open today';
      else if (cell.kind === 'future') title += ' · Upcoming';
      else title += ' · No habits due';
      return `<span class="hm-cell" data-kind="${mapped}" style="--heat-color:${esc(color)};--heat-mix:${mix}%" title="${esc(title)}" aria-hidden="true"></span>`;
    }).join('');
    cells.push(`<div class="hm-col">${month ? `<span class="hm-month">${esc(month)}</span>` : ''}${colCells}</div>`);
  });

  return `<div class="heatmap-wrap">
    <div class="heatmap-days" aria-hidden="true">
      <span class="hm-month-spacer"></span>
      ${weekOrder.map((d) => `<span class="hm-daylabel">${dayNames[d].slice(0, 2)}</span>`).join('')}
    </div>
    <div class="heatmap-scroll" ${autoscroll ? 'data-autoscroll="true"' : ''} role="group" aria-label="${esc(ariaLabel)}" tabindex="0">
      <div class="heatmap-inner">${cells.join('')}</div>
    </div>
  </div>
  <p class="heatmap-scroll-hint">Swipe sideways to see the full year.</p>`;
}

export function heatmapLegendHtml(color = 'var(--main-color)', { showRest = true, showFuture = true } = {}) {
  return `<div class="heat-legend" aria-hidden="true">
    <span class="heat-legend-item"><i class="hm-swatch" style="background:var(--heat-empty)"></i>None</span>
    <span class="heat-legend-item"><i class="hm-swatch" style="background:color-mix(in srgb, var(--heat-empty) 72%, ${color} 28%)"></i>Some</span>
    <span class="heat-legend-item"><i class="hm-swatch" style="background:color-mix(in srgb, var(--heat-empty) 42%, ${color} 58%)"></i>Most</span>
    <span class="heat-legend-item"><i class="hm-swatch" style="background:${color}"></i>All</span>
    ${showRest ? '<span class="heat-legend-item"><i class="hm-swatch hm-swatch--rest"></i>Rest</span>' : ''}
    ${showFuture ? '<span class="heat-legend-item"><i class="hm-swatch hm-swatch--missed"></i>Missed</span>' : ''}
  </div>`;
}

export function lastNWeeks(n, today, weekStart = 1) {
  const start = addDays(today, -7 * (n - 1));
  return start;
}
