const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const {
  parseDateOnly,
  formatDateOnlyUTC,
  parseMonthPeriod,
  parseYearPeriod,
  getMonthRange,
  getYearRange,
  getCurrentPeriod,
} = require("../server/utils/dates");

describe("date-only and period helpers", () => {
  it("parses strict YYYY-MM-DD calendar dates at UTC midnight", () => {
    const leapDay = parseDateOnly("2024-02-29");
    assert.ok(leapDay instanceof Date);
    assert.equal(leapDay.toISOString(), "2024-02-29T00:00:00.000Z");
    assert.equal(formatDateOnlyUTC(leapDay), "2024-02-29");
    assert.equal(parseDateOnly(" 2026-12-01 ")?.toISOString(), "2026-12-01T00:00:00.000Z");

    for (const value of [
      "2023-02-29",
      "2026-02-30",
      "2026-13-01",
      "2026-00-10",
      "2026-1-1",
      "01-12-2026",
      "2026-12-01T00:00:00.000Z",
      "not-a-date",
      "",
      null,
      20261201,
    ]) {
      assert.equal(parseDateOnly(value), null, JSON.stringify(value));
    }

    assert.equal(parseDateOnly("0000-01-01"), null);
    assert.equal(parseDateOnly("1899-12-31"), null);
    assert.equal(parseDateOnly("9999-12-31")?.toISOString(), "9999-12-31T00:00:00.000Z");
    assert.equal(formatDateOnlyUTC(new Date("invalid")), null);
  });

  it("parses month and year periods with explicit bounds", () => {
    assert.deepEqual(parseMonthPeriod("2026-01"), { year: 2026, month: 1 });
    assert.deepEqual(parseMonthPeriod("2026-12"), { year: 2026, month: 12 });
    assert.equal(parseYearPeriod("1900"), 1900);
    assert.equal(parseYearPeriod("9999"), 9999);

    for (const value of ["2026-00", "2026-13", "2026-1", "2026-01-01", "26-01", "", null, 202601]) {
      assert.equal(parseMonthPeriod(value), null, JSON.stringify(value));
    }
    for (const value of ["1899", "10000", "202", "abcd", "", null, 2026]) {
      assert.equal(parseYearPeriod(value), null, JSON.stringify(value));
    }
  });

  it("builds UTC half-open month and year ranges, including month rollover", () => {
    const dec = getMonthRange(2026, 12);
    assert.equal(dec.start.toISOString(), "2026-12-01T00:00:00.000Z");
    assert.equal(dec.end.toISOString(), "2027-01-01T00:00:00.000Z");

    const febLeap = getMonthRange(2024, 2);
    assert.equal(febLeap.start.toISOString(), "2024-02-01T00:00:00.000Z");
    assert.equal(febLeap.end.toISOString(), "2024-03-01T00:00:00.000Z");

    const year = getYearRange(2026);
    assert.equal(year.start.toISOString(), "2026-01-01T00:00:00.000Z");
    assert.equal(year.end.toISOString(), "2027-01-01T00:00:00.000Z");

    assert.throws(() => getMonthRange(2026, 13), RangeError);
    assert.throws(() => getYearRange(1899), RangeError);
  });

  it("derives the current period using the configured timezone", () => {
    const instant = new Date("2026-12-31T18:30:00.000Z");
    assert.deepEqual(getCurrentPeriod(instant, "UTC"), { year: 2026, month: 12 });
    assert.deepEqual(getCurrentPeriod(instant, "Asia/Kolkata"), { year: 2027, month: 1 });
    assert.deepEqual(getCurrentPeriod(instant, "America/New_York"), { year: 2026, month: 12 });
  });
});
