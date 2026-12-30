// Local-calendar date helpers. All date keys are local YYYY-MM-DD strings.
const DAY_MS = 86400000;

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const WEEKDAY_NARROW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
export const WEEKDAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function pad2(n) {
  return String(n).padStart(2, '0');
}

export function toISO(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

// Noon local time avoids DST edge cases when doing day arithmetic or formatting.
export function parseISO(iso) {
  if (iso instanceof Date) return new Date(iso.getFullYear(), iso.getMonth(), iso.getDate(), 12);
  const [y, m, d] = String(iso).split('-').map(Number);
  return new Date(y || 1970, (m || 1) - 1, d || 1, 12);
}

export function isValidISODate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function todayISO(now = new Date()) {
  return toISO(now);
}

export function nowISO(now = new Date()) {
  return now.toISOString();
}

export function addDays(iso, days) {
  const d = parseISO(iso);
  d.setDate(d.getDate() + days);
  return toISO(d);
}

export function diffDays(fromISO, toISOValue) {
  const a = parseISO(fromISO);
  const b = parseISO(toISOValue);
  return Math.round(
    (Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / DAY_MS,
  );
}

export function weekdayOf(iso) {
  return parseISO(iso).getDay();
}

export function startOfWeek(iso, weekStart = 1) {
  const offset = (weekdayOf(iso) - weekStart + 7) % 7;
  return addDays(iso, -offset);
}

export function endOfWeek(iso, weekStart = 1) {
  return addDays(startOfWeek(iso, weekStart), 6);
}

export function getWeekDates(anchorISO, weekStart = 1) {
  const start = startOfWeek(anchorISO, weekStart);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function orderedWeekdays(weekStart = 1) {
  return Array.from({ length: 7 }, (_, i) => (weekStart + i) % 7);
}

export function startOfMonth(iso) {
  return `${iso.slice(0, 7)}-01`;
}

export function endOfMonth(iso) {
  const d = parseISO(iso);
  return toISO(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12));
}

export function daysInMonth(year, monthIndex) {
  return new Date(year, monthIndex + 1, 0, 12).getDate();
}

export function monthKey(iso) {
  return typeof iso === 'string' ? iso.slice(0, 7) : `${iso.getFullYear()}-${pad2(iso.getMonth() + 1)}`;
}

// Matrix of weeks covering a month. Cells outside the month are null.
// Each week starts on weekStart (0=Sun, 1=Mon).
export function monthMatrix(year, monthIndex, weekStart = 1) {
  const first = `${year}-${pad2(monthIndex + 1)}-01`;
  const last = toISO(new Date(year, monthIndex + 1, 0, 12));
  const gridStart = startOfWeek(first, weekStart);
  const totalDays = diffDays(gridStart, last) + 1;
  const weekCount = Math.ceil(totalDays / 7);
  const weeks = [];
  for (let w = 0; w < weekCount; w += 1) {
    const row = [];
    for (let d = 0; d < 7; d += 1) {
      const iso = addDays(gridStart, w * 7 + d);
      row.push(iso.slice(0, 7) === first.slice(0, 7) ? iso : null);
    }
    weeks.push(row);
  }
  return weeks;
}

export function formatDateLong(iso) {
  return new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).format(parseISO(iso));
}

export function formatDateMedium(iso) {
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).format(parseISO(iso));
}

export function formatDateShort(iso) {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(parseISO(iso));
}

export function formatClock(date = new Date(), format = '24') {
  const d = date instanceof Date ? date : new Date(date);
  if (format === '12') {
    const h24 = d.getHours();
    const suffix = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${pad2(h12)}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())} ${suffix}`;
  }
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

export function formatMonthYear(year, monthIndex) {
  return new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(new Date(year, monthIndex, 1, 12));
}

export function formatMonthShort(year, monthIndex) {
  return new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(new Date(year, monthIndex, 1, 12));
}

export function formatWeekRange(anchorISO, weekStart = 1) {
  const dates = getWeekDates(anchorISO, weekStart);
  const from = dates[0];
  const to = dates[6];
  const sameMonth = from.slice(0, 7) === to.slice(0, 7);
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  if (sameMonth) return `${Number(from.slice(8, 10))}–${Number(to.slice(8, 10))} ${formatMonthShort(Number(from.slice(0, 4)), Number(from.slice(5, 7)) - 1)}`;
  const fromLabel = sameYear ? formatDateShort(from) : `${formatDateShort(from)} ${from.slice(0, 4)}`;
  const toLabel = sameYear ? formatDateShort(to) : `${formatDateShort(to)} ${to.slice(0, 4)}`;
  return `${fromLabel} – ${toLabel}`;
}

export function weekdayShort(index) {
  return WEEKDAY_SHORT[((index % 7) + 7) % 7];
}

export function weekdayNarrow(index) {
  return WEEKDAY_NARROW[((index % 7) + 7) % 7];
}

export function weekdayLong(index) {
  return WEEKDAY_LONG[((index % 7) + 7) % 7];
}

export function timeToMinutes(value) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(value ?? '').trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function normalizeTime(value, fallback = '09:00') {
  const mins = timeToMinutes(value);
  if (mins == null) return fallback;
  return `${pad2(Math.floor(mins / 60))}:${pad2(mins % 60)}`;
}

export function minutesToTime(total) {
  const m = ((Number(total) % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
}

export function formatTimeLabel(value) {
  const mins = timeToMinutes(value);
  if (mins == null) return '';
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${pad2(m)} ${suffix}`;
}

export function greetingFor(date = new Date()) {
  const h = date.getHours();
  if (h < 5) return 'Good night';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatTimestamp(isoDateTime) {
  const d = new Date(isoDateTime);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(d);
}
