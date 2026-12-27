import { format, formatDistanceToNow, isValid, parseISO } from 'date-fns';

export const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
export type DayKey = (typeof DAY_KEYS)[number];

/** Display order for weekly schedules (Monday first). */
export const DAY_ORDER: DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export const DAY_LABELS: Record<DayKey, string> = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
  sun: 'Sunday',
};

export const DAY_SHORT_LABELS: Record<DayKey, string> = {
  mon: 'Mon',
  tue: 'Tue',
  wed: 'Wed',
  thu: 'Thu',
  fri: 'Fri',
  sat: 'Sat',
  sun: 'Sun',
};

export function getDayKey(date: Date): DayKey {
  return DAY_KEYS[date.getDay()] ?? 'mon';
}

export function getNextDayKey(dayKey: DayKey): DayKey {
  const index = DAY_ORDER.indexOf(dayKey);
  return DAY_ORDER[(index + 1) % DAY_ORDER.length] as DayKey;
}

/** Local calendar date as `YYYY-MM-DD` (never UTC-shifted). */
export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Parses `YYYY-MM-DD` as a local calendar date (midnight local time). */
export function parseDateOnly(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

export function formatDateOnly(value: string, pattern = 'EEE, d MMM'): string {
  const date = parseDateOnly(value);
  return date ? format(date, pattern) : value;
}

export function formatIsoDate(iso: string | null | undefined, pattern = 'd MMM yyyy'): string {
  if (!iso) {
    return '';
  }
  const date = parseISO(iso);
  return isValid(date) ? format(date, pattern) : '';
}

export function formatRelativeDate(iso: string | null | undefined): string {
  if (!iso) {
    return '';
  }
  const date = parseISO(iso);
  if (!isValid(date)) {
    return '';
  }
  return formatDistanceToNow(date, { addSuffix: true });
}

/** Formats a 24-hour `HH:mm` string as a 12-hour clock time, e.g. "19:30" -> "7:30 PM". */
export function formatTime12h(time: string | null | undefined): string {
  if (!time) {
    return '';
  }
  const match = /^(\d{1,2}):(\d{2})/.exec(time);
  if (!match) {
    return time;
  }
  let hours = Number(match[1]);
  const minutes = match[2] ?? '00';
  const suffix = hours >= 12 ? 'PM' : 'AM';
  hours %= 12;
  if (hours === 0) {
    hours = 12;
  }
  return `${hours}:${minutes} ${suffix}`;
}
