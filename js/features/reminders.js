// Local reminders: .ics export and browser notifications while the app is open.
// There is no server or account, so notifications cannot be pushed while the app is closed.
import {
  todayISO, addDays, timeToMinutes, nowISO, formatTimeLabel, normalizeTime,
} from '../core/dates.js';
import { isFixedDueOn, nextFixedOccurrence } from '../core/schedule.js';
import { getTodaySummary, isSuccess } from '../core/stats.js';
import { downloadBlob, slugify } from '../core/util.js';

const NOTIFIED_KEY = 'dt.remindersNotified';
const WEEKDAY_ICS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

export function notificationsSupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function notificationPermission() {
  if (!notificationsSupported()) return 'unsupported';
  return Notification.permission;
}

export async function enableNotifications() {
  if (!notificationsSupported()) return { granted: false, permission: 'unsupported' };
  let permission = Notification.permission;
  if (permission === 'default') {
    try {
      permission = await Notification.requestPermission();
    } catch {
      permission = 'denied';
    }
  }
  return { granted: permission === 'granted', permission };
}

function readNotified() {
  try {
    const raw = localStorage.getItem(NOTIFIED_KEY);
    const data = raw ? JSON.parse(raw) : {};
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

function writeNotified(data) {
  try {
    localStorage.setItem(NOTIFIED_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

async function showNotification(title, options) {
  try {
    if ('serviceWorker' in navigator) {
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((resolve) => setTimeout(() => resolve(null), 1200)),
      ]);
      if (reg?.showNotification) {
        await reg.showNotification(title, options);
        return true;
      }
    }
    if (notificationsSupported() && Notification.permission === 'granted') {
      new Notification(title, options);
      return true;
    }
  } catch (err) {
    console.warn('DailyTrack reminder could not be shown', err);
  }
  return false;
}

export async function checkReminders(store, now = new Date()) {
  if (!store?.state?.settings?.notificationsEnabled) return 0;
  if (!notificationsSupported() || Notification.permission !== 'granted') return 0;
  const today = todayISO(now);
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  const weekStart = store.state.settings.weekStart ?? 1;
  const summary = getTodaySummary(store.state.habits, store.state.entries, today, weekStart);
  const notified = readNotified();

  // Prune entries from previous days.
  for (const key of Object.keys(notified)) {
    if (!key.startsWith(`${today}:`)) delete notified[key];
  }

  let shown = 0;
  for (const item of summary.due) {
    const habit = item.habit;
    if (item.success) continue;
    if (!habit.reminder?.enabled) continue;
    const reminderTime = timeToMinutes(habit.reminder.time) ?? 0;
    if (minutesNow < reminderTime) continue;
    const key = `${today}:${habit.id}`;
    if (notified[key]) continue;

    const title = `Time for ${habit.name}`;
    const body = habit.type === 'check'
      ? 'A small step keeps your flame glowing. Rest days are always okay.'
      : `A small step still counts, log what you can for ${formatTimeLabel(habit.reminder.time)}.`;
    const ok = await showNotification(title, {
      body,
      icon: './icons/192.png?v=3.2.2',
      badge: './icons/badge-96.png?v=3.2.2',
      tag: key,
      data: { url: './#/today' },
    });
    if (ok) {
      notified[key] = Date.now();
      shown += 1;
    }
  }
  writeNotified(notified);
  return shown;
}

export function startReminderScheduler(store) {
  let stopped = false;
  const run = () => {
    if (stopped) return;
    checkReminders(store).catch((err) => console.warn('Reminder check failed', err));
  };
  const timer = setInterval(run, 60 * 1000);
  const onVisible = () => {
    if (document.visibilityState === 'visible') run();
  };
  document.addEventListener('visibilitychange', onVisible);
  setTimeout(run, 1500);
  return () => {
    stopped = true;
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisible);
  };
}

function icsEscape(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function icsDateTimeLocal(dateISO, timeHHMM) {
  const mins = timeToMinutes(timeHHMM) ?? 9 * 60;
  const h = String(Math.floor(mins / 60)).padStart(2, '0');
  const m = String(mins % 60).padStart(2, '0');
  return `${dateISO.replace(/-/g, '')}T${h}${m}00`;
}

function icsStampUtc(date = new Date()) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

// Build a recurring calendar event for fixed-day schedules. Returns null for
// flexible "N times per week" habits (a recurring rule cannot express "any N days").
export function buildHabitICS(habit, now = new Date()) {
  if (!habit || habit.schedule?.type === 'timesPerWeek') return null;
  const today = todayISO(now);
  const time = normalizeTime(habit.reminder?.time || '09:00');
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  const reminderMins = timeToMinutes(time) ?? 540;
  let firstDate = nextFixedOccurrence(habit, today);
  if (firstDate === today && minutesNow >= reminderMins) {
    firstDate = nextFixedOccurrence(habit, addDays(today, 1));
  }
  let rrule;
  const s = habit.schedule || { type: 'daily' };
  if (s.type === 'daily') rrule = 'FREQ=DAILY';
  else if (s.type === 'weekdays') {
    const days = [...(s.weekdays || [])].sort((a, b) => a - b).map((d) => WEEKDAY_ICS[d]).filter(Boolean);
    if (!days.length) return null;
    rrule = `FREQ=WEEKLY;BYDAY=${days.join(',')}`;
  } else if (s.type === 'interval') {
    rrule = `FREQ=DAILY;INTERVAL=${Math.max(1, Number(s.intervalDays) || 2)}`;
  } else {
    return null;
  }
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//DailyTrack//DailyTrack v3//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${habit.id}@dailytrack.local`,
    `DTSTAMP:${icsStampUtc(now)}`,
    `DTSTART:${icsDateTimeLocal(firstDate, time)}`,
    `RRULE:${rrule}`,
    `SUMMARY:${icsEscape(`DailyTrack · ${habit.name}`)}`,
    `DESCRIPTION:${icsEscape('Reminder from DailyTrack.')}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${icsEscape(habit.name)}`,
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.join('\r\n')}\r\n`;
}

export function downloadHabitICS(habit) {
  if (!habit) return false;
  const content = buildHabitICS(habit);
  if (!content) return false;
  downloadBlob(`dailytrack-${slugify(habit.name)}.ics`, content, 'text/calendar;charset=utf-8');
  return true;
}
