// Local-first data store: IndexedDB persistence, v2 migration, CRUD + undo snapshots.
import * as db from './db.js';
import {
  todayISO, nowISO, toISO, daysInMonth, isValidISODate, normalizeTime, addDays,
} from '../core/dates.js';
import {
  DEFAULT_COLOR, DEFAULT_ICON, ICON_IDS, TIME_GROUP_IDS, getTemplate, guessIconForName,
} from '../core/templates.js';
import { normalizeSchedule, isPausedOn } from '../core/schedule.js';
import { isSuccess } from '../core/stats.js';
import { buildCSV, csvFilename, jsonFilename } from './exporters.js';
import { deepClone, isHexColor, roundTo, sortByOrder, uid } from '../core/util.js';
import { normalizeCustomTheme, normalizeThemeName } from '../ui/theme.js';
import {
  DEFAULT_LIGHT_THEME, DEFAULT_DARK_THEME, isThemeName,
} from '../ui/themes.js';

export const SCHEMA_VERSION = 3;
export const DEFAULT_SETTINGS = Object.freeze({
  name: '',
  theme: DEFAULT_DARK_THEME,
  autoSwitchTheme: false,
  themeLight: DEFAULT_LIGHT_THEME,
  themeDark: DEFAULT_DARK_THEME,
  customTheme: null,
  favThemes: [],
  weekStart: 1,
  clockFormat: '24',
  onboardingDone: false,
  notificationsEnabled: false,
  createdAt: null,
});
const META_SETTINGS = 'settings';

