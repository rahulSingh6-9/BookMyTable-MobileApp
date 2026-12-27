import {
  formatCount,
  formatCurrency,
  formatDistance,
  formatIndianNumber,
  formatRating,
  formatCostForTwo,
  joinCuisines,
  pluralize,
} from '@/utils/format';
import {
  formatDateOnly,
  formatIsoDate,
  formatTime12h,
  getLocalDateString,
  getNextDayKey,
  parseDateOnly,
} from '@/utils/dates';
import {
  formatDayHours,
  formatTodayHours,
  getOpenStatus,
  getWeeklyHours,
  minutesToTimeLabel,
} from '@/utils/hours';
import {
  digitsOnly,
  formatIndianPhone,
  isValidIndianMobile,
  toE164India,
} from '@/utils/phone';
import { buildGoogleMapsUrl } from '@/utils/maps';
import { shouldRetryQuery } from '@/utils/retry';
import {
  GENERIC_ERROR_MESSAGE,
  getErrorMessage,
} from '@/utils/errors';
import { ApiError, SessionStorageError } from '@/services/http/ApiError';
import type { OpeningHours } from '@/api/types';

describe('format utils', () => {
  it('formats Indian digit grouping and currency', () => {
    expect(formatIndianNumber(125000)).toBe('1,25,000');
    expect(formatIndianNumber(1234.5)).toBe('1,234.5');
    expect(formatIndianNumber(-1000)).toBe('-1,000');
    expect(formatCurrency(1250)).toBe('₹1,250');
    expect(formatCurrency(null)).toBe('—');
    expect(formatCostForTwo(1200)).toBe('₹1,200 for two');
    expect(formatCostForTwo(0)).toBe('');
    expect(formatCount(125000)).toBe('1,25,000');
  });

  it('formats distance, rating and cuisines', () => {
    expect(formatDistance(850)).toBe('850 m');
    expect(formatDistance(1250)).toBe('1.3 km');
    expect(formatDistance(12500)).toBe('13 km');
    expect(formatDistance(null)).toBe('');
    expect(formatRating(4)).toBe('4.0');
    expect(formatRating(undefined)).toBe('0.0');
    expect(joinCuisines(['North Indian', 'Chinese', 'Desserts'])).toBe(
      'North Indian · Chinese +1',
    );
    expect(joinCuisines([])).toBe('');
    expect(pluralize(1, 'review')).toBe('review');
    expect(pluralize(2, 'review')).toBe('reviews');
  });
});

describe('date & phone utils', () => {
  it('parses and formats local calendar dates without UTC shifting', () => {
    const date = parseDateOnly('2026-01-31');
    expect(date).not.toBeNull();
    expect(getLocalDateString(date as Date)).toBe('2026-01-31');
    expect(parseDateOnly('2026-02-31')).toBeNull();
    expect(formatDateOnly('2026-01-31', 'd MMM yyyy')).toBe('31 Jan 2026');
    expect(formatIsoDate('2026-01-31T10:00:00.000Z', 'yyyy')).toBe('2026');
    expect(formatIsoDate('not-a-date')).toBe('');
    expect(formatTime12h('19:30')).toBe('7:30 PM');
    expect(formatTime12h('00:05')).toBe('12:05 AM');
    expect(formatTime12h('12:00')).toBe('12:00 PM');
    expect(formatTime12h('')).toBe('');
    expect(getNextDayKey('sun')).toBe('mon');
  });

  it('handles Indian mobile numbers', () => {
    expect(digitsOnly('+91 98765-43210')).toBe('919876543210');
    expect(isValidIndianMobile('9876543210')).toBe(true);
    expect(isValidIndianMobile('5876543210')).toBe(false);
    expect(isValidIndianMobile('98765')).toBe(false);
    expect(toE164India('98765 43210')).toBe('+919876543210');
    expect(formatIndianPhone('+919876543210')).toBe('+91 98765 43210');
    expect(formatIndianPhone('12345')).toBe('12345');
    expect(formatIndianPhone(null)).toBe('');
  });
});

