// Schedule semantics. These functions are pure; streaks live in stats.js.
import {
  WEEKDAY_SHORT,
  weekdayOf,
  orderedWeekdays,
  diffDays,
  todayISO,
} from './dates.js';

export const DEFAULT_WEEKDAYS = [1, 2, 3, 4, 5];

export function defaultSchedule() {
  return {
    type: 'daily',
    weekdays: [...DEFAULT_WEEKDAYS],
    timesPerWeek: 3,
    intervalDays: 2,
  };
}

export function normalizeSchedule(input = {}) {
  const type = ['daily', 'weekdays', 'timesPerWeek', 'interval'].includes(input.type) ? input.type : 'daily';
  let weekdays = Array.isArray(input.weekdays)
    ? [...new Set(input.weekdays.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))].sort((a, b) => a - b)
    : [...DEFAULT_WEEKDAYS];
  if (weekdays.length === 0) weekdays = [...DEFAULT_WEEKDAYS];
  const timesPerWeek = Math.min(7, Math.max(1, Math.round(Number(input.timesPerWeek) || 3)));
  const intervalDays = Math.min(60, Math.max(1, Math.round(Number(input.intervalDays) || 2)));
  return { type, weekdays, timesPerWeek, intervalDays };
}

export function isWeeklyFlexible(habit) {
  return habit?.schedule?.type === 'timesPerWeek';
}

export function isPausedOn(habit, dateISO) {
  const pauses = Array.isArray(habit?.pauses) ? habit.pauses : [];
  return pauses.some((p) => p && p.from && dateISO >= p.from && (!p.to || dateISO <= p.to));
}

export function isFullyPausedWeek(habit, weekStartISO) {
  const start = new Date(`${weekStartISO}T12:00:00`);
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (!isPausedOn(habit, iso)) return false;
  }
  return true;
}

// Does the date match the base schedule (ignoring creation date and pauses)?
export function matchesSchedule(schedule, dateISO, startDateISO) {
  const s = schedule || defaultSchedule();
  switch (s.type) {
    case 'daily':
      return true;
    case 'weekdays':
      return Array.isArray(s.weekdays) && s.weekdays.includes(weekdayOf(dateISO));
    case 'interval': {
      const n = Math.max(1, Math.round(Number(s.intervalDays) || 1));
      const diff = diffDays(startDateISO, dateISO);
      return diff >= 0 && diff % n === 0;
    }
    case 'timesPerWeek':
      return true;
    default:
      return true;
  }
}

// A fixed-schedule occurrence that is due on this date. Weekly flexible habits
// return false here because their due-ness depends on the current week's count.
export function isFixedDueOn(habit, dateISO) {
  if (!habit || isWeeklyFlexible(habit)) return false;
  if (dateISO < habit.startDate) return false;
  if (isPausedOn(habit, dateISO)) return false;
  return matchesSchedule(habit.schedule, dateISO, habit.startDate);
}

export function isAvailableOn(habit, dateISO) {
  if (!habit) return false;
  if (dateISO < habit.startDate) return false;
  return !isPausedOn(habit, dateISO);
}

export function scheduleLabel(schedule, weekStart = 1) {
  const s = normalizeSchedule(schedule);
  if (s.type === 'daily') return 'Every day';
  if (s.type === 'timesPerWeek') return `${s.timesPerWeek}× per week`;
  if (s.type === 'interval') {
    if (s.intervalDays === 1) return 'Every day';
    if (s.intervalDays === 2) return 'Every other day';
    return `Every ${s.intervalDays} days`;
  }
  const days = [...s.weekdays].sort((a, b) => a - b);
  if (days.length === 7) return 'Every day';
  if (days.length === 5 && [1, 2, 3, 4, 5].every((d) => days.includes(d))) return 'Weekdays';
  if (days.length === 2 && days.includes(0) && days.includes(6)) return 'Weekends';
  return orderedWeekdays(weekStart).filter((d) => days.includes(d)).map((d) => WEEKDAY_SHORT[d]).join(', ');
}

export function weekdaySelectionLabel(weekdays, weekStart = 1) {
  const s = normalizeSchedule({ type: 'weekdays', weekdays });
  return scheduleLabel(s, weekStart);
}

export function targetSummary(habit) {
  if (habit.type === 'count') {
    return `${formatNumber(habit.target)} ${habit.unit || 'times'}`.trim();
  }
  if (habit.type === 'duration') {
    return `${formatNumber(habit.target)} min`;
  }
  return 'Yes / no';
}

function formatNumber(value) {
  const n = Number(value) || 0;
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}

export function minimumSummary(habit) {
  if (habit.type === 'check') return 'A smaller win still counts as a minimum day.';
  const min = Number(habit.minimum) || 0;
  if (min <= 0) return '';
  const unit = habit.type === 'duration' ? 'min' : (habit.unit || '');
  return `${formatNumber(min)} ${unit}`.trim();
}

export function habitStreakUnit(habit) {
  return isWeeklyFlexible(habit) ? 'week' : 'day';
}

export function todayDueForWeekly(habit, entriesWeekSuccesses) {
  const target = Math.max(1, Number(habit.schedule?.timesPerWeek) || 1);
  return entriesWeekSuccesses < target;
}

export function nextFixedOccurrence(habit, fromISO) {
  let date = fromISO < habit.startDate ? habit.startDate : fromISO;
  for (let i = 0; i < 400; i += 1) {
    if (isFixedDueOn(habit, date)) return date;
    const d = new Date(`${date}T12:00:00`);
    d.setDate(d.getDate() + 1);
    date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  return fromISO;
}

export function isHabitCurrentlyPaused(habit, today = todayISO()) {
  return isPausedOn(habit, today);
}