function safeStorageGet(key) {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function safeStorageSet(key, value) {
  try {
    globalThis.localStorage?.setItem(key, value);
  } catch {
    // Private mode or storage blocked, the app still works with IndexedDB.
  }
}

function cleanThemeList(list) {
  if (!Array.isArray(list)) return [];
  return [...new Set(list.filter(isThemeName))].slice(0, 80);
}

function normalizeWeekStart(value) {
  return Number(value) === 0 ? 0 : 1;
}

function normalizeClockFormat(value) {
  return String(value) === '12' ? '12' : '24';
}

function cleanText(value, max = 200) {
  return String(value ?? '').trim().replace(/\s+/g, ' ').slice(0, max);
}

export function normalizeReminder(input, existing = null) {
  const base = existing && typeof existing === 'object' ? existing : {};
  const src = input && typeof input === 'object' ? input : base;
  return {
    enabled: !!src.enabled,
    time: normalizeTime(src.time, base.time || '09:00'),
  };
}

// Normalize the editable fields of a habit.
export function normalizeHabitFields(input, existing = null) {
  const src = input || {};
  const base = existing || {};
  const name = cleanText(src.name ?? base.name, 60);
  if (!name) throw new Error('Give your habit a name.');

  const allowedTypes = ['check', 'count', 'duration'];
  const type = allowedTypes.includes(src.type) ? src.type : (allowedTypes.includes(base.type) ? base.type : 'check');

  let target = type === 'check' ? 1 : Number(src.target ?? base.target ?? 1);
  if (!Number.isFinite(target) || target <= 0) target = 1;
  target = roundTo(Math.min(100000, target), 2);

  let unit = '';
  if (type === 'duration') unit = 'min';
  else if (type === 'count') unit = cleanText(src.unit ?? base.unit, 20);

  let minimum = 0;
  if (type === 'check') minimum = 1;
  else {
    minimum = Number(src.minimum ?? base.minimum ?? 0);
    if (!Number.isFinite(minimum) || minimum < 0) minimum = 0;
    minimum = Math.min(target, roundTo(minimum, 2));
  }

  const color = isHexColor(src.color)
    ? src.color.toUpperCase()
    : (isHexColor(base.color) ? base.color.toUpperCase() : DEFAULT_COLOR);
  const icon = ICON_IDS.includes(src.icon) ? src.icon : (ICON_IDS.includes(base.icon) ? base.icon : DEFAULT_ICON);
  const schedule = normalizeSchedule(src.schedule ?? base.schedule ?? {});
  const timeOfDay = TIME_GROUP_IDS.includes(src.timeOfDay)
    ? src.timeOfDay
    : (TIME_GROUP_IDS.includes(base.timeOfDay) ? base.timeOfDay : 'anytime');
  const reminder = normalizeReminder(src.reminder, base.reminder);

  return { name, icon, color, type, target, unit, minimum, schedule, timeOfDay, reminder };
}

export function sanitizeSettings(raw, now = nowISO()) {
  const s = { ...DEFAULT_SETTINGS, createdAt: now };
  if (!raw || typeof raw !== 'object') return s;
  if (typeof raw.name === 'string') s.name = raw.name.trim().slice(0, 40);
  const legacySystem = raw.theme === 'system';
  s.theme = normalizeThemeName(raw.theme);
  s.autoSwitchTheme = 'autoSwitchTheme' in raw ? !!raw.autoSwitchTheme : legacySystem;
  s.themeLight = isThemeName(raw.themeLight) ? raw.themeLight : DEFAULT_LIGHT_THEME;
  s.themeDark = isThemeName(raw.themeDark) ? raw.themeDark : DEFAULT_DARK_THEME;
  s.customTheme = normalizeCustomTheme(raw.customTheme, s.theme);
  s.favThemes = cleanThemeList(raw.favThemes);
  s.weekStart = normalizeWeekStart(raw.weekStart);
  s.clockFormat = normalizeClockFormat(raw.clockFormat);
  s.notificationsEnabled = !!raw.notificationsEnabled;
  s.onboardingDone = !!raw.onboardingDone;
  if (typeof raw.createdAt === 'string' && raw.createdAt) s.createdAt = raw.createdAt;
  return s;
}

// Convert legacy v2 localStorage habits into v3 records.
// v2 shape: { name, color, data: { 'YYYY-M': [bool...] }, logs: { 'YYYY-M': [string|false...] } }
export function migrateV2Habits(rawHabits, { today = todayISO(), theme = null, now = nowISO() } = {}) {
  const list = Array.isArray(rawHabits) ? rawHabits : [];
  const habits = [];
  const entries = [];

  list.forEach((raw, index) => {
    if (!raw || typeof raw !== 'object') return;
    const name = cleanText(raw.name, 60) || `Habit ${index + 1}`;
    const id = uid();
    const data = raw.data && typeof raw.data === 'object' ? raw.data : {};
    const logs = raw.logs && typeof raw.logs === 'object' ? raw.logs : {};
    const keys = [...new Set([...Object.keys(data), ...Object.keys(logs)])];
    let earliest = null;

    for (const key of keys) {
      const match = /^(\d{4})-(\d{1,2})$/.exec(key);
      if (!match) continue;
      const year = Number(match[1]);
      const monthIndex = Number(match[2]);
      if (year < 2000 || year > 2200 || monthIndex < 0 || monthIndex > 11) continue;
      const dim = daysInMonth(year, monthIndex);
      const dataArr = Array.isArray(data[key]) ? data[key] : [];
      const logArr = Array.isArray(logs[key]) ? logs[key] : [];
      for (let i = 0; i < dim; i += 1) {
        const done = !!dataArr[i];
        const rawLog = logArr[i];
        let note = '';
        if (typeof rawLog === 'string') note = rawLog.trim();
        else if (rawLog && rawLog !== true && rawLog !== false) note = String(rawLog).trim();
        if (!done && !note) continue;
        const date = toISO(new Date(year, monthIndex, i + 1, 12));
        if (date > today) continue;
        if (!earliest || date < earliest) earliest = date;
        entries.push({
          habitId: id,
          date,
          status: done ? 'done' : null,
          value: done ? 1 : 0,
          note,
          createdAt: now,
          updatedAt: now,
          late: false,
          migrated: true,
        });
      }
    }

    const baseColor = isHexColor(raw.color) ? raw.color.toUpperCase() : DEFAULT_COLOR;
    habits.push({
      id,
      name,
      icon: guessIconForName(name),
      color: baseColor,
      type: 'check',
      target: 1,
      unit: '',
      minimum: 1,
      schedule: normalizeSchedule({ type: 'daily' }),
      timeOfDay: 'anytime',
      reminder: { enabled: false, time: '09:00' },
      startDate: earliest || today,
      pauses: [],
      archivedAt: null,
      order: index,
      createdAt: now,
      updatedAt: now,
      migratedFromV2: true,
    });
  });

  const settings = sanitizeSettings({
    ...DEFAULT_SETTINGS,
    theme: theme === 'light' ? DEFAULT_LIGHT_THEME : (theme === 'system' ? DEFAULT_DARK_THEME : (theme || DEFAULT_DARK_THEME)),
    autoSwitchTheme: theme === 'system',
    onboardingDone: true,
    createdAt: now,
  }, now);

  return {
    habits,
    entries,
    settings,
    stats: { habits: habits.length, entries: entries.length },
  };
}

export function sanitizeImportedData(obj, { now = nowISO(), today = todayISO() } = {}) {
  if (!obj || typeof obj !== 'object' || !Array.isArray(obj.habits)) {
    throw new Error('This does not look like a DailyTrack backup file.');
  }
  if (obj.app && obj.app !== 'DailyTrack') {
    throw new Error('This backup was not created by DailyTrack.');
  }

  const habits = [];
  const seenIds = new Set();
  obj.habits.forEach((raw, index) => {
    if (!raw || typeof raw !== 'object') return;
    let fields;
    try {
      fields = normalizeHabitFields(raw);
    } catch {
      return;
    }
    let id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : uid();
    if (seenIds.has(id)) id = uid();
    seenIds.add(id);

    const pauses = [];
    if (Array.isArray(raw.pauses)) {
      for (const p of raw.pauses) {
        if (!p || !isValidISODate(p.from)) continue;
        const to = isValidISODate(p.to) ? p.to : null;
        if (to && to < p.from) continue;
        pauses.push({ from: p.from, to });
      }
    }
    pauses.sort((a, b) => a.from.localeCompare(b.from));
    const startDate = isValidISODate(raw.startDate) && raw.startDate <= today ? raw.startDate : today;
    const createdAt = typeof raw.createdAt === 'string' && raw.createdAt ? raw.createdAt : now;
    const updatedAt = typeof raw.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt : createdAt;
    habits.push({
      id,
      ...fields,
      startDate,
      pauses,
      archivedAt: typeof raw.archivedAt === 'string' && raw.archivedAt ? raw.archivedAt : null,
      order: Number.isFinite(Number(raw.order)) ? Number(raw.order) : index,
      createdAt,
      updatedAt,
    });
  });

  const habitIds = new Set(habits.map((h) => h.id));
  const entryMap = new Map();
  if (Array.isArray(obj.entries)) {
    for (const raw of obj.entries) {
      if (!raw || typeof raw !== 'object') continue;
      if (!habitIds.has(raw.habitId) || !isValidISODate(raw.date) || raw.date > today) continue;
      const status = ['done', 'minimum', 'skipped'].includes(raw.status) ? raw.status : null;
      const note = typeof raw.note === 'string' ? raw.note.replace(/\s+$/, '') : '';
      let value = Number(raw.value);
      if (!Number.isFinite(value) || value < 0) value = 0;
      if (status === 'skipped') value = 0;
      if (!status && !note.trim() && value <= 0) continue;
      const createdAt = typeof raw.createdAt === 'string' && raw.createdAt ? raw.createdAt : now;
      const updatedAt = typeof raw.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt : createdAt;
      const key = `${raw.habitId}|${raw.date}`;
      entryMap.set(key, {
        habitId: raw.habitId,
        date: raw.date,
        status,
        value: roundTo(value, 2),
        note,
        createdAt,
        updatedAt,
        late: !!raw.late,
      });
    }
  }

  const journalMap = new Map();
  if (Array.isArray(obj.journal)) {
    for (const raw of obj.journal) {
      if (!raw || typeof raw !== 'object' || !isValidISODate(raw.date) || raw.date > today) continue;
      const text = typeof raw.text === 'string' ? raw.text.replace(/\s+$/, '') : '';
      const mood = [1, 2, 3, 4, 5].includes(Number(raw.mood)) ? Number(raw.mood) : null;
      const energy = [1, 2, 3, 4, 5].includes(Number(raw.energy)) ? Number(raw.energy) : null;
      if (!text.trim() && !mood && !energy) continue;
      const createdAt = typeof raw.createdAt === 'string' && raw.createdAt ? raw.createdAt : now;
      const updatedAt = typeof raw.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt : createdAt;
      journalMap.set(raw.date, { date: raw.date, text, mood, energy, createdAt, updatedAt });
    }
  }

  const settings = sanitizeSettings(obj.settings, now);
  settings.onboardingDone = true;

  return {
    habits,
    entries: [...entryMap.values()].sort((a, b) => a.date.localeCompare(b.date)),
    journal: [...journalMap.values()].sort((a, b) => a.date.localeCompare(b.date)),
    settings,
  };
}

function metaRows(meta) {
  return Object.entries(meta)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => ({ key, value }));
}

