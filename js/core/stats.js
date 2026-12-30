// Pure analytics and streak/flame logic. Functions accept plain maps/objects
// so they can be unit-tested without IndexedDB or the DOM.
import {
  addDays,
  startOfWeek,
  startOfMonth,
  diffDays,
  weekdayOf,
  WEEKDAY_LONG,
  WEEKDAY_SHORT,
} from './dates.js';
import {
  isPausedOn,
  isWeeklyFlexible,
  matchesSchedule,
  isFullyPausedWeek,
} from './schedule.js';

export const FLAME_LEVELS = [
  {
    id: 'off',
    name: 'Flame is out',
    short: 'Out',
    description: 'A missed scheduled day puts the flame out. One check-in relights it.',
  },
  {
    id: 'spark',
    name: 'Spark',
    short: 'Spark',
    description: 'A tiny flame for the first days of a new streak.',
  },
  {
    id: 'small',
    name: 'Small flame',
    short: 'Small',
    description: 'One week in. The flame is small and steady.',
  },
  {
    id: 'medium',
    name: 'Medium flame',
    short: 'Medium',
    description: 'Two weeks in. The flame is growing.',
  },
  {
    id: 'big',
    name: 'Big flame',
    short: 'Big',
    description: 'Three weeks in. A big, steady flame.',
  },
  {
    id: 'mega',
    name: 'Mega flame',
    short: 'Mega',
    description: 'Four weeks or more. The flame is at its biggest.',
  },
];

// Daily streaks grow through spark -> small (1w) -> medium (2w) -> big (3w) -> mega (4w+).
// Weekly-flexible streaks start at small after their first completed week.
export const FLAME_THRESHOLDS = {
  day: [0, 1, 7, 14, 21, 28],
  week: [0, 1, 2, 3, 4],
};
export const FLAME_WEEK_LEVELS = [0, 2, 3, 4, 5];

export function entryOn(entries, dateISO) {
  if (!entries) return null;
  if (entries instanceof Map) return entries.get(dateISO) || null;
  return entries[dateISO] || null;
}

export function isSuccess(entry) {
  return !!entry && (entry.status === 'done' || entry.status === 'minimum');
}

export function isSkipped(entry) {
  return !!entry && entry.status === 'skipped';
}

export function countSuccesses(entries, fromISO, toISOValue) {
  let count = 0;
  if (!entries) return 0;
  if (entries instanceof Map) {
    for (const [date, entry] of entries) {
      if (date >= fromISO && date <= toISOValue && isSuccess(entry)) count += 1;
    }
  } else {
    for (const [date, entry] of Object.entries(entries)) {
      if (date >= fromISO && date <= toISOValue && isSuccess(entry)) count += 1;
    }
  }
  return count;
}

export function countWeekSuccesses(habit, entries, weekStartISO) {
  let count = 0;
  for (let i = 0; i < 7; i += 1) {
    if (isSuccess(entryOn(entries, addDays(weekStartISO, i)))) count += 1;
  }
  return count;
}

// What happened on a single date for a habit.
// Returns: done | minimum | skipped | missed | pending | open | notdue | future
export function getStatusOn(habit, dateISO, entries, todayISOValue) {
  if (dateISO > todayISOValue) return 'future';
  if (dateISO < habit.startDate) return 'notdue';
  const entry = entryOn(entries, dateISO);
  if (entry && ['done', 'minimum', 'skipped'].includes(entry.status)) return entry.status;
  if (isPausedOn(habit, dateISO)) return 'notdue';
  if (isWeeklyFlexible(habit)) {
    return dateISO === todayISOValue ? 'pending' : 'open';
  }
  if (!matchesSchedule(habit.schedule, dateISO, habit.startDate)) return 'notdue';
  return dateISO === todayISOValue ? 'pending' : 'missed';
}

