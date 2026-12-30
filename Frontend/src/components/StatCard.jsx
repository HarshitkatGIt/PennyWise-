import { formatCount, formatCurrency } from "../utils/format";

export default function StatCard({ title, value, subtitle, color = "indigo", format = "text" }) {
  const colors = {
    indigo: "bg-indigo-50 text-indigo-700 border-indigo-200",
    green: "bg-green-50 text-green-700 border-green-200",
    amber: "bg-amber-50 text-amber-700 border-amber-200",
    blue: "bg-blue-50 text-blue-700 border-blue-200",
  };

  let displayValue = value;
  if (format === "currency") displayValue = formatCurrency(value);
  if (format === "number") displayValue = formatCount(value);

  return (
    <div className={`rounded-xl border p-5 ${colors[color] || colors.indigo}`}>
      <p className="text-sm font-medium opacity-75">{title}</p>
      <p className="text-2xl font-bold mt-1">{displayValue}</p>
      {subtitle && <p className="text-xs mt-1 opacity-60">{subtitle}</p>}
    </div>
  );
}