export class Store {
  constructor() {
    this.state = {
      habits: [],
      entries: new Map(),
      journal: new Map(),
      settings: { ...DEFAULT_SETTINGS },
      ready: false,
    };
    this.listeners = new Set();
    this.migrationInfo = null;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    for (const fn of [...this.listeners]) {
      try {
        fn(this.state);
      } catch (err) {
        console.error('DailyTrack store listener failed', err);
      }
    }
  }

  async init() {
    await db.openDB();
    const [habitRows, entryRows, journalRows, metaRowList] = await Promise.all([
      db.getAll('habits'),
      db.getAll('entries'),
      db.getAll('journal'),
      db.getAll('meta'),
    ]);
    let meta = Object.fromEntries(metaRowList.map((r) => [r.key, r.value]));
    let habits = habitRows;
    let entriesArr = entryRows;
    let journalArr = journalRows;
    let settings = null;
    let migrationInfo = null;

    if (meta.schemaVersion === SCHEMA_VERSION && meta[META_SETTINGS]) {
      settings = sanitizeSettings(meta[META_SETTINGS]);
      // Keep updated/normalized settings in memory only; saved on next settings change.
    } else {
      const rawV2 = safeStorageGet('habits');
      if (rawV2) {
        try {
          const parsed = JSON.parse(rawV2);
          const legacyTheme = safeStorageGet('theme');
          const migrated = migrateV2Habits(parsed, { today: todayISO(), theme: legacyTheme, now: nowISO() });
          habits = migrated.habits;
          entriesArr = migrated.entries;
          journalArr = [];
          settings = migrated.settings;
          meta = {
            schemaVersion: SCHEMA_VERSION,
            [META_SETTINGS]: settings,
            v2Backup: rawV2,
            migratedAt: nowISO(),
          };
          migrationInfo = { migrated: true, ...migrated.stats, rawSize: rawV2.length };
          safeStorageSet('dt.v2migrated', '1');
        } catch (err) {
          console.warn('DailyTrack v2 migration failed', err);
          habits = [];
          entriesArr = [];
          journalArr = [];
          settings = { ...DEFAULT_SETTINGS, createdAt: nowISO() };
          meta = {
            schemaVersion: SCHEMA_VERSION,
            [META_SETTINGS]: settings,
            v2Backup: rawV2,
            migrationError: String(err?.message || err),
          };
          migrationInfo = { migrated: false, error: String(err?.message || err) };
        }
      } else {
        habits = [];
        entriesArr = [];
        journalArr = [];
        settings = { ...DEFAULT_SETTINGS, createdAt: nowISO() };
        meta = { schemaVersion: SCHEMA_VERSION, [META_SETTINGS]: settings };
      }
      await db.replaceAll({
        habits,
        entries: entriesArr,
        journal: journalArr,
        meta: metaRows(meta),
      });
    }

    const entries = new Map();
    for (const entry of entriesArr) {
      if (!entry || !entry.habitId || !isValidISODate(entry.date)) continue;
      let map = entries.get(entry.habitId);
      if (!map) {
        map = new Map();
        entries.set(entry.habitId, map);
      }
      map.set(entry.date, entry);
    }
    const journal = new Map();
    for (const note of journalArr) {
      if (note && isValidISODate(note.date)) journal.set(note.date, note);
    }
    const normalizedHabits = (habits || [])
      .filter((h) => h && h.id)
      .map((h, index) => ({
        ...h,
        order: Number.isFinite(Number(h.order)) ? Number(h.order) : index,
        pauses: Array.isArray(h.pauses) ? h.pauses : [],
        reminder: normalizeReminder(h.reminder),
        archivedAt: h.archivedAt || null,
        startDate: isValidISODate(h.startDate) ? h.startDate : todayISO(),
      }));

    this.state = {
      habits: normalizedHabits,
      entries,
      journal,
      settings: sanitizeSettings(settings),
      ready: true,
    };
    this.migrationInfo = migrationInfo;
    this.emit();
  }

