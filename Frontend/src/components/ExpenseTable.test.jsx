import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import ExpenseTable from "./ExpenseTable";

const expense = {
  _id: "expense-1",
  date: "2026-12-01T00:00:00.000Z",
  amount: 1234.5,
  description: "Lunch",
  category: { name: "Food", color: "#ef4444" },
};

describe("ExpenseTable", () => {
  it("hides row actions on read-only pages", () => {
    const html = renderToStaticMarkup(
      <ExpenseTable expenses={[expense]} showActions={false} />
    );
    expect(html).toContain("1 Dec 2026");
    expect(html).toContain("₹1,234.50");
    expect(html).toContain("Food");
    expect(html).toContain("Lunch");
    expect(html).not.toContain("Edit");
    expect(html).not.toContain("Delete");
  });

  it("shows actions when explicitly enabled", () => {
    const html = renderToStaticMarkup(
      <ExpenseTable
        expenses={[expense]}
        showActions
        onEdit={() => {}}
        onDelete={() => {}}
      />
    );
    expect(html).toContain("Edit");
    expect(html).toContain("Delete");
  });

  it("renders an empty state without rows", () => {
    const html = renderToStaticMarkup(<ExpenseTable expenses={[]} showActions={false} />);
    expect(html).toContain("No expenses found.");
    expect(html).not.toContain("<table");
  });
});
