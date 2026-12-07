const VIETNAM_TIMEZONE = 'Asia/Ho_Chi_Minh';

const dateTimeFormatter = new Intl.DateTimeFormat('vi-VN', {
  timeZone: VIETNAM_TIMEZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const dateFormatter = new Intl.DateTimeFormat('vi-VN', {
  timeZone: VIETNAM_TIMEZONE,
  weekday: 'short',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const timeFormatter = new Intl.DateTimeFormat('vi-VN', {
  timeZone: VIETNAM_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const partsFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: VIETNAM_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

export function formatCenterDateTime(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return dateTimeFormatter.format(date);
}

export function formatCenterDate(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return dateFormatter.format(date);
}

export function formatCenterTime(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return timeFormatter.format(date);
}

export function formatDateOnlyDisplay(dateOnly: string | null | undefined): string {
  if (!dateOnly) {
    return '—';
  }
  const [year, month, day] = dateOnly.split('-');
  if (!year || !month || !day) {
    return dateOnly;
  }
  return `${day}/${month}/${year}`;
}

/**
 * Formats HTML `<input type="time">` ("HH:mm") into .NET `TimeOnly` System.Text.Json format ("HH:mm:ss").
 */
export function toBackendTimeOnly(timeInput: string): string {
  const trimmed = timeInput.trim();
  if (/^\d{2}:\d{2}:\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  if (/^\d{2}:\d{2}$/.test(trimmed)) {
    return `${trimmed}:00`;
  }
  return trimmed;
}

/**
 * Combines Vietnam calendar date ("YYYY-MM-DD") and time ("HH:mm") into an ISO DateTimeOffset (+07:00).
 */
export function toVietnamDateTimeOffset(dateInput: string, timeInput: string): string {
  return `${dateInput.trim()}T${toBackendTimeOnly(timeInput)}+07:00`;
}

export function splitIsoToVietnamInputs(isoValue: string): { date: string; time: string } {
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) {
    return { date: '', time: '08:00' };
  }

  const parts = Object.fromEntries(partsFormatter.formatToParts(date).map((p) => [p.type, p.value]));
  const hour = parts.hour === '24' ? '00' : parts.hour;
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${hour}:${parts.minute}`,
  };
}

export function getDefaultFutureVietnamDate(daysAhead: number): string {
  const future = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  const parts = Object.fromEntries(partsFormatter.formatToParts(future).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/**
 * Returns .NET System.DayOfWeek numeric code (0 = Sun .. 6 = Sat) for a "YYYY-MM-DD" date string.
 */
export function getWeekdayNumberFromDateString(dateInput: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
    return null;
  }
  const [y, m, d] = dateInput.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function isFutureIso(isoValue: string): boolean {
  const time = new Date(isoValue).getTime();
  return !Number.isNaN(time) && time > Date.now();
}