  // Read helpers

  getHabit(id) {
    return this.state.habits.find((h) => h.id === id) || null;
  }

  getEntry(habitId, date) {
    return this.state.entries.get(habitId)?.get(date) || null;
  }

  entriesFor(habitId) {
    return this.state.entries.get(habitId) || new Map();
  }

  getJournal(date) {
    return this.state.journal.get(date) || null;
  }

  activeHabits() {
    return sortByOrder(this.state.habits.filter((h) => !h.archivedAt));
  }

  archivedHabits() {
    return sortByOrder(this.state.habits.filter((h) => !!h.archivedAt));
  }

  statsSummary() {
    let entryCount = 0;
    let habitsWithEntries = 0;
    for (const map of this.state.entries.values()) {
      entryCount += map.size;
      if (map.size > 0) habitsWithEntries += 1;
    }
    return {
      habits: this.state.habits.length,
      activeHabits: this.activeHabits().length,
      archivedHabits: this.archivedHabits().length,
      entries: entryCount,
      journal: this.state.journal.size,
      habitsWithEntries,
    };
  }

  // Habit CRUD

  _makeHabit(input, order, now, today) {
    const fields = normalizeHabitFields(input);
    return {
      id: uid(),
      ...fields,
      startDate: today,
      pauses: [],
      archivedAt: null,
      order,
      createdAt: now,
      updatedAt: now,
    };
  }

