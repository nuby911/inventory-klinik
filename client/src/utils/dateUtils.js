/**
 * Date and Time Utilities for Klinik El Medika (Asia/Jakarta / WIB, UTC+7).
 * Uses module-level cached Intl.DateTimeFormat singletons to avoid per-row construction overhead.
 */
const WIB_TZ = 'Asia/Jakarta';
const MS_PER_DAY = 86_400_000;

const TIME_FMT = new Intl.DateTimeFormat('id-ID', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: WIB_TZ
});
const TIME_SEC_FMT = new Intl.DateTimeFormat('id-ID', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  timeZone: WIB_TZ
});
const DATE_SHORT_FMT = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: WIB_TZ
});
const DATE_FULL_FMT = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: WIB_TZ
});
const DATE_DMY_FMT = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: WIB_TZ
});
const DATE_ISO_FMT = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: WIB_TZ
});

export function parseServerDate(dateStr) {
  if (!dateStr) return null;
  if (dateStr instanceof Date) return dateStr;

  let str = String(dateStr).trim();
  if (!str) return null;

  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?(\.\d+)?$/.test(str)) {
    str = `${str.replace(' ', 'T')}Z`;
  }

  const d = new Date(str);
  return isNaN(d.getTime()) ? null : d;
}

export function formatTimeWIB(dateStr, includeSeconds = false) {
  const d = parseServerDate(dateStr);
  if (!d) return '-';
  const fmt = includeSeconds ? TIME_SEC_FMT : TIME_FMT;
  return `${fmt.format(d).replaceAll('.', ':')} WIB`;
}

export function formatDateID(dateStr, format = 'short') {
  const d = parseServerDate(dateStr);
  if (!d) return '-';
  return (format === 'full' ? DATE_FULL_FMT : DATE_SHORT_FMT).format(d);
}

export function formatDateTimeWIB(dateStr) {
  const d = parseServerDate(dateStr);
  if (!d) return '-';
  return `${DATE_DMY_FMT.format(d)} · ${TIME_FMT.format(d).replaceAll('.', ':')} WIB`;
}

export function formatExpiryShort(dateStr) {
  if (!dateStr || dateStr === '-') return '-';
  const parts = String(dateStr).slice(0, 10).split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function timeAgo(dateStr) {
  const d = parseServerDate(dateStr);
  if (!d) return '-';

  const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diffSec < 15) return 'Baru saja';
  if (diffSec < 60) return `${diffSec} dtk lalu`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs} jam lalu`;
  return `${Math.floor(diffHrs / 24)} hari lalu`;
}

export function getCurrentLocalDateString() {
  return DATE_ISO_FMT.format(new Date());
}

/**
 * Difference in calendar days (WIB) until expiry date.
 * Positive = remaining days, 0 = expires today (still sellable in WIB), Negative = expired.
 */
export function getDaysUntilExpiry(expiredDate, todayWib = getCurrentLocalDateString()) {
  if (!expiredDate) return null;
  const dateOnly = String(expiredDate).slice(0, 10);
  const expMs = Date.parse(`${dateOnly}T00:00:00Z`);
  if (isNaN(expMs)) return null;
  const todayMs = Date.parse(`${todayWib}T00:00:00Z`);
  return Math.round((expMs - todayMs) / MS_PER_DAY);
}

