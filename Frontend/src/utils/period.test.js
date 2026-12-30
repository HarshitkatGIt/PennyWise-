import { describe, it, expect } from "vitest";
import {
  getDefaultPeriods,
  getYearOptions,
  getMonthRange,
  periodLabel,
  buildCompareChartData,
} from "./period";

describe("period utilities", () => {
  it("chooses distinct non-empty default periods for month and year comparisons", () => {
    const january = new Date(2026, 0, 15);
    expect(getDefaultPeriods("month", january)).toEqual({
      period1: "2026-01",
      period2: "2025-01",
    });
    expect(getDefaultPeriods("year", january)).toEqual({
      period1: "2026",
      period2: "2025",
    });
    const december = new Date(2026, 11, 31);
    expect(getDefaultPeriods("month", december)).toEqual({
      period1: "2026-12",
      period2: "2025-12",
    });
  });

  it("provides descending year options", () => {
    expect(getYearOptions(new Date(2026, 5, 1), 3)).toEqual([2026, 2025, 2024]);
    expect(getYearOptions(new Date(2026, 5, 1))).toHaveLength(6);
  });

  it("builds UTC half-open month ranges", () => {
    expect(getMonthRange(2026, 12)).toEqual({
      from: "2026-12-01",
      to: "2027-01-01",
    });
    expect(getMonthRange(2024, 2)).toEqual({
      from: "2024-02-01",
      to: "2024-03-01",
    });
  });

  it("labels monthly and yearly period responses", () => {
    expect(periodLabel({ year: 2026, month: 1 })).toBe("January 2026");
    expect(periodLabel({ year: 2026, month: 12 })).toBe("December 2026");
    expect(periodLabel({ year: 2026 })).toBe("2026");
    expect(periodLabel(null)).toBe("");
  });

  it("builds compare chart rows using stable period keys and zero-fills missing categories", () => {
    const result = {
      type: "month",
      period1: {
        year: 2026,
        month: 1,
        categories: [
          { name: "Food", color: "#111111", total: 100 },
          { name: "Travel", color: "#222222", total: 50 },
        ],
      },
      period2: {
        year: 2026,
        month: 2,
        categories: [
          { name: "Food", color: "#111111", total: 150 },
          { name: "Books", color: "#333333", total: 20 },
        ],
      },
    };

    expect(buildCompareChartData(result)).toEqual([
      { name: "Food", period1: 100, period2: 150 },
      { name: "Travel", period1: 50, period2: 0 },
      { name: "Books", period1: 0, period2: 20 },
    ]);
    expect(buildCompareChartData(null)).toEqual([]);
  });
});