  _nextOrder() {
    return Math.max(-1, ...this.state.habits.filter((h) => !h.archivedAt).map((h) => Number(h.order) || 0)) + 1;
  }

  async createHabit(input, { silent = false } = {}) {
    const now = nowISO();
    const habit = this._makeHabit(input, this._nextOrder(), now, todayISO());
    await db.put('habits', habit);
    this.state.habits = [...this.state.habits, habit];
    if (!silent) this.emit();
    return habit;
  }

  async updateHabit(id, input) {
    const existing = this.getHabit(id);
    if (!existing) throw new Error('Habit not found.');
    const fields = normalizeHabitFields(input, existing);
    const updated = { ...existing, ...fields, updatedAt: nowISO() };
    await db.put('habits', updated);
    this.state.habits = this.state.habits.map((h) => (h.id === id ? updated : h));
    this.emit();
    return updated;
  }

  async deleteHabit(id) {
    const habit = this.getHabit(id);
    if (!habit) throw new Error('Habit not found.');
    const entries = [...this.entriesFor(id).values()].map((e) => ({ ...e }));
    await db.del('habits', id);
    await db.delMany('entries', entries.map((e) => [id, e.date]));
    this.state.habits = this.state.habits.filter((h) => h.id !== id);
    const nextEntries = new Map(this.state.entries);
    nextEntries.delete(id);
    this.state.entries = nextEntries;
    this.emit();
    return { habit: { ...habit }, entries };
  }

  async restoreDeleted(snapshot) {
    if (!snapshot || !snapshot.habit) return null;
    const habit = { ...snapshot.habit };
    const entries = (snapshot.entries || []).map((e) => ({ ...e }));
    await db.put('habits', habit);
    await db.putMany('entries', entries);
    const exists = this.state.habits.some((h) => h.id === habit.id);
    this.state.habits = exists
      ? this.state.habits.map((h) => (h.id === habit.id ? habit : h))
      : [...this.state.habits, habit];
    const nextEntries = new Map(this.state.entries);
    nextEntries.set(habit.id, new Map(entries.map((e) => [e.date, e])));
    this.state.entries = nextEntries;
    this.emit();
    return habit;
  }

