import test from 'node:test';
import assert from 'node:assert/strict';

import {
  isSuccess, isSkipped, getStreaks, getFlameInfo, getTodaySummary,
  getHabitConsistency, getDayAggregate, getBestFlameHabit,
  getHabitHeatmap, getAggregateHeatmap, getWeeklyReview, getWeeklyTrend,
  getWeekdayPattern, countWeekSuccesses,
} from '../js/core/stats.js';

function habit(overrides = {}) {
  return {
    id: overrides.id || 'h1',
    name: 'Read',
    icon: 'book',
    color: '#C7941A',
    type: 'check',
    target: 1,
    unit: '',
    minimum: 1,
    schedule: { type: 'daily', weekdays: [1, 2, 3, 4, 5], timesPerWeek: 3, intervalDays: 2 },
    timeOfDay: 'anytime',
    startDate: '2026-12-01',
    pauses: [],
    archivedAt: null,
    order: 0,
    ...overrides,
  };
}

function map(obj) {
  return new Map(Object.entries(obj));
}

test('streak: pending today does not break, a completed today extends', () => {
  const h = habit({ startDate: '2026-12-25' });
  const entries = map({
    '2026-12-26': { status: 'done' },
    '2026-12-27': { status: 'done' },
    '2026-12-28': { status: 'done' },
  });
  // Today 29th is pending -> still 3
  assert.equal(getStreaks(h, entries, '2026-12-29').current, 3);
  entries.set('2026-12-29', { status: 'done' });
  assert.equal(getStreaks(h, entries, '2026-12-29').current, 4);
});

test('streak: missing a scheduled day breaks a daily streak', () => {
  const h = habit({ startDate: '2026-12-24' });
  const entries = map({
    '2026-12-25': { status: 'done' },
    '2026-12-26': { status: 'done' },
    // 27th missed
    '2026-12-28': { status: 'done' },
  });
  // On the 28th, a new streak begins after the miss. On the 29th (pending) it is 1.
  assert.equal(getStreaks(h, entries, '2026-12-28').current, 1);
  assert.equal(getStreaks(h, entries, '2026-12-29').current, 1);
  assert.equal(getStreaks(h, entries, '2026-12-29').best, 2);
  // Viewing on the missed day itself (28th, before checking in) the flame is out,
  // because yesterday was missed and today is still pending.
  const missed = map({ '2026-12-25': { status: 'done' }, '2026-12-26': { status: 'done' } });
  assert.equal(getStreaks(h, missed, '2026-12-28').current, 0);
  assert.equal(getFlameInfo(getStreaks(h, missed, '2026-12-28').current, 'day').tier, 'off');
});

test('streak: skipped and minimum days are neutral/success', () => {
  const h = habit({ startDate: '2026-12-24' });
  const entries = map({
    '2026-12-25': { status: 'done' },
    '2026-12-26': { status: 'skipped' },
    '2026-12-27': { status: 'minimum' },
    '2026-12-28': { status: 'done' },
  });
  const s = getStreaks(h, entries, '2026-12-29');
  assert.equal(s.current, 3);
  assert.equal(s.best, 3);
});

test('streak: non-scheduled weekdays and paused days do not break', () => {
  // Weekdays-only habit (Mon-Fri). Weekend 26-27 Dec 2026 is skipped naturally.
  const h = habit({
    startDate: '2026-12-21',
    schedule: { type: 'weekdays', weekdays: [1, 2, 3, 4, 5], timesPerWeek: 3, intervalDays: 2 },
    pauses: [{ from: '2026-12-29', to: null }],
  });
  const entries = map({
    '2026-12-23': { status: 'done' },
    '2026-12-24': { status: 'done' },
    '2026-12-25': { status: 'done' },
  });
  // Mon 28 missed -> viewing on Tue 29 breaks; wait, 28 is scheduled and has no entry.
  assert.equal(getStreaks(h, entries, '2026-12-29').current, 0);
  entries.set('2026-12-28', { status: 'done' });
  // Paused on 29th: pending today still keeps 4.
  assert.equal(getStreaks(h, entries, '2026-12-29').current, 4);
  // Moving to Wed 30: pause covers it, streak remains 4.
  assert.equal(getStreaks(h, entries, '2026-12-30').current, 4);
  // Best streak includes holiday gap, 2? StartDec21: 21,22 missed; 23-25 three; 28 -> fresh 4 if not paused.
  assert.equal(getStreaks(h, entries, '2026-12-28').best, 4);
});

