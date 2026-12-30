// Build export files from local data. Kept pure so the format can be tested.
import { todayISO } from '../core/dates.js';

export function escapeCSV(value) {
  const text = value == null ? '' : String(value);
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function buildCSV({ habits = [], entriesByHabit, journal = new Map() } = {}) {
  const header = ['Date', 'Type', 'Habit', 'Status', 'Value', 'Target', 'Unit', 'Note', 'Mood', 'Energy'];
  const rows = [header];
  const sortedHabits = [...habits].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  for (const habit of sortedHabits) {
    const entries = entriesByHabit?.get(habit.id) || new Map();
    const list = [...entries.values()].sort((a, b) => String(a.date).localeCompare(String(b.date)));
    for (const entry of list) {
      if (!entry.status && !(entry.note && entry.note.trim())) continue;
      rows.push([
        entry.date,
        'Habit',
        habit.name,
        entry.status || 'not done',
        entry.value ?? '',
        habit.target ?? 1,
        habit.unit || '',
        entry.note || '',
        '',
        '',
      ]);
    }
  }

  const journalList = [...(journal?.values?.() || [])].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  for (const note of journalList) {
    if (!(note.text && note.text.trim()) && !note.mood && !note.energy) continue;
    rows.push([
      note.date,
      'Reflection',
      '',
      '',
      '',
      '',
      '',
      note.text || '',
      note.mood ?? '',
      note.energy ?? '',
    ]);
  }

  return `\uFEFF${rows.map((row) => row.map(escapeCSV).join(',')).join('\r\n')}\r\n`;
}

export function csvFilename(today = todayISO()) {
  return `dailytrack-export-${today}.csv`;
}

export function jsonFilename(today = todayISO()) {
  return `dailytrack-backup-${today}.json`;
}