  async setHabitArchive(id, archived) {
    const habit = this.getHabit(id);
    if (!habit) throw new Error('Habit not found.');
    const now = nowISO();
    let pauses = deepClone(habit.pauses || []);
    if (archived) {
      const today = todayISO();
      pauses = pauses
        .map((p) => {
          if (p.to) return p;
          const to = addDays(today, -1);
          if (to < p.from) return null;
          return { ...p, to };
        })
        .filter(Boolean);
    }
    const updated = {
      ...habit,
      pauses,
      archivedAt: archived ? now : null,
      updatedAt: now,
    };
    await db.put('habits', updated);
    this.state.habits = this.state.habits.map((h) => (h.id === id ? updated : h));
    this.emit();
    return updated;
  }

  async restoreHabitFields(id, fields) {
    const habit = this.getHabit(id);
    if (!habit) throw new Error('Habit not found.');
    const updated = { ...habit, ...fields, updatedAt: nowISO() };
    await db.put('habits', updated);
    this.state.habits = this.state.habits.map((h) => (h.id === id ? updated : h));
    this.emit();
    return updated;
  }

  async togglePause(id) {
    const habit = this.getHabit(id);
    if (!habit) throw new Error('Habit not found.');
    const today = todayISO();
    const pausesBefore = deepClone(habit.pauses || []);
    const pauses = deepClone(pausesBefore);
    const openIndex = pauses.findIndex((p) => !p.to);
    if (openIndex >= 0) {
      const p = pauses[openIndex];
      const to = addDays(today, -1);
      if (to < p.from) pauses.splice(openIndex, 1);
      else pauses[openIndex] = { ...p, to };
    } else {
      pauses.push({ from: today, to: null });
    }
    const updated = { ...habit, pauses, updatedAt: nowISO() };
    await db.put('habits', updated);
    this.state.habits = this.state.habits.map((h) => (h.id === id ? updated : h));
    this.emit();
    return {
      habit: updated,
      pausesBefore,
      pausesAfter: deepClone(pauses),
      paused: isPausedOn(updated, today),
    };
  }

  async reorderActive(orderedIds) {
    const orderMap = new Map((orderedIds || []).map((id, index) => [id, index]));
    const now = nowISO();
    const changed = [];
    const nextHabits = this.state.habits.map((h) => {
      if (h.archivedAt || !orderMap.has(h.id)) return h;
      const nextOrder = orderMap.get(h.id);
      if ((Number(h.order) || 0) === nextOrder) return h;
      const updated = { ...h, order: nextOrder, updatedAt: now };
      changed.push(updated);
      return updated;
    });
    if (changed.length) {
      await db.putMany('habits', changed);
      this.state.habits = nextHabits;
      this.emit();
    }
    return nextHabits;
  }

  // Entry CRUD

  async saveEntry(habitId, date, patch) {
    if (!isValidISODate(date)) throw new Error('That date is not valid.');
    const habit = this.getHabit(habitId);
    if (!habit) throw new Error('Habit not found.');
    const prevRaw = this.getEntry(habitId, date);
    const previous = prevRaw ? { ...prevRaw } : null;
    const merged = { ...(prevRaw || {}), ...patch, habitId, date };

    const allowed = ['done', 'minimum', 'skipped'];
    merged.status = allowed.includes(merged.status) ? merged.status : null;
    merged.value = Number.isFinite(Number(merged.value)) ? roundTo(Math.max(0, Number(merged.value)), 2) : 0;
    merged.note = typeof merged.note === 'string' ? merged.note.replace(/\s+$/, '') : '';
    if (merged.status === 'skipped') merged.value = 0;

    const isEmpty = !merged.status && !merged.note.trim() && !(merged.value > 0);
    const nextEntries = new Map(this.state.entries);
    const habitMap = new Map(nextEntries.get(habitId) || []);

    if (isEmpty) {
      await db.del('entries', [habitId, date]);
      habitMap.delete(date);
      if (habitMap.size > 0) nextEntries.set(habitId, habitMap);
      else nextEntries.delete(habitId);
      this.state.entries = nextEntries;
      this.emit();
      return { previous, entry: null };
    }

    const now = nowISO();
    if (!prevRaw) {
      merged.createdAt = now;
      merged.late = date < todayISO();
    }
    merged.updatedAt = now;

    await db.put('entries', merged);
    habitMap.set(date, merged);
    nextEntries.set(habitId, habitMap);
    this.state.entries = nextEntries;
    this.emit();
    return { previous, entry: merged };
  }