export function getFlameInfo(streak, unit = 'day') {
  const isWeek = unit === 'week';
  const thresholds = FLAME_THRESHOLDS[isWeek ? 'week' : 'day'];
  const levelIndices = isWeek ? FLAME_WEEK_LEVELS : [0, 1, 2, 3, 4, 5];
  const value = Math.max(0, Number(streak) || 0);
  let idx = 0;
  for (let i = 0; i < thresholds.length; i += 1) {
    if (value >= thresholds[i]) idx = i;
  }
  const levelIndex = levelIndices[idx];
  const level = FLAME_LEVELS[levelIndex];
  const threshold = thresholds[idx];
  const hasNext = idx < thresholds.length - 1;
  const nextAt = hasNext ? thresholds[idx + 1] : null;
  const nextName = hasNext ? FLAME_LEVELS[levelIndices[idx + 1]].name : null;
  const progress = nextAt == null ? 1 : Math.min(1, Math.max(0, (value - threshold) / (nextAt - threshold)));
  const ladder = [];
  for (let i = 1; i < thresholds.length; i += 1) {
    const li = levelIndices[i];
    ladder.push({ ...FLAME_LEVELS[li], threshold: thresholds[i], step: i });
  }
  return {
    tier: level.id,
    name: level.name,
    shortName: level.short,
    description: level.description,
    streak: value,
    unit: isWeek ? 'week' : 'day',
    levelIndex,
    stepIndex: idx,
    threshold,
    nextAt,
    nextName,
    progress,
    lit: levelIndex > 0,
    thresholds,
    ladder,
  };
}

// Streaks

function fixedCurrentStreak(habit, entries, todayISOValue) {
  let streak = 0;
  let date = todayISOValue;
  let guard = 0;
  while (date >= habit.startDate && guard < 10000) {
    guard += 1;
    const entry = entryOn(entries, date);
    if (isSuccess(entry)) {
      streak += 1;
    } else if (isSkipped(entry)) {
      // Rest day: neutral, does not add or break.
    } else if (isPausedOn(habit, date)) {
      // Paused: neutral.
    } else if (matchesSchedule(habit.schedule, date, habit.startDate)) {
      if (date !== todayISOValue) break;
      // Today is still open, so a pending today does not break the streak.
    }
    date = addDays(date, -1);
  }
  return streak;
}

function fixedBestStreak(habit, entries, todayISOValue) {
  let current = 0;
  let best = 0;
  let date = habit.startDate;
  let guard = 0;
  while (date <= todayISOValue && guard < 15000) {
    guard += 1;
    const entry = entryOn(entries, date);
    if (isSuccess(entry)) {
      current += 1;
      if (current > best) best = current;
    } else if (isSkipped(entry)) {
      // neutral
    } else if (isPausedOn(habit, date)) {
      // neutral
    } else if (matchesSchedule(habit.schedule, date, habit.startDate)) {
      if (date !== todayISOValue) current = 0;
    }
    date = addDays(date, 1);
  }
  return best;
}

function weeklyCurrentStreak(habit, entries, todayISOValue, weekStartDay) {
  const target = Math.max(1, Number(habit.schedule?.timesPerWeek) || 1);
  const firstWeek = startOfWeek(habit.startDate, weekStartDay);
  const thisWeek = startOfWeek(todayISOValue, weekStartDay);
  let streak = 0;
  let week = thisWeek;
  let guard = 0;
  while (week >= firstWeek && guard < 1000) {
    guard += 1;
    if (isFullyPausedWeek(habit, week)) {
      week = addDays(week, -7);
      continue;
    }
    const done = countWeekSuccesses(habit, entries, week);
    if (done >= target) streak += 1;
    else if (week !== thisWeek) break;
    // The current week is still open, so missing quota so far does not break.
    week = addDays(week, -7);
  }
  return streak;
}

function weeklyBestStreak(habit, entries, todayISOValue, weekStartDay) {
  const target = Math.max(1, Number(habit.schedule?.timesPerWeek) || 1);
  const firstWeek = startOfWeek(habit.startDate, weekStartDay);
  const thisWeek = startOfWeek(todayISOValue, weekStartDay);
  let current = 0;
  let best = 0;
  let week = firstWeek;
  let guard = 0;
  while (week <= thisWeek && guard < 1000) {
    guard += 1;
    if (isFullyPausedWeek(habit, week)) {
      week = addDays(week, 7);
      continue;
    }
    const done = countWeekSuccesses(habit, entries, week);
    if (done >= target) {
      current += 1;
      if (current > best) best = current;
    } else if (week !== thisWeek) {
      current = 0;
    }
    week = addDays(week, 7);
  }
  return best;
}

