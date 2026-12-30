import { describe, it, expect } from "vitest";
import {
  formatCurrency,
  formatCount,
  formatDate,
  toDateInputValue,
  toDateInputFromExpense,
} from "./format";

describe("format utilities", () => {
  it("formats currency in INR with exactly two decimals", () => {
    expect(formatCurrency(1234.5)).toBe("₹1,234.50");
    expect(formatCurrency(0)).toBe("₹0.00");
    expect(formatCurrency("250.75")).toBe("₹250.75");
    expect(formatCurrency("not-a-number")).toBe("₹0.00");
    expect(formatCurrency(null)).toBe("₹0.00");
  });

  it("formats counts without a currency symbol", () => {
    expect(formatCount(4)).toBe("4");
    expect(formatCount(1234)).toBe("1,234");
    expect(formatCount("invalid")).toBe("0");
  });

  it("formats dates in UTC so calendar dates do not shift", () => {
    expect(formatDate("2026-12-01T00:00:00.000Z")).toBe("1 Dec 2026");
    expect(formatDate("2026-12-01T23:30:00-05:00")).toBe("2 Dec 2026");
    expect(formatDate("invalid")).toBe("—");
  });

  it("creates local date-input values and preserves expense UTC dates", () => {
    expect(toDateInputValue(new Date(2026, 11, 5, 23, 59))).toBe("2026-12-05");
    expect(toDateInputFromExpense("2026-12-01T00:00:00.000Z")).toBe("2026-12-01");
    expect(toDateInputFromExpense("2026-12-01T00:00:00.000Z")).not.toBe("2026-11-30");
    expect(toDateInputFromExpense("invalid")).toBe("");
  });
});