  // Restore a snapshot exactly (used for undo + import helpers).
  async replaceEntry(habitId, date, previous) {
    if (!isValidISODate(date)) throw new Error('That date is not valid.');
    const prev = previous ? deepClone(previous) : null;
    const nextEntries = new Map(this.state.entries);
    const habitMap = new Map(nextEntries.get(habitId) || []);
    if (!prev) {
      await db.del('entries', [habitId, date]);
      habitMap.delete(date);
      if (habitMap.size > 0) nextEntries.set(habitId, habitMap);
      else nextEntries.delete(habitId);
    } else {
      prev.habitId = habitId;
      prev.date = date;
      await db.put('entries', prev);
      habitMap.set(date, prev);
      nextEntries.set(habitId, habitMap);
    }
    this.state.entries = nextEntries;
    this.emit();
    return prev;
  }

  // Journal

  async saveJournal(date, patch) {
    if (!isValidISODate(date)) throw new Error('That date is not valid.');
    const prevRaw = this.state.journal.get(date) || null;
    const previous = prevRaw ? { ...prevRaw } : null;
    const merged = { ...(prevRaw || {}), ...patch, date };
    merged.text = typeof merged.text === 'string' ? merged.text.replace(/\s+$/, '') : '';
    merged.mood = [1, 2, 3, 4, 5].includes(Number(merged.mood)) ? Number(merged.mood) : null;
    merged.energy = [1, 2, 3, 4, 5].includes(Number(merged.energy)) ? Number(merged.energy) : null;

    const isEmpty = !merged.text.trim() && !merged.mood && !merged.energy;
    const nextJournal = new Map(this.state.journal);

    if (isEmpty) {
      await db.del('journal', date);
      nextJournal.delete(date);
      this.state.journal = nextJournal;
      this.emit();
      return { previous, entry: null };
    }

    const now = nowISO();
    if (!prevRaw) merged.createdAt = now;
    merged.updatedAt = now;
    await db.put('journal', merged);
    nextJournal.set(date, merged);
    this.state.journal = nextJournal;
    this.emit();
    return { previous, entry: merged };
  }

  async replaceJournal(date, previous) {
    const prev = previous ? deepClone(previous) : null;
    const nextJournal = new Map(this.state.journal);
    if (!prev) {
      await db.del('journal', date);
      nextJournal.delete(date);
    } else {
      prev.date = date;
      await db.put('journal', prev);
      nextJournal.set(date, prev);
    }
    this.state.journal = nextJournal;
    this.emit();
    return prev;
  }

  // Settings and onboarding

  async updateSettings(patch) {
    const current = this.state.settings;
    const next = { ...current };
    if ('name' in patch) next.name = String(patch.name ?? '').trim().slice(0, 40);
    if ('theme' in patch) next.theme = normalizeThemeName(patch.theme);
    if ('autoSwitchTheme' in patch) next.autoSwitchTheme = !!patch.autoSwitchTheme;
    if ('themeLight' in patch) next.themeLight = isThemeName(patch.themeLight) ? patch.themeLight : next.themeLight;
    if ('themeDark' in patch) next.themeDark = isThemeName(patch.themeDark) ? patch.themeDark : next.themeDark;
    if ('customTheme' in patch) next.customTheme = patch.customTheme == null ? null : normalizeCustomTheme(patch.customTheme, next.theme);
    if ('favThemes' in patch) next.favThemes = cleanThemeList(patch.favThemes);
    if ('weekStart' in patch) next.weekStart = normalizeWeekStart(patch.weekStart);
    if ('clockFormat' in patch) next.clockFormat = normalizeClockFormat(patch.clockFormat);
    if ('notificationsEnabled' in patch) next.notificationsEnabled = !!patch.notificationsEnabled;
    if ('onboardingDone' in patch) next.onboardingDone = !!patch.onboardingDone;
    next.createdAt = current.createdAt || nowISO();
    await db.put('meta', { key: META_SETTINGS, value: next });
    this.state.settings = next;
    this.emit();
    return next;
  }

