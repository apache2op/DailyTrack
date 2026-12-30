import test from 'node:test';
import assert from 'node:assert/strict';

import {
  addDays, startOfWeek, getWeekDates, diffDays, weekdayOf, monthMatrix,
  formatWeekRange, formatClock, timeToMinutes, minutesToTime, isValidISODate,
} from '../js/core/dates.js';

test('dates: local ISO arithmetic crosses month and year boundaries', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(addDays('2028-03-01', -1), '2028-02-29');
  assert.equal(diffDays('2026-12-28', '2027-01-03'), 6);
  assert.equal(diffDays('2027-01-03', '2026-12-28'), -6);
});

test('dates: week starts Monday or Sunday based on setting', () => {
  // 2026-12-29 is a Tuesday
  assert.equal(weekdayOf('2026-12-29'), 2);
  assert.equal(startOfWeek('2026-12-29', 1), '2026-12-28');
  assert.equal(startOfWeek('2026-12-29', 0), '2026-12-27');
  assert.deepEqual(getWeekDates('2026-12-29', 1), [
    '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03',
  ]);
  assert.equal(formatWeekRange('2026-12-29', 1), '28 Dec 2026 – 3 Jan 2027');
  assert.equal(formatWeekRange('2026-12-02', 1), '30 Nov – 6 Dec');
});

test('dates: month matrix aligns weekday and handles leap years', () => {
  const dec = monthMatrix(2026, 11, 1);
  assert.equal(dec[0][0], null);
  assert.equal(dec[0][1], '2026-12-01'); // Tuesday in a Monday-start grid
  const feb = monthMatrix(2028, 1, 1);
  assert.equal(feb.flat().filter(Boolean).length, 29);
  assert.equal(isValidISODate('2026-02-29'), false);
  assert.equal(isValidISODate('2028-02-29'), true);
});

test('dates: clock formatting uses 24-hour hh:mm:ss', () => {
  assert.equal(formatClock(new Date(2026, 11, 29, 0, 5, 9)), '00:05:09');
  assert.equal(formatClock(new Date(2026, 11, 29, 19, 4, 26)), '19:04:26');
  assert.equal(formatClock(new Date(2026, 11, 29, 19, 4, 26), '12'), '07:04:26 PM');
  assert.equal(formatClock(new Date(2026, 11, 29, 0, 5, 9), '12'), '12:05:09 AM');
  assert.equal(formatClock(new Date(2026, 11, 29, 12, 0, 0), '12'), '12:00:00 PM');
});

test('dates: time helpers', () => {
  assert.equal(timeToMinutes('08:30'), 510);
  assert.equal(minutesToTime(510), '08:30');
  assert.equal(timeToMinutes('bad'), null);
});