describe('hours utils', () => {
  const hours: OpeningHours = {
    mon: { open: 600, close: 1380 },
    tue: { open: 600, close: 1380, breaks: [{ start: 900, end: 960 }] },
    wed: { isClosed: true },
    thu: { open: 660, close: 1320 },
    fri: { open: 600, close: 1380 },
    sat: { open: 600, close: 1440 },
    sun: { open: 720, close: 1380 },
  };

  it('formats times and day schedules', () => {
    expect(minutesToTimeLabel(600)).toBe('10:00 AM');
    expect(minutesToTimeLabel(0)).toBe('12:00 AM');
    expect(minutesToTimeLabel(1380)).toBe('11:00 PM');
    expect(minutesToTimeLabel(null)).toBe('');
    expect(formatDayHours(hours.mon)).toBe('10:00 AM – 11:00 PM');
    expect(formatDayHours(hours.tue)).toBe(
      '10:00 AM – 11:00 PM (break 3:00 PM – 4:00 PM)',
    );
    expect(formatDayHours(hours.wed)).toBe('Closed');
    expect(formatDayHours(undefined)).toBe('Closed');
    expect(formatDayHours({})).toBe('Hours unavailable');
  });

  it('computes weekly rows and today hours with Monday first', () => {
    // 2026-06-15 is a Monday.
    const monday = new Date(2026, 5, 15, 12, 0, 0);
    const rows = getWeeklyHours(hours, monday);
    expect(rows.map(row => row.day)).toEqual(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']);
    expect(rows[0]?.isToday).toBe(true);
    expect(rows.filter(row => row.isToday)).toHaveLength(1);
    expect(formatTodayHours(hours, monday)).toBe('10:00 AM – 11:00 PM');
  });

  it('computes open status in the restaurant timezone', () => {
    // 2026-06-15 12:00 IST = 06:30 UTC.
    const noonIst = new Date('2026-06-15T06:30:00.000Z');
    expect(getOpenStatus(hours, { now: noonIst })).toEqual({
      state: 'open',
      label: 'Open now',
      detail: 'Closes 11:00 PM',
    });

    // 2026-06-16 15:30 IST falls inside Tuesday's 3–4 PM break.
    const breakIst = new Date('2026-06-16T10:00:00.000Z');
    expect(getOpenStatus(hours, { now: breakIst })).toEqual({
      state: 'closed',
      label: 'On a break',
      detail: 'Opens at 4:00 PM',
    });

    // 2026-06-17 12:00 IST is Wednesday: closed all day.
    const wedIst = new Date('2026-06-17T06:30:00.000Z');
    expect(getOpenStatus(hours, { now: wedIst })).toMatchObject({ state: 'closed', label: 'Closed today' });

    // 2026-06-15 08:00 IST: before Monday opening.
    const earlyIst = new Date('2026-06-15T02:30:00.000Z');
    expect(getOpenStatus(hours, { now: earlyIst })).toEqual({
      state: 'closed',
      label: 'Closed',
      detail: 'Opens at 10:00 AM',
    });

    // 2026-06-15 23:30 IST: after close, next day opens at 10:00 AM.
    const lateIst = new Date('2026-06-15T18:00:00.000Z');
    expect(getOpenStatus(hours, { now: lateIst })).toEqual({
      state: 'closed',
      label: 'Closed now',
      detail: 'Opens Tuesday at 10:00 AM',
    });

    expect(getOpenStatus(null)).toEqual({ state: 'unknown', label: 'Hours unavailable' });
    expect(getOpenStatus({})).toEqual({ state: 'unknown', label: 'Hours unavailable' });
  });
});

describe('maps utils (D4 Google Maps deep links)', () => {
  it('prefers coordinates and falls back to an encoded text search', () => {
    expect(buildGoogleMapsUrl({ latitude: 12.9716, longitude: 77.5946 })).toBe(
      'https://www.google.com/maps/search/?api=1&query=12.9716,77.5946',
    );
    expect(buildGoogleMapsUrl({ latitude: 0, longitude: 0, name: 'Cafe' })).toBe(
      'https://www.google.com/maps/search/?api=1&query=Cafe',
    );
    expect(
      buildGoogleMapsUrl({ name: 'Cafe Mocha', address: 'Indiranagar, Bengaluru' }),
    ).toBe(
      'https://www.google.com/maps/search/?api=1&query=Cafe%20Mocha%2C%20Indiranagar%2C%20Bengaluru',
    );
    expect(buildGoogleMapsUrl({})).toBeNull();
  });
});

describe('error utils', () => {
  it('maps axios/network errors into friendly messages', () => {
    expect(getErrorMessage(new ApiError('Network Error', { status: 0, code: 'NETWORK_ERROR' }))).toBe(
      "Can't reach BookMyTable. Check your internet connection and try again.",
    );
    expect(getErrorMessage(new ApiError('timeout', { status: 0, code: 'TIMEOUT' }))).toBe(
      'The request timed out. Please try again.',
    );
    expect(getErrorMessage(new SessionStorageError())).toBe(
      "Couldn't save your session securely on this device. Please try again.",
    );
  });

  it('translates known backend defects and codes', () => {
    expect(getErrorMessage(new ApiError('User already exists', { status: 500 }))).toBe(
      'An account with this email already exists. Try signing in instead.',
    );
    expect(getErrorMessage(new ApiError('Invalid or expired reset token', { status: 500 }))).toBe(
      'This reset link is invalid or has expired. Please request a new one.',
    );
    expect(getErrorMessage(new ApiError('User not found', { status: 404 }))).toBe(
      'No account was found with that email.',
    );
    expect(getErrorMessage(new ApiError('Invalid credentials', { status: 401 }))).toBe(
      'Incorrect email or password.',
    );
    expect(getErrorMessage(new ApiError('User is blocked', { status: 403 }))).toBe(
      'This account has been blocked. Please contact support.',
    );
    expect(
      getErrorMessage(new ApiError('x', { status: 503, code: 'DATABASE_UNAVAILABLE' })),
    ).toBe('BookMyTable is temporarily unavailable. Please try again in a moment.');
    expect(getErrorMessage(new ApiError('Internal Server Error', { status: 500 }))).toBe(
      'Something went wrong on our side. Please try again in a moment.',
    );
    expect(getErrorMessage(new ApiError('Something went wrong.', { status: 400 }))).toBe(
      GENERIC_ERROR_MESSAGE,
    );
  });

  it('retries only transient failures once', () => {
    expect(shouldRetryQuery(0, new ApiError('Network Error', { status: 0 }))).toBe(true);
    expect(shouldRetryQuery(1, new ApiError('Network Error', { status: 0 }))).toBe(false);
    expect(shouldRetryQuery(0, new ApiError('Server error', { status: 500 }))).toBe(true);
    expect(shouldRetryQuery(0, new ApiError('Unauthorized', { status: 401 }))).toBe(false);
    expect(shouldRetryQuery(0, new ApiError('Not found', { status: 404 }))).toBe(false);
  });
});
