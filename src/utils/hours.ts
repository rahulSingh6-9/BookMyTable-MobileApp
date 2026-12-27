import type { DaySchedule, OpeningHours } from '@/api/types';
import {
  DAY_LABELS,
  DAY_ORDER,
  DAY_SHORT_LABELS,
  getDayKey,
  getNextDayKey,
  type DayKey,
} from './dates';

const DEFAULT_TIMEZONE = 'Asia/Kolkata';

/** 600 -> "10:00 AM". Minutes are clamped to a 24-hour clock for display. */
export function minutesToTimeLabel(minutes: number | null | undefined): string {
  if (minutes == null || !Number.isFinite(minutes)) {
    return '';
  }
  const normalized = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const hours24 = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const suffix = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${String(mins).padStart(2, '0')} ${suffix}`;
}

function validBreaks(schedule: DaySchedule | null | undefined): Array<{ start: number; end: number }> {
  const breaks = schedule?.breaks;
  if (!Array.isArray(breaks)) {
    return [];
  }
  return breaks.filter(
    (item): item is { start: number; end: number } =>
      Boolean(item) && typeof item.start === 'number' && typeof item.end === 'number',
  );
}

/** e.g. "10:00 AM – 11:00 PM" or "Closed". */
export function formatDayHours(schedule: DaySchedule | null | undefined): string {
  if (!schedule || schedule.isClosed) {
    return 'Closed';
  }
  if (schedule.open == null || schedule.close == null) {
    return 'Hours unavailable';
  }
  const base = `${minutesToTimeLabel(schedule.open)} – ${minutesToTimeLabel(schedule.close)}`;
  const breaks = validBreaks(schedule);
  if (!breaks.length) {
    return base;
  }
  return `${base} (break ${breaks
    .map(item => `${minutesToTimeLabel(item.start)} – ${minutesToTimeLabel(item.end)}`)
    .join(', ')})`;
}

export interface WeeklyHoursRow {
  day: DayKey;
  dayLabel: string;
  hours: string;
  isToday: boolean;
}

export function getWeeklyHours(
  openingHours: OpeningHours | null | undefined,
  now: Date = new Date(),
): WeeklyHoursRow[] {
  const today = getDayKey(now);
  return DAY_ORDER.map(day => ({
    day,
    dayLabel: DAY_LABELS[day],
    hours: formatDayHours(openingHours?.[day]),
    isToday: day === today,
  }));
}

interface ZonedNow {
  dayKey: DayKey;
  minutes: number;
}

function getZonedNow(now: Date, timezone?: string): ZonedNow {
  if (timezone) {
    try {
      const weekdayText = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        weekday: 'short',
      })
        .format(now)
        .toLowerCase()
        .slice(0, 3);
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).formatToParts(now);
      const hour = Number(parts.find(part => part.type === 'hour')?.value ?? '');
      const minute = Number(parts.find(part => part.type === 'minute')?.value ?? '');
      const dayKey = DAY_ORDER.find(day => day === weekdayText);
      if (dayKey && Number.isFinite(hour) && Number.isFinite(minute)) {
        return { dayKey, minutes: hour * 60 + minute };
      }
    } catch {
      // Intl time zone data unavailable — fall back to device local time.
    }
  }
  return { dayKey: getDayKey(now), minutes: now.getHours() * 60 + now.getMinutes() };
}

export interface OpenStatus {
  state: 'open' | 'closed' | 'unknown';
  label: string;
  detail?: string;
}

export const UNKNOWN_OPEN_STATUS: OpenStatus = {
  state: 'unknown',
  label: 'Hours unavailable',
};

/**
 * Display-only open/closed hint computed from the restaurant's weekly
 * schedule (minutes from midnight). The server remains authoritative for
 * availability and bookings.
 */
export function getOpenStatus(
  openingHours: OpeningHours | null | undefined,
  options: { timezone?: string; now?: Date } = {},
): OpenStatus {
  if (!openingHours) {
    return UNKNOWN_OPEN_STATUS;
  }
  const now = options.now ?? new Date();
  const { dayKey, minutes } = getZonedNow(now, options.timezone ?? DEFAULT_TIMEZONE);
  const schedule = openingHours[dayKey];
  if (!schedule) {
    return UNKNOWN_OPEN_STATUS;
  }
  if (schedule.isClosed) {
    return { state: 'closed', label: 'Closed today' };
  }
  if (schedule.open == null || schedule.close == null) {
    return UNKNOWN_OPEN_STATUS;
  }
  const { open, close } = schedule;
  const breaks = validBreaks(schedule).filter(item => item.end > item.start);

  if (minutes >= open && minutes < close) {
    const activeBreak = breaks.find(item => minutes >= item.start && minutes < item.end);
    if (activeBreak) {
      return {
        state: 'closed',
        label: 'On a break',
        detail: `Opens at ${minutesToTimeLabel(activeBreak.end)}`,
      };
    }
    const upcomingBreak = breaks
      .filter(item => item.start > minutes && item.start < close)
      .sort((a, b) => a.start - b.start)[0];
    return {
      state: 'open',
      label: 'Open now',
      detail: upcomingBreak
        ? `Break at ${minutesToTimeLabel(upcomingBreak.start)}`
        : `Closes ${minutesToTimeLabel(close)}`,
    };
  }

  if (minutes < open) {
    // Could still be inside a late-night closing window from yesterday.
    return { state: 'closed', label: 'Closed', detail: `Opens at ${minutesToTimeLabel(open)}` };
  }

  const nextDay = getNextDayKey(dayKey);
  const nextSchedule = openingHours[nextDay];
  if (nextSchedule && !nextSchedule.isClosed && nextSchedule.open != null) {
    return {
      state: 'closed',
      label: 'Closed now',
      detail: `Opens ${DAY_LABELS[nextDay]} at ${minutesToTimeLabel(nextSchedule.open)}`,
    };
  }
  return { state: 'closed', label: 'Closed now' };
}

export function formatTodayHours(
  openingHours: OpeningHours | null | undefined,
  now: Date = new Date(),
): string {
  return formatDayHours(openingHours?.[getDayKey(now)]);
}

export { DAY_SHORT_LABELS };