export function getStreaks(habit, entries, todayISOValue, weekStartDay = 1) {
  const unit = isWeeklyFlexible(habit) ? 'week' : 'day';
  const current = unit === 'week'
    ? weeklyCurrentStreak(habit, entries, todayISOValue, weekStartDay)
    : fixedCurrentStreak(habit, entries, todayISOValue);
  const best = unit === 'week'
    ? weeklyBestStreak(habit, entries, todayISOValue, weekStartDay)
    : fixedBestStreak(habit, entries, todayISOValue);
  return { current, best, unit };
}

// Consistency

export function getHabitConsistency(habit, fromISO, toISOValue, entries, todayISOValue, weekStartDay = 1) {
  const start = fromISO < habit.startDate ? habit.startDate : fromISO;
  const end = toISOValue > todayISOValue ? todayISOValue : toISOValue;
  if (end < start) return { due: 0, success: 0, skipped: 0, rate: null };

  if (isWeeklyFlexible(habit)) {
    const target = Math.max(1, Number(habit.schedule?.timesPerWeek) || 1);
    let activeDays = 0;
    let success = 0;
    let skipped = 0;
    let date = start;
    let guard = 0;
    while (date <= end && guard < 4000) {
      guard += 1;
      const entry = entryOn(entries, date);
      if (isSuccess(entry)) {
        success += 1;
        if (!isPausedOn(habit, date)) activeDays += 1;
      } else if (isSkipped(entry)) {
        skipped += 1;
      } else if (!isPausedOn(habit, date)) {
        activeDays += 1;
      }
      date = addDays(date, 1);
    }
    const expected = (target * activeDays) / 7;
    const due = Math.max(Math.round(expected), success);
    return { due, success, skipped, rate: due > 0 ? Math.min(1, success / due) : null };
  }

  let due = 0;
  let success = 0;
  let skipped = 0;
  let date = start;
  let guard = 0;
  while (date <= end && guard < 4000) {
    guard += 1;
    const entry = entryOn(entries, date);
    if (isSuccess(entry)) {
      due += 1;
      success += 1;
    } else if (isSkipped(entry)) {
      skipped += 1;
    } else if (isPausedOn(habit, date)) {
      // neutral
    } else if (matchesSchedule(habit.schedule, date, habit.startDate)) {
      if (date !== todayISOValue) due += 1;
      // Pending today is excluded until the day is logged.
    }
    date = addDays(date, 1);
  }
  return { due, success, skipped, rate: due > 0 ? success / due : null };
}

// Today

export function getTodaySummary(habits, entriesIndex, todayISOValue, weekStartDay = 1) {
  const active = habits
    .filter((h) => !h.archivedAt)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const due = [];
  const rest = [];

  for (const habit of active) {
    const entries = entriesIndex.get(habit.id) || new Map();
    if (habit.startDate > todayISOValue) continue;
    if (isPausedOn(habit, todayISOValue)) continue;
    const entry = entryOn(entries, todayISOValue) || null;

    if (isWeeklyFlexible(habit)) {
      if (entry?.status === 'skipped') {
        rest.push({ habit, entries, entry, reason: 'skipped', label: 'Skipped today', success: false });
        continue;
      }
      if (isSuccess(entry)) {
        due.push({ habit, entries, entry, status: entry.status, success: true });
        continue;
      }
      const weekStart = startOfWeek(todayISOValue, weekStartDay);
      const weekDone = countWeekSuccesses(habit, entries, weekStart);
      if (weekDone >= habit.schedule.timesPerWeek) {
        rest.push({ habit, entries, entry, reason: 'weekly_met', label: 'Weekly goal met', success: false });
        continue;
      }
      due.push({ habit, entries, entry, status: 'pending', success: false });
      continue;
    }

    const scheduled = matchesSchedule(habit.schedule, todayISOValue, habit.startDate);
    if (!scheduled) {
      rest.push({ habit, entries, entry, reason: 'not_scheduled', label: 'Rest day', success: false });
      continue;
    }
    if (entry?.status === 'skipped') {
      rest.push({ habit, entries, entry, reason: 'skipped', label: 'Skipped today', success: false });
      continue;
    }
    if (isSuccess(entry)) {
      due.push({ habit, entries, entry, status: entry.status, success: true });
    } else {
      due.push({ habit, entries, entry, status: 'pending', success: false });
    }
  }

  const dueSorted = [...due].sort((a, b) => (a.habit.order ?? 0) - (b.habit.order ?? 0));
  const restSorted = [...rest].sort((a, b) => (a.habit.order ?? 0) - (b.habit.order ?? 0));
  const completed = dueSorted.filter((item) => item.success).length;
  const total = dueSorted.length;
  return {
    due: dueSorted,
    rest: restSorted,
    completed,
    total,
    pct: total > 0 ? completed / total : null,
    skipped: restSorted.filter((r) => r.reason === 'skipped').length,
  };
}