test('streak: every-N-days schedule only counts due days', () => {
  const h = habit({
    startDate: '2026-12-01',
    schedule: { type: 'interval', weekdays: [1, 2, 3, 4, 5], timesPerWeek: 3, intervalDays: 3 },
  });
  const entries = map({
    '2026-12-01': { status: 'done' },
    '2026-12-04': { status: 'done' },
    '2026-12-07': { status: 'done' },
    // 10th missed
    '2026-12-13': { status: 'done' },
  });
  // Viewing on the 13th: new streak 1 after the miss on the 10th.
  assert.equal(getStreaks(h, entries, '2026-12-13').current, 1);
  assert.equal(getStreaks(h, entries, '2026-12-10').current, 3);
  assert.equal(getStreaks(h, entries, '2026-12-11').current, 0); // 10th missed, 11th not due
});

test('flame sizes grow from week to week and go out at zero', () => {
  assert.equal(getFlameInfo(0, 'day').tier, 'off');
  assert.equal(getFlameInfo(1, 'day').tier, 'spark');
  assert.equal(getFlameInfo(6, 'day').tier, 'spark');
  assert.equal(getFlameInfo(7, 'day').tier, 'small');
  assert.equal(getFlameInfo(13, 'day').tier, 'small');
  assert.equal(getFlameInfo(14, 'day').tier, 'medium');
  assert.equal(getFlameInfo(20, 'day').tier, 'medium');
  assert.equal(getFlameInfo(21, 'day').tier, 'big');
  assert.equal(getFlameInfo(27, 'day').tier, 'big');
  assert.equal(getFlameInfo(28, 'day').tier, 'mega');
  assert.equal(getFlameInfo(99, 'day').progress, 1);
  assert.equal(getFlameInfo(2, 'day').lit, true);
  assert.equal(getFlameInfo(0, 'day').lit, false);
  assert.equal(getFlameInfo(1, 'week').tier, 'small');
  assert.equal(getFlameInfo(2, 'week').tier, 'medium');
  assert.equal(getFlameInfo(3, 'week').tier, 'big');
  assert.equal(getFlameInfo(4, 'week').tier, 'mega');
  assert.equal(getFlameInfo(16, 'week').tier, 'mega');
  assert.equal(getFlameInfo(2, 'day').nextAt, 7);
});

test('weekly flexible habit counts quota, streaks in weeks', () => {
  const h = habit({
    id: 'w1',
    startDate: '2026-12-07', // Monday
    schedule: { type: 'timesPerWeek', weekdays: [1, 2, 3, 4, 5], timesPerWeek: 3, intervalDays: 2 },
  });
  const entries = map({
    // week 1: 3 successes
    '2026-12-07': { status: 'done' },
    '2026-12-09': { status: 'done' },
    '2026-12-11': { status: 'done' },
    // week 2: 2 successes only (missed quota)
    '2026-12-14': { status: 'done' },
    '2026-12-15': { status: 'done' },
    // week 3 (current, 21-27): 1 so far
    '2026-12-21': { status: 'done' },
  });
  assert.equal(countWeekSuccesses(h, entries, '2026-12-07'), 3);
  assert.deepEqual(getStreaks(h, entries, '2026-12-23', 1), { current: 0, best: 1, unit: 'week' });
  // Complete week 3 -> streak 1; current week isn't required to break yet.
  entries.set('2026-12-22', { status: 'done' });
  entries.set('2026-12-23', { status: 'done' });
  assert.deepEqual(getStreaks(h, entries, '2026-12-23', 1), { current: 1, best: 1, unit: 'week' });
  // Add a 4th week completed and check week streak.
  entries.set('2026-12-28', { status: 'done' });
  entries.set('2026-12-29', { status: 'done' });
  entries.set('2026-12-30', { status: 'done' });
  assert.equal(getStreaks(h, entries, '2026-12-30', 1).current, 2);
});

