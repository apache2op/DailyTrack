import test from 'node:test';
import assert from 'node:assert/strict';

import { migrateV2Habits, sanitizeImportedData, normalizeHabitFields } from '../js/data/store.js';
import { buildCSV, escapeCSV } from '../js/data/exporters.js';

test('v2 migration converts month arrays and notes, preserving history', () => {
  const raw = [
    {
      name: 'Read',
      color: '#f6c453',
      data: {
        '2026-10': [true, false, true],
        '2026-11': [true, true, false],
      },
      logs: {
        '2026-11': ['', 'Finished chapter 2, "The beginning"', 'A note without a check'],
      },
    },
    { name: 'No logs', color: '#123456', data: { '2026-12': [true] } },
  ];
  const result = migrateV2Habits(raw, { today: '2026-12-29', theme: 'dark', now: '2026-12-29T10:00:00.000Z' });
  assert.equal(result.habits.length, 2);
  assert.equal(result.settings.onboardingDone, true);
  assert.equal(result.settings.theme, 'dark');
  assert.equal(result.habits[0].color, '#F6C453');
  assert.equal(result.habits[0].icon, 'book');
  assert.equal(result.habits[0].type, 'check');
  assert.equal(result.habits[0].startDate, '2026-11-01');
  assert.equal(result.entries.length, 5); // 4 checked + 1 note-only
  const note = result.entries.find((e) => e.status === null);
  assert.equal(note.date, '2026-12-03');
  assert.equal(note.note, 'A note without a check');
  const checkedWithNote = result.entries.find((e) => e.date === '2026-12-02');
  assert.equal(checkedWithNote.status, 'done');
  assert.equal(checkedWithNote.note, 'Finished chapter 2, "The beginning"');
  // '2026-10' in v2 means November (0-based months).
  assert.equal(result.entries[0].date, '2026-11-01');
  assert.equal(result.stats.entries, 5);
});

test('v2 migration tolerates empty/malformed data without throwing', () => {
  assert.deepEqual(migrateV2Habits([], { today: '2026-12-29' }).habits, []);
  assert.deepEqual(migrateV2Habits(null, { today: '2026-12-29' }).entries, []);
  const weird = migrateV2Habits([{ name: '', data: { '2026-13': [true], bad: [] }, logs: null }], { today: '2026-12-29' });
  assert.equal(weird.habits.length, 1);
  assert.match(weird.habits[0].name, /Habit 1/);
  assert.equal(weird.entries.length, 0);
});

test('habit field normalization clamps targets, minimums and schedules', () => {
  const h = normalizeHabitFields({
    name: '  Drink   water ',
    type: 'count',
    target: -5,
    unit: ' glasses ',
    minimum: 99,
    icon: 'drop',
    color: '#2b86a3',
    schedule: { type: 'weekdays', weekdays: [1, 3, 3, 9] },
  });
  assert.equal(h.name, 'Drink water');
  assert.equal(h.target, 1);
  assert.equal(h.minimum, 1);
  assert.equal(h.unit, 'glasses');
  assert.equal(h.color, '#2B86A3');
  assert.deepEqual(h.schedule.weekdays, [1, 3]);
  const check = normalizeHabitFields({ name: 'Read', type: 'check', target: 9, unit: 'pages', minimum: 0 });
  assert.equal(check.target, 1);
  assert.equal(check.unit, '');
  assert.equal(check.minimum, 1);
  assert.throws(() => normalizeHabitFields({ name: '   ' }), /name/i);
});

test('import sanitizer keeps valid data, drops orphans/future/malformed and prevents duplicate ids', () => {
  const backup = {
    app: 'DailyTrack',
    habits: [
      { id: 'a', name: 'Read', type: 'check', startDate: '2026-12-01', order: 0 },
      { id: 'a', name: 'Walk', type: 'check', startDate: '2026-12-01', order: 1 },
      { name: '', type: 'check' }, // dropped
    ],
    entries: [
      { habitId: 'a', date: '2026-12-28', status: 'done', value: 1, note: '' },
      { habitId: 'a', date: '2026-12-29', status: 'bogus', value: 2, note: 'note only' },
      { habitId: 'a', date: '2026-12-30', status: 'done' }, // future -> dropped
      { habitId: 'ghost', date: '2026-12-28', status: 'done' }, // orphan -> dropped
      { habitId: 'a', date: '2026-12-27', status: 'skipped', value: 5 },
    ],
    journal: [
      { date: '2026-12-29', text: 'Good day', mood: 4, energy: 3 },
      { date: '2026-12-30', text: 'future' },
      { date: 'bad', text: 'nope' },
    ],
    settings: { name: 'Maya', theme: 'dark', weekStart: 0, onboardingDone: false },
  };
  const clean = sanitizeImportedData(backup, { today: '2026-12-29', now: '2026-12-29T10:00:00.000Z' });
  assert.equal(clean.habits.length, 2);
  assert.notEqual(clean.habits[0].id, clean.habits[1].id);
  assert.equal(clean.entries.length, 3);
  const noteOnly = clean.entries.find((e) => e.note === 'note only');
  assert.equal(noteOnly.status, null);
  assert.equal(noteOnly.value, 2);
  const skipped = clean.entries.find((e) => e.status === 'skipped');
  assert.equal(skipped.value, 0);
  assert.equal(clean.journal.length, 1);
  assert.deepEqual(clean.settings.name, 'Maya');
  assert.equal(clean.settings.theme, 'dark');
  assert.equal(clean.settings.weekStart, 0);
  assert.equal(clean.settings.onboardingDone, true);
  assert.throws(() => sanitizeImportedData({ nope: true }), /backup/i);
});

test('CSV export escapes commas, quotes, newlines and includes journal rows', () => {
  assert.equal(escapeCSV('plain'), 'plain');
  assert.equal(escapeCSV('a, b'), '"a, b"');
  assert.equal(escapeCSV('say "hi"'), '"say ""hi"""');
  assert.equal(escapeCSV('line1\nline2'), '"line1\nline2"');
  const habits = [
    { id: 'h1', name: 'Read, "daily"', target: 1, unit: '', order: 0 },
  ];
  const entries = new Map([
    ['h1', new Map([
      ['2026-12-29', { date: '2026-12-29', status: 'done', value: 1, note: 'Line one\nLine two' }],
    ])],
  ]);
  const journal = new Map([
    ['2026-12-29', { date: '2026-12-29', text: 'Felt, good', mood: 4, energy: 3 }],
  ]);
  const csv = buildCSV({ habits, entriesByHabit: entries, journal });
  assert.ok(csv.startsWith('\uFEFFDate,Type,Habit,Status,Value,Target,Unit,Note,Mood,Energy\r\n'));
  assert.ok(csv.includes('2026-12-29,Habit,"Read, ""daily""",done,1,1,,"Line one\nLine two",,'));
  assert.ok(csv.includes('2026-12-29,Reflection,,,,,,"Felt, good",4,3'));
});

test('CSV reflection row with comma is quoted', () => {
  const csv = buildCSV({
    habits: [],
    entriesByHabit: new Map(),
    journal: new Map([['2026-12-29', { date: '2026-12-29', text: 'Felt, good', mood: 4, energy: 3 }]]),
  });
  assert.ok(csv.includes('"Felt, good"'));
});