export function getDayAggregate(dateISO, habits, entriesIndex, todayISOValue, weekStartDay = 1) {
  if (dateISO > todayISOValue) return { due: 0, success: 0, skipped: 0, ratio: null, future: true };
  let due = 0;
  let success = 0;
  let skipped = 0;

  for (const habit of habits) {
    if (habit.archivedAt) continue;
    if (dateISO < habit.startDate) continue;
    if (isPausedOn(habit, dateISO)) continue;
    const entries = entriesIndex.get(habit.id) || new Map();
    const entry = entryOn(entries, dateISO);

    if (isWeeklyFlexible(habit)) {
      if (isSuccess(entry)) {
        due += 1;
        success += 1;
      } else if (isSkipped(entry)) {
        skipped += 1;
      }
      // For flexible weekly habits, empty days are never counted as missed.
      continue;
    }

    if (isSuccess(entry)) {
      due += 1;
      success += 1;
    } else if (isSkipped(entry)) {
      skipped += 1;
    } else if (matchesSchedule(habit.schedule, dateISO, habit.startDate)) {
      if (dateISO <= todayISOValue) {
        // Today's pending check-ins are included in the day's progress ring;
        // past scheduled days without an entry are missed.
        due += 1;
      }
    }
  }
  return { due, success, skipped, ratio: due > 0 ? success / due : null, future: false };
}

export function getRangeAggregate(habits, entriesIndex, fromISO, toISOValue, todayISOValue, weekStartDay = 1) {
  let due = 0;
  let success = 0;
  let skipped = 0;
  for (const habit of habits) {
    if (habit.archivedAt) continue;
    const entries = entriesIndex.get(habit.id) || new Map();
    const c = getHabitConsistency(habit, fromISO, toISOValue, entries, todayISOValue, weekStartDay);
    due += c.due;
    success += c.success;
    skipped += c.skipped;
  }
  return { due, success, skipped, rate: due > 0 ? Math.min(1, success / due) : null };
}

// Flame focus and habit summaries

export function getBestFlameHabit(habits, entriesIndex, todayISOValue, weekStartDay = 1) {
  const active = habits
    .filter((h) => !h.archivedAt)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  if (active.length === 0) return null;
  let best = null;
  for (const habit of active) {
    const entries = entriesIndex.get(habit.id) || new Map();
    const streaks = getStreaks(habit, entries, todayISOValue, weekStartDay);
    const flame = getFlameInfo(streaks.current, streaks.unit);
    const score = flame.levelIndex * 100000 + streaks.current * 100 + Math.min(streaks.best, 99);
    if (!best || score > best.score) {
      best = { habit, entries, streaks, flame, score };
    }
  }
  return best;
}

export function getHabitSummary(habit, entries, todayISOValue, weekStartDay = 1) {
  const streaks = getStreaks(habit, entries, todayISOValue, weekStartDay);
  const flame = getFlameInfo(streaks.current, streaks.unit);
  const weekStart = startOfWeek(todayISOValue, weekStartDay);
  const week = getHabitConsistency(habit, weekStart, todayISOValue, entries, todayISOValue, weekStartDay);
  const month = getHabitConsistency(habit, startOfMonth(todayISOValue), todayISOValue, entries, todayISOValue, weekStartDay);
  const allTime = getHabitConsistency(habit, habit.startDate, todayISOValue, entries, todayISOValue, weekStartDay);
  let notes = 0;
  if (entries) {
    const values = entries instanceof Map ? entries.values() : Object.values(entries);
    for (const entry of values) if (entry?.note && entry.note.trim()) notes += 1;
  }
  const weekCount = isWeeklyFlexible(habit) ? countWeekSuccesses(habit, entries, weekStart) : null;
  return {
    streaks,
    flame,
    week,
    month,
    allTime,
    notes,
    weekCount,
    weekTarget: isWeeklyFlexible(habit) ? habit.schedule.timesPerWeek : null,
  };
}

// Insights