test('today summary excludes skipped from denominator, hides paused, tracks rest', () => {
  const habits = [
    habit({ id: 'a', name: 'Read', order: 0 }),
    habit({ id: 'b', name: 'Water', order: 1, type: 'count', target: 8, unit: 'glasses' }),
    habit({ id: 'c', name: 'No sugar', order: 2, schedule: { type: 'weekdays', weekdays: [1, 3, 5], timesPerWeek: 3, intervalDays: 2 } }),
    habit({ id: 'd', name: 'Paused', order: 3, pauses: [{ from: '2026-12-20', to: null }] }),
  ];
  const index = new Map([
    ['a', map({ '2026-12-29': { status: 'done' } })],
    ['b', map({ '2026-12-29': { status: null, value: 4 } })],
  ]);
  // 2026-12-29 is Tuesday: weekday-scheduled c (Mon/Wed/Fri) rests; d paused.
  const summary = getTodaySummary(habits, index, '2026-12-29', 1);
  assert.equal(summary.total, 2);
  assert.equal(summary.completed, 1);
  assert.equal(summary.due.map((d) => d.habit.id).sort().join(), 'a,b');
  assert.equal(summary.rest.length, 1);
  assert.equal(summary.rest[0].habit.id, 'c');
  assert.equal(summary.rest[0].reason, 'not_scheduled');

  // Skip b -> denominator drops to 1.
  index.get('b').set('2026-12-29', { status: 'skipped' });
  const afterSkip = getTodaySummary(habits, index, '2026-12-29', 1);
  assert.equal(afterSkip.total, 1);
  assert.equal(afterSkip.completed, 1);
  assert.equal(afterSkip.rest.find((r) => r.habit.id === 'b').reason, 'skipped');
  assert.equal(afterSkip.pct, 1);
});

test('today summary weekly flexible habit appears until quota met', () => {
  const h = habit({
    id: 'w',
    name: 'Gym',
    schedule: { type: 'timesPerWeek', weekdays: [1, 2, 3, 4, 5], timesPerWeek: 2, intervalDays: 2 },
    startDate: '2026-12-21',
  });
  const index = new Map([['w', map({
    '2026-12-21': { status: 'done' },
    '2026-12-22': { status: 'done' },
  })]]);
  const summary = getTodaySummary([h], index, '2026-12-23', 1);
  assert.equal(summary.due.length, 0);
  assert.equal(summary.rest[0].reason, 'weekly_met');
});

test('consistency ignores future days and pending today, handles skips', () => {
  const h = habit({ startDate: '2026-12-01' });
  const entries = map({
    '2026-12-27': { status: 'done' },
    '2026-12-28': { status: 'skipped' },
  });
  // Month-to-date on 29th: scheduled elapsed = 1..28 (28 days), skip removes 28th,
  // 1-26 missed, 27 done -> due 27, success 1. Pending 29th excluded.
  const c = getHabitConsistency(h, '2026-12-01', '2026-12-31', entries, '2026-12-29', 1);
  assert.equal(c.due, 27);
  assert.equal(c.success, 1);
  assert.equal(c.skipped, 1);
  // Future end clamps to today; tomorrow unlogged is not counted as missed yet.
  assert.equal(c.due, 27);
  // Marking today done adds it.
  entries.set('2026-12-29', { status: 'minimum' });
  const c2 = getHabitConsistency(h, '2026-12-01', '2026-12-31', entries, '2026-12-29', 1);
  assert.equal(c2.due, 28);
  assert.equal(c2.success, 2);
});

