import { useEffect, useState } from "react";
import client from "../api/client";
import BarChartCard from "../components/BarChartCard";
import ExpenseTable from "../components/ExpenseTable";
import Pagination from "../components/Pagination";
import { MONTHS, getMonthRange } from "../utils/period";

export default function History() {
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [month, setMonth] = useState(() => new Date().getMonth() + 1);
  const [page, setPage] = useState(1);
  const [chartData, setChartData] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError("");

    const range = getMonthRange(year, month);
    Promise.all([
      client.get("/dashboard/monthly-chart", {
        params: { year, month },
        signal: controller.signal,
      }),
      client.get("/expenses", {
        params: { from: range.from, to: range.to, page, limit: 15, sort: "date_desc" },
        signal: controller.signal,
      }),
    ])
      .then(([chartRes, expRes]) => {
        if (!active) return;
        setChartData(chartRes.data);
        const data = expRes.data;
        if (data.pagination.pages === 0 && page !== 1) {
          setExpenses([]);
          setPagination(data.pagination);
          setPage(1);
          return;
        }
        if (data.pagination.pages > 0 && page > data.pagination.pages) {
          setExpenses([]);
          setPagination(data.pagination);
          setPage(data.pagination.pages);
          return;
        }
        setExpenses(data.expenses);
        setPagination(data.pagination);
      })
      .catch((err) => {
        if (active && err.code !== "ERR_CANCELED") {
          setChartData(null);
          setExpenses([]);
          setPagination(null);
          setError(err.response?.data?.message || "Failed to load history");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [year, month, page, reloadKey]);

  const reload = () => setReloadKey((key) => key + 1);

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 6 }, (_, i) => currentYear - i);
  if (!years.includes(year)) {
    years.push(year);
    years.sort((a, b) => b - a);
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-gray-800">History</h1>

      <div className="flex gap-3 flex-wrap">
        <select
          value={year}
          onChange={(e) => {
            setYear(Number(e.target.value));
            setPage(1);
          }}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {years.map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
        <select
          value={month}
          onChange={(e) => {
            setMonth(Number(e.target.value));
            setPage(1);
          }}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {MONTHS.map((name, i) => (
            <option key={i + 1} value={i + 1}>{name}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
        </div>
      ) : error ? (
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
          <p className="text-sm text-red-600">{error}</p>
          <button
            type="button"
            onClick={reload}
            className="mt-3 bg-indigo-600 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-indigo-700"
          >
            Retry
          </button>
        </div>
      ) : (
        <>
          <BarChartCard
            title={`${MONTHS[month - 1]} ${year} — Spending by Category`}
            data={chartData?.categories || []}
          />

          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h3 className="text-sm font-semibold text-gray-700 mb-4">
              Expenses — {MONTHS[month - 1]} {year}
            </h3>
            <ExpenseTable expenses={expenses} showActions={false} />
            {pagination && (
              <Pagination page={page} pages={pagination.pages} onChange={setPage} />
            )}
          </div>
        </>
      )}
    </div>
  );
}