  async completeOnboarding({ name = '', theme = 'serika_dark', weekStart = 1, notificationsEnabled = false, templateIds = [] }) {
    const now = nowISO();
    const today = todayISO();
    let order = this._nextOrder();
    const newHabits = [];
    for (const templateId of templateIds || []) {
      const template = getTemplate(templateId);
      if (!template) continue;
      newHabits.push(this._makeHabit({ ...template, reminder: { enabled: false, time: '09:00' } }, order, now, today));
      order += 1;
    }
    const settings = sanitizeSettings({
      ...this.state.settings,
      name: cleanText(name, 40),
      theme,
      weekStart: normalizeWeekStart(weekStart),
      notificationsEnabled: !!notificationsEnabled,
      onboardingDone: true,
      createdAt: this.state.settings.createdAt || now,
    }, now);
    if (newHabits.length) await db.putMany('habits', newHabits);
    await db.put('meta', { key: META_SETTINGS, value: settings });
    this.state.habits = [...this.state.habits, ...newHabits];
    this.state.settings = settings;
    await db.put('meta', { key: 'schemaVersion', value: SCHEMA_VERSION });
    this.emit();
    return { habits: newHabits, settings };
  }

  // Export and import

  exportData() {
    const entries = [];
    for (const map of this.state.entries.values()) {
      for (const entry of map.values()) entries.push({ ...entry });
    }
    entries.sort((a, b) => a.date.localeCompare(b.date) || a.habitId.localeCompare(b.habitId));
    return {
      app: 'DailyTrack',
      schemaVersion: SCHEMA_VERSION,
      exportedAt: nowISO(),
      settings: {
        name: this.state.settings.name,
        theme: this.state.settings.theme,
        autoSwitchTheme: this.state.settings.autoSwitchTheme,
        themeLight: this.state.settings.themeLight,
        themeDark: this.state.settings.themeDark,
        customTheme: this.state.settings.customTheme ? deepClone(this.state.settings.customTheme) : null,
        favThemes: [...this.state.settings.favThemes],
        weekStart: this.state.settings.weekStart,
        clockFormat: this.state.settings.clockFormat,
        notificationsEnabled: this.state.settings.notificationsEnabled,
        onboardingDone: this.state.settings.onboardingDone,
      },
      habits: sortByOrder(this.state.habits).map((h) => deepClone(h)),
      entries,
      journal: [...this.state.journal.values()]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((n) => deepClone(n)),
    };
  }

  exportJSON() {
    return JSON.stringify(this.exportData(), null, 2);
  }

  exportCSV() {
    return buildCSV({
      habits: this.state.habits,
      entriesByHabit: this.state.entries,
      journal: this.state.journal,
    });
  }

  exportFilenames() {
    return { json: jsonFilename(), csv: csvFilename() };
  }

  async importData(raw) {
    const clean = sanitizeImportedData(raw);
    const meta = [
      { key: 'schemaVersion', value: SCHEMA_VERSION },
      { key: META_SETTINGS, value: clean.settings },
      { key: 'importedAt', value: nowISO() },
    ];
    await db.replaceAll({
      habits: clean.habits,
      entries: clean.entries,
      journal: clean.journal,
      meta,
    });

    const entries = new Map();
    for (const entry of clean.entries) {
      let map = entries.get(entry.habitId);
      if (!map) {
        map = new Map();
        entries.set(entry.habitId, map);
      }
      map.set(entry.date, entry);
    }
    const journal = new Map(clean.journal.map((n) => [n.date, n]));

    this.state = {
      habits: clean.habits,
      entries,
      journal,
      settings: clean.settings,
      ready: true,
    };
    this.emit();
    return {
      habits: clean.habits.length,
      entries: clean.entries.length,
      journal: clean.journal.length,
    };
  }
}

export const store = new Store();

// Keep track of whether this is the very first run so onboarding can be offered.
export function needsOnboarding(settings) {
  return !settings?.onboardingDone;
}

export { isSuccess };
