import { formatCurrency, formatDate } from "../utils/format";

export default function ExpenseTable({ expenses, onEdit, onDelete, showActions = true }) {
  if (!expenses?.length) {
    return (
      <p className="text-gray-400 text-sm text-center py-8">
        No expenses found.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-200 text-left text-gray-500">
            <th className="pb-3 font-medium">Date</th>
            <th className="pb-3 font-medium">Amount</th>
            <th className="pb-3 font-medium">Category</th>
            <th className="pb-3 font-medium">Description</th>
            {showActions && <th className="pb-3 font-medium text-right">Actions</th>}
          </tr>
        </thead>
        <tbody>
          {expenses.map((exp) => (
            <tr key={exp._id} className="border-b border-gray-100">
              <td className="py-3 text-gray-700">{formatDate(exp.date)}</td>
              <td className="py-3 font-medium">{formatCurrency(exp.amount)}</td>
              <td className="py-3">
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium"
                  style={{
                    backgroundColor: exp.category?.color
                      ? exp.category.color + "20"
                      : "#f3f4f6",
                    color: exp.category?.color || "#374151",
                  }}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{
                      backgroundColor: exp.category?.color || "#9ca3af",
                    }}
                  />
                  {exp.category?.name || "Uncategorized"}
                </span>
              </td>
              <td className="py-3 text-gray-500 max-w-[200px] truncate">
                {exp.description || "—"}
              </td>
              {showActions && (
                <td className="py-3 text-right">
                  <button
                    type="button"
                    onClick={() => onEdit(exp)}
                    className="text-indigo-600 hover:text-indigo-800 text-xs font-medium mr-3"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(exp._id)}
                    className="text-red-500 hover:text-red-700 text-xs font-medium"
                  >
                    Delete
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
