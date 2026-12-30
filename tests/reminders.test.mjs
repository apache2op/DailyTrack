import test from 'node:test';
import assert from 'node:assert/strict';

import { buildHabitICS } from '../js/features/reminders.js';

function habit(overrides = {}) {
  return {
    id: 'h1',
    name: 'Read, 10 pages; daily',
    type: 'check',
    target: 1,
    unit: '',
    startDate: '2026-12-01',
    schedule: { type: 'daily', weekdays: [1, 2, 3, 4, 5], timesPerWeek: 3, intervalDays: 2 },
    reminder: { enabled: true, time: '09:30' },
    pauses: [],
    ...overrides,
  };
}

test('ics: daily habit produces a valid recurring event with escaped summary', () => {
  const now = new Date(2026, 11, 29, 8, 0, 0); // before reminder time
  const ics = buildHabitICS(habit(), now);
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.includes('END:VCALENDAR\r\n'));
  assert.ok(ics.includes('RRULE:FREQ=DAILY\r\n'));
  assert.ok(ics.includes('DTSTART:20261229T093000\r\n'));
  assert.ok(ics.includes('SUMMARY:DailyTrack · Read\\, 10 pages\\; daily\r\n'));
  assert.ok(ics.includes('BEGIN:VALARM\r\n'));
  assert.ok(!ics.includes('\n\n'));
});

test('ics: weekday, interval and weekly-flexible schedules', () => {
  const now = new Date(2026, 11, 29, 8, 0, 0);
  const weekdays = buildHabitICS(habit({
    schedule: { type: 'weekdays', weekdays: [1, 3, 5], timesPerWeek: 3, intervalDays: 2 },
  }), now);
  assert.ok(weekdays.includes('RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR\r\n'));
  // 2026-12-29 is Tuesday; next Mon/Wed/Fri occurrence is Wed 30 Dec.
  assert.ok(weekdays.includes('DTSTART:20261230T093000\r\n'));

  const interval = buildHabitICS(habit({
    startDate: '2026-12-27',
    schedule: { type: 'interval', weekdays: [1, 2, 3, 4, 5], timesPerWeek: 3, intervalDays: 3 },
  }), now);
  assert.ok(interval.includes('RRULE:FREQ=DAILY;INTERVAL=3\r\n'));
  // Due dates from Dec 27 every 3 days: Dec 27, Dec 30 -> next is Dec 30.
  assert.ok(interval.includes('DTSTART:20261230T093000\r\n'));

  assert.equal(buildHabitICS(habit({
    schedule: { type: 'timesPerWeek', weekdays: [1, 2, 3, 4, 5], timesPerWeek: 3, intervalDays: 2 },
  }), now), null);
});

test('ics: past reminder time rolls start to the next due day', () => {
  const now = new Date(2026, 11, 29, 10, 0, 0); // after 09:30
  const ics = buildHabitICS(habit(), now);
  assert.ok(ics.includes('DTSTART:20261230T093000\r\n'));
});
