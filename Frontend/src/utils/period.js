export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function getDefaultPeriods(type, now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");

  if (type === "year") {
    return { period1: String(year), period2: String(year - 1) };
  }
  return {
    period1: `${year}-${month}`,
    period2: `${year - 1}-${month}`,
  };
}

export function getYearOptions(now = new Date(), count = 6) {
  const currentYear = now.getFullYear();
  return Array.from({ length: count }, (_, i) => currentYear - i);
}

export function getMonthRange(year, month) {
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 1));
  return {
    from: start.toISOString().slice(0, 10),
    to: end.toISOString().slice(0, 10),
  };
}

export function periodLabel(period) {
  if (!period) return "";
  if (period.month) {
    return `${MONTHS[period.month - 1]} ${period.year}`;
  }
  return String(period.year);
}

export function buildCompareChartData(result) {
  if (!result?.period1 || !result?.period2) return [];

  const period1 = result.period1.categories || [];
  const period2 = result.period2.categories || [];
  const names = [
    ...new Set([...period1.map((c) => c.name), ...period2.map((c) => c.name)]),
  ];

  const totals1 = new Map(period1.map((c) => [c.name, c.total]));
  const totals2 = new Map(period2.map((c) => [c.name, c.total]));

  return names.map((name) => ({
    name,
    period1: totals1.get(name) ?? 0,
    period2: totals2.get(name) ?? 0,
  }));
}