test('best flame habit picks highest tier and hero goes off when streak breaks', () => {
  const h1 = habit({ id: 'h1', name: 'Walk', order: 0, startDate: '2026-12-20' });
  const h2 = habit({ id: 'h2', name: 'Read', order: 1, startDate: '2026-12-20' });
  const index = new Map([
    ['h1', map({
      '2026-12-26': { status: 'done' }, '2026-12-27': { status: 'done' },
      '2026-12-28': { status: 'done' }, '2026-12-29': { status: 'done' },
    })],
    ['h2', map({
      '2026-12-27': { status: 'done' }, '2026-12-28': { status: 'done' }, '2026-12-29': { status: 'done' },
    })],
  ]);
  const best = getBestFlameHabit([h1, h2], index, '2026-12-29', 1);
  assert.equal(best.habit.id, 'h1');
  assert.equal(best.flame.tier, 'spark'); // 4 day streak
  // If h1 misses the 29th and we view on the 30th, h1 is out; h2 now leads.
  index.get('h1').delete('2026-12-29');
  const next = getBestFlameHabit([h1, h2], index, '2026-12-30', 1);
  assert.equal(next.habit.id, 'h2');
  assert.equal(next.streaks.current, 3);
  // Remove h2 too -> no lit streaks, flame is out.
  index.set('h2', new Map());
  const off = getBestFlameHabit([h1, h2], index, '2026-12-30', 1);
  assert.equal(off.flame.tier, 'off');
});

test('day aggregate & heatmaps produce expected kinds', () => {
  const habits = [habit({ id: 'a', startDate: '2026-12-27' })];
  const index = new Map([['a', map({
    '2026-12-28': { status: 'done' },
    '2026-12-29': { status: 'minimum' },
  })]]);
  const aggToday = getDayAggregate('2026-12-29', habits, index, '2026-12-29');
  assert.equal(aggToday.due, 1);
  assert.equal(aggToday.success, 1);
  assert.equal(getDayAggregate('2026-12-30', habits, index, '2026-12-29').future, true);
  const hm = getHabitHeatmap(habits[0], index.get('a'), '2026-12-29', 1, 5);
  const flat = hm.columns.flat();
  assert.equal(flat.find((c) => c.date === '2026-12-28').kind, 'done');
  assert.equal(flat.find((c) => c.date === '2026-12-29').kind, 'minimum');
  assert.equal(flat.find((c) => c.date === '2026-12-30').kind, 'future');
  const aggHm = getAggregateHeatmap(habits, index, '2026-12-29', 1, 5);
  const flat2 = aggHm.columns.flat();
  assert.equal(flat2.find((c) => c.date === '2026-12-28').kind, 'full');
  assert.equal(flat2.find((c) => c.date === '2026-12-29').kind, 'full');
});

test('weekly review & trend provide readable summaries', () => {
  const habits = [habit({ id: 'a', name: 'Read', startDate: '2026-12-21' })];
  const index = new Map([['a', map({
    '2026-12-28': { status: 'done' }, '2026-12-29': { status: 'done' },
  })]]);
  const review = getWeeklyReview(habits, index, '2026-12-29', 1);
  assert.equal(review.success, 2);
  assert.match(review.summary, /2 of 2/);
  assert.match(review.details.join(' '), /Read led the way/);
  const trend = getWeeklyTrend(habits, index, '2026-12-29', 1, 4);
  assert.equal(trend.length, 4);
  assert.equal(trend[3].isCurrent, true);
  assert.equal(trend[3].success, 2);
  const pattern = getWeekdayPattern(habits, index, '2026-12-29', 14);
  assert.equal(pattern[1].due, 2); // Mondays 21st (missed) and 28th (done)
  assert.equal(pattern[1].success, 1);
});
