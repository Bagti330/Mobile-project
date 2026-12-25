const INDONESIAN_DAYS: readonly string[] = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

const INDONESIAN_MONTHS_FULL: readonly string[] = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const INDONESIAN_MONTHS_SHORT: readonly string[] = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}(?:[T\s]\d{2}:\d{2})/;

const padTwoDigits = (value: number): string =>
  value < 10 ? `0${value}` : `${value}`;

const getIndonesianTimeZoneLabel = (date: Date): string => {
  const offsetMinutes = date.getTimezoneOffset();
  if (offsetMinutes === -420) {
    return ' WIB';
  }
  if (offsetMinutes === -480) {
    return ' WITA';
  }
  if (offsetMinutes === -540) {
    return ' WIT';
  }
  return '';
};

const parseValidDate = (input: Date | string): Date | null => {
  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? null : input;
  }

  const trimmed = input.trim();
  if (!trimmed || !ISO_DATE_PATTERN.test(trimmed)) {
    return null;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const formatFullIndonesianDateTime = (input: Date | string): string => {
  const date = parseValidDate(input);
  if (!date) {
    return typeof input === 'string' && input.trim().length > 0
      ? input.trim()
      : 'Baru saja';
  }

  const dayName = INDONESIAN_DAYS[date.getDay()];
  const dayNumber = date.getDate();
  const monthName = INDONESIAN_MONTHS_FULL[date.getMonth()];
  const year = date.getFullYear();
  const hours = padTwoDigits(date.getHours());
  const minutes = padTwoDigits(date.getMinutes());
  const timeZone = getIndonesianTimeZoneLabel(date);

  return `${dayName}, ${dayNumber} ${monthName} ${year} • ${hours}.${minutes}${timeZone}`;
};

export const formatReportIndonesianDateTime = (input: Date | string): string => {
  const date = parseValidDate(input);
  if (!date) {
    return typeof input === 'string' && input.trim().length > 0
      ? input.trim()
      : 'Baru saja';
  }

  const dayName = INDONESIAN_DAYS[date.getDay()];
  const dayNumber = date.getDate();
  const monthShort = INDONESIAN_MONTHS_SHORT[date.getMonth()];
  const year = date.getFullYear();
  const hours = padTwoDigits(date.getHours());
  const minutes = padTwoDigits(date.getMinutes());
  const timeZone = getIndonesianTimeZoneLabel(date);

  return `${dayName}, ${dayNumber} ${monthShort} ${year} • ${hours}.${minutes}${timeZone}`;
};

export const formatCompactIndonesianDateTime = (input: Date | string): string => {
  const date = parseValidDate(input);
  if (!date) {
    return typeof input === 'string' && input.trim().length > 0
      ? input.trim()
      : 'Baru saja';
  }

  const dayName = INDONESIAN_DAYS[date.getDay()];
  const dayNumber = date.getDate();
  const monthShort = INDONESIAN_MONTHS_SHORT[date.getMonth()];
  const hours = padTwoDigits(date.getHours());
  const minutes = padTwoDigits(date.getMinutes());

  return `${dayName}, ${dayNumber} ${monthShort} • ${hours}.${minutes}`;
};
