import { useEffect, useRef, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";
import client from "../api/client";
import { formatCurrency } from "../utils/format";
import {
  buildCompareChartData,
  getDefaultPeriods,
  getYearOptions,
  periodLabel,
} from "../utils/period";

export default function Compare() {
  const [type, setType] = useState("month");
  const [period1, setPeriod1] = useState(() => getDefaultPeriods("month").period1);
  const [period2, setPeriod2] = useState(() => getDefaultPeriods("month").period2);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const requestRef = useRef(0);

  useEffect(() => {
    return () => {
      requestRef.current += 1;
    };
  }, []);

  const invalidateResult = () => {
    requestRef.current += 1;
    setResult(null);
    setError("");
    setLoading(false);
  };

  const handleTypeChange = (nextType) => {
    const defaults = getDefaultPeriods(nextType);
    setType(nextType);
    setPeriod1(defaults.period1);
    setPeriod2(defaults.period2);
    invalidateResult();
  };

  const handleCompare = async () => {
    if (!period1 || !period2) {
      setError("Select both periods");
      return;
    }
    if (period1 === period2) {
      setError("Select two different periods");
      return;
    }

    const requestId = ++requestRef.current;
    setError("");
    setLoading(true);
    try {
      const { data } = await client.get("/dashboard/compare", {
        params: { type, period1, period2 },
      });
      if (requestId !== requestRef.current) return;
      setResult(data);
    } catch (err) {
      if (requestId !== requestRef.current) return;
      setResult(null);
      setError(err.response?.data?.message || "Failed to load comparison");
    } finally {
      if (requestId === requestRef.current) {
        setLoading(false);
      }
    }
  };

  const years = getYearOptions();
  const label1 = result ? periodLabel(result.period1) : "";
  const label2 = result ? periodLabel(result.period2) : "";
  const chartData = result ? buildCompareChartData(result) : [];

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-gray-800">Compare</h1>

      <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
        <div className="flex gap-3 items-center">
          <label className="text-sm font-medium text-gray-700" htmlFor="compare-type">
            Type:
          </label>
          <select
            id="compare-type"
            value={type}
            onChange={(e) => handleTypeChange(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="month">Month vs Month</option>
            <option value="year">Year vs Year</option>
          </select>
        </div>

        <div className="flex gap-3 items-center flex-wrap">
          <div>
            <label className="block text-xs text-gray-500 mb-1">
              {type === "month" ? "Month A" : "Year A"}
            </label>
            {type === "month" ? (
              <input
                type="month"
                value={period1}
                onChange={(e) => {
                  setPeriod1(e.target.value);
                  invalidateResult();
                }}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            ) : (
              <select
                value={period1}
                onChange={(e) => {
                  setPeriod1(e.target.value);
                  invalidateResult();
                }}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {years.map((y) => (
                  <option key={y} value={String(y)}>{y}</option>
                ))}
              </select>
            )}
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">
              {type === "month" ? "Month B" : "Year B"}
            </label>
            {type === "month" ? (
              <input
                type="month"
                value={period2}
                onChange={(e) => {
                  setPeriod2(e.target.value);
                  invalidateResult();
                }}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            ) : (
              <select
                value={period2}
                onChange={(e) => {
                  setPeriod2(e.target.value);
                  invalidateResult();
                }}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {years.map((y) => (
                  <option key={y} value={String(y)}>{y}</option>
                ))}
              </select>
            )}
          </div>
          <button
            type="button"
            onClick={handleCompare}
            disabled={loading}
            className="mt-4 bg-indigo-600 text-white rounded-lg px-5 py-2 text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
          >
            {loading ? "Loading..." : "Compare"}
          </button>
        </div>

        {error && <p className="text-red-500 text-sm">{error}</p>}
      </div>

      {result && (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">
            {label1} vs {label2}
          </h3>
          {chartData.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-16">
              No expenses in either period.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={350}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip
                  formatter={(value, name) => [formatCurrency(value), name]}
                  contentStyle={{
                    borderRadius: 8,
                    border: "1px solid #e5e7eb",
                    fontSize: 13,
                  }}
                />
                <Legend />
                <Bar dataKey="period1" name={label1} fill="#6366f1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="period2" name={label2} fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      )}
    </div>
  );
}