export function getWeeklyTrend(habits, entriesIndex, todayISOValue, weekStartDay = 1, weeks = 8) {
  const currentWeek = startOfWeek(todayISOValue, weekStartDay);
  const out = [];
  for (let i = weeks - 1; i >= 0; i -= 1) {
    const weekStart = addDays(currentWeek, -7 * i);
    const rawEnd = addDays(weekStart, 6);
    const weekEnd = rawEnd > todayISOValue ? todayISOValue : rawEnd;
    const agg = getRangeAggregate(habits, entriesIndex, weekStart, weekEnd, todayISOValue, weekStartDay);
    out.push({
      weekStart,
      from: weekStart,
      to: weekEnd,
      due: agg.due,
      success: agg.success,
      rate: agg.rate,
      isCurrent: i === 0,
    });
  }
  return out;
}

export function getWeekdayPattern(habits, entriesIndex, todayISOValue, days = 84) {
  const buckets = Array.from({ length: 7 }, (_, weekday) => ({
    weekday,
    label: WEEKDAY_LONG[weekday],
    short: WEEKDAY_SHORT[weekday],
    due: 0,
    success: 0,
    rate: null,
  }));
  // Exclude today so an in-progress day does not distort the pattern.
  let date = addDays(todayISOValue, -days);
  let guard = 0;
  while (date < todayISOValue && guard < 800) {
    guard += 1;
    const agg = getDayAggregate(date, habits, entriesIndex, todayISOValue);
    if (agg.due > 0) {
      const bucket = buckets[weekdayOf(date)];
      bucket.due += agg.due;
      bucket.success += agg.success;
    }
    date = addDays(date, 1);
  }
  for (const b of buckets) b.rate = b.due > 0 ? b.success / b.due : null;
  return buckets;
}

export function getWeeklyReview(habits, entriesIndex, todayISOValue, weekStartDay = 1) {
  const weekStart = startOfWeek(todayISOValue, weekStartDay);
  const agg = getRangeAggregate(habits, entriesIndex, weekStart, todayISOValue, todayISOValue, weekStartDay);
  const today = todayISOValue;

  // Active days & best day within this week so far.
  const dayStats = [];
  let date = weekStart;
  let guard = 0;
  while (date <= today && guard < 8) {
    guard += 1;
    const dayAgg = getDayAggregate(date, habits, entriesIndex, today, weekStartDay);
    dayStats.push({ date, success: dayAgg.success, due: dayAgg.due, ratio: dayAgg.ratio });
    date = addDays(date, 1);
  }
  const activeDays = dayStats.filter((d) => d.success > 0).length;
  const bestDay = dayStats
    .filter((d) => d.success > 0)
    .sort((a, b) => b.success - a.success || weekdayOf(a.date) - weekdayOf(b.date))[0] || null;

  // Most completed habit this week.
  let topHabit = null;
  for (const habit of habits) {
    if (habit.archivedAt) continue;
    const entries = entriesIndex.get(habit.id) || new Map();
    const count = countSuccesses(entries, weekStart, today);
    if (count > 0 && (!topHabit || count > topHabit.count)) topHabit = { habit, count };
  }

  let summary;
  if (agg.due === 0 && agg.success === 0) {
    summary = 'A fresh week is waiting. One small check-in lights the first spark.';
  } else if (agg.rate != null && agg.rate >= 1) {
    summary = `Perfect week so far, ${agg.success} of ${agg.due} scheduled check-ins.`;
  } else if (agg.rate != null) {
    summary = `${agg.success} of ${agg.due} scheduled check-ins so far (${Math.round(agg.rate * 100)}%).`;
  } else {
    summary = `${agg.success} check-in${agg.success === 1 ? '' : 's'} so far this week.`;
  }

  const details = [];
  if (bestDay) {
    details.push(`Your strongest day was ${WEEKDAY_LONG[weekdayOf(bestDay.date)]} with ${bestDay.success} check-in${bestDay.success === 1 ? '' : 's'}.`);
  }
  if (topHabit) {
    details.push(`${topHabit.habit.name} led the way with ${topHabit.count} check-in${topHabit.count === 1 ? '' : 's'}.`);
  }
  if (activeDays > 0) {
    details.push(`You showed up on ${activeDays} day${activeDays === 1 ? '' : 's'} this week.`);
  }
  return {
    weekStart,
    due: agg.due,
    success: agg.success,
    rate: agg.rate,
    activeDays,
    bestDay,
    topHabit,
    summary,
    details,
  };
}

