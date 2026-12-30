const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_PERIOD_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;
const YEAR_PERIOD_RE = /^(\d{4})$/;

const MIN_YEAR = 1900;
const MAX_YEAR = 9999;

const isValidYear = (year) => Number.isInteger(year) && year >= MIN_YEAR && year <= MAX_YEAR;

const datePartsToUTC = (year, month, day) => {
  if (!isValidYear(year) || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
};

const parseDateOnly = (value) => {
  if (typeof value !== "string") return null;
  const match = DATE_ONLY_RE.exec(value.trim());
  if (!match) return null;
  return datePartsToUTC(Number(match[1]), Number(match[2]), Number(match[3]));
};

const formatDateOnlyUTC = (date) => {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
};

const parseMonthPeriod = (value) => {
  if (typeof value !== "string") return null;
  const match = MONTH_PERIOD_RE.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!isValidYear(year)) return null;
  return { year, month };
};

const parseYearPeriod = (value) => {
  if (typeof value !== "string") return null;
  const match = YEAR_PERIOD_RE.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  return isValidYear(year) ? year : null;
};

const getMonthRange = (year, month) => {
  if (!isValidYear(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError("Invalid year or month");
  }
  return {
    start: new Date(Date.UTC(year, month - 1, 1)),
    end: new Date(Date.UTC(year, month, 1)),
  };
};

const getYearRange = (year) => {
  if (!isValidYear(year)) {
    throw new RangeError("Invalid year");
  }
  return {
    start: new Date(Date.UTC(year, 0, 1)),
    end: new Date(Date.UTC(year + 1, 0, 1)),
  };
};

const getCurrentPeriod = (now = new Date(), timeZone = "UTC") => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return { year: Number(values.year), month: Number(values.month) };
};

module.exports = {
  MIN_YEAR,
  MAX_YEAR,
  isValidYear,
  parseDateOnly,
  formatDateOnlyUTC,
  parseMonthPeriod,
  parseYearPeriod,
  getMonthRange,
  getYearRange,
  getCurrentPeriod,
};
