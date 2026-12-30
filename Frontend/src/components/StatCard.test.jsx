import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import StatCard from "./StatCard";

describe("StatCard", () => {
  it("renders counts as plain numbers without a currency symbol", () => {
    const html = renderToStaticMarkup(
      <StatCard title="Total Expenses" value={1234} format="number" />
    );
    expect(html).toContain("Total Expenses");
    expect(html).toContain(">1,234<");
    expect(html).not.toContain("₹");
  });

  it("renders currency values formatted as INR", () => {
    const html = renderToStaticMarkup(
      <StatCard title="This Month" value={1234.5} format="currency" />
    );
    expect(html).toContain("₹1,234.50");
  });

  it("keeps plain text values unchanged by default", () => {
    const html = renderToStaticMarkup(<StatCard title="Category" value="Food" />);
    expect(html).toContain(">Food<");
    expect(html).not.toContain("₹");
  });
});