export function getMoodInsight(journal, habits, entriesIndex, todayISOValue) {
  const items = [];
  const values = journal instanceof Map ? journal.values() : Object.values(journal || {});
  for (const note of values) {
    if (!note || !note.date) continue;
    if (note.date > todayISOValue) continue;
    const mood = Number(note.mood);
    if (!Number.isFinite(mood) || mood < 1 || mood > 5) continue;
    items.push({ date: note.date, mood });
  }
  if (items.length === 0) return null;

  const withHabits = [];
  const withoutHabits = [];
  for (const item of items) {
    const agg = getDayAggregate(item.date, habits, entriesIndex, todayISOValue);
    if (agg.success > 0) withHabits.push(item.mood);
    else withoutHabits.push(item.mood);
  }
  const avg = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
  if (withHabits.length >= 3 && withoutHabits.length >= 3) {
    const activeAvg = avg(withHabits);
    const inactiveAvg = avg(withoutHabits);
    return {
      type: 'compare',
      activeDays: withHabits.length,
      inactiveDays: withoutHabits.length,
      activeAvg,
      inactiveAvg,
      text: `On days with at least one habit check-in, your average mood was ${activeAvg.toFixed(1)}/5, compared with ${inactiveAvg.toFixed(1)}/5 on days without one. Based on ${withHabits.length + withoutHabits.length} journal entries, a pattern, not proof.`,
    };
  }
  return {
    type: 'simple',
    activeDays: withHabits.length,
    inactiveDays: withoutHabits.length,
    activeAvg: withHabits.length ? avg(withHabits) : null,
    inactiveAvg: withoutHabits.length ? avg(withoutHabits) : null,
    text: `You added a mood to ${items.length} reflection${items.length === 1 ? '' : 's'}, with an average of ${avg(items.map((i) => i.mood)).toFixed(1)}/5. Keep reflecting to reveal patterns with your habits.`,
  };
}

// Heatmaps

export function getHabitHeatmap(habit, entries, todayISOValue, weekStartDay = 1, weeks = 53) {
  const currentWeek = startOfWeek(todayISOValue, weekStartDay);
  const start = addDays(currentWeek, -7 * (weeks - 1));
  const columns = [];
  for (let w = 0; w < weeks; w += 1) {
    const col = [];
    for (let r = 0; r < 7; r += 1) {
      const date = addDays(start, w * 7 + r);
      let kind;
      if (date > todayISOValue) kind = 'future';
      else {
        kind = getStatusOn(habit, date, entries, todayISOValue);
        if (kind === 'notdue' || kind === 'open') kind = 'none';
        if (kind === 'pending') kind = 'pending';
      }
      col.push({ date, kind });
    }
    columns.push(col);
  }
  return { start, columns, weekStart: weekStartDay };
}

export function getAggregateHeatmap(habits, entriesIndex, todayISOValue, weekStartDay = 1, weeks = 53) {
  const currentWeek = startOfWeek(todayISOValue, weekStartDay);
  const start = addDays(currentWeek, -7 * (weeks - 1));
  const columns = [];
  for (let w = 0; w < weeks; w += 1) {
    const col = [];
    for (let r = 0; r < 7; r += 1) {
      const date = addDays(start, w * 7 + r);
      if (date > todayISOValue) {
        col.push({ date, kind: 'future', ratio: null, due: 0, success: 0 });
        continue;
      }
      const agg = getDayAggregate(date, habits, entriesIndex, todayISOValue, weekStartDay);
      let kind;
      if (agg.due === 0) kind = 'none';
      else if (agg.success === 0) kind = 'missed';
      else if (agg.ratio >= 1) kind = 'full';
      else kind = 'partial';
      const level = agg.due === 0 ? 0 : Math.max(1, Math.min(4, Math.ceil((agg.ratio || 0) * 4)));
      col.push({ date, kind, ratio: agg.ratio, due: agg.due, success: agg.success, level });
    }
    columns.push(col);
  }
  return { start, columns, weekStart: weekStartDay };
}

export function getHeatmapMonthLabels(columns) {
  const labels = [];
  let lastMonth = null;
  columns.forEach((col, index) => {
    if (!col || !col[0]) return;
    const month = col[0].date.slice(0, 7);
    if (month !== lastMonth) {
      labels.push({ index, label: new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(new Date(`${col[0].date}T12:00:00`)) });
      lastMonth = month;
    }
  });
  return labels;
}
