import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { X } from "lucide-react";
import client from "../api/client";
import { toDateInputFromExpense, toDateInputValue } from "../utils/format";

const MAX_AMOUNT = 999999999.99;

const emptyForm = () => ({
  date: toDateInputValue(),
  amount: "",
  description: "",
  category: "",
});

export default function ExpenseForm({ expense, onClose, onSaved }) {
  const [form, setForm] = useState(emptyForm);
  const [categories, setCategories] = useState([]);
  const [categoryLoading, setCategoryLoading] = useState(true);
  const [categoryError, setCategoryError] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const submitLock = useRef(false);

  useEffect(() => {
    if (expense) {
      setForm({
        date: toDateInputFromExpense(expense.date),
        amount: String(expense.amount),
        description: expense.description || "",
        category: expense.category?._id || "",
      });
    } else {
      setForm(emptyForm());
    }
  }, [expense]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setCategoryLoading(true);
    setCategoryError("");

    client
      .get("/categories", { signal: controller.signal })
      .then(({ data }) => {
        if (active) setCategories(data);
      })
      .catch((err) => {
        if (active && err.code !== "ERR_CANCELED") {
          setCategoryError(err.response?.data?.message || "Failed to load categories");
        }
      })
      .finally(() => {
        if (active) setCategoryLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitLock.current) return;

    const amount = Number(form.amount);
    if (!form.date) {
      setError("Date is required");
      return;
    }
    if (!form.amount || !Number.isFinite(amount) || amount <= 0) {
      setError("Enter an amount greater than 0");
      return;
    }
    if (amount > MAX_AMOUNT) {
      setError(`Amount cannot exceed ${MAX_AMOUNT}`);
      return;
    }
    if (Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-8) {
      setError("Amount can have at most 2 decimal places");
      return;
    }
    if (!form.category) {
      setError("Category is required");
      return;
    }

    submitLock.current = true;
    setSaving(true);
    setError("");
    try {
      const payload = {
        date: form.date,
        amount,
        description: form.description,
        category: form.category,
      };
      if (expense) {
        await client.put(`/expenses/${expense._id}`, payload);
      } else {
        await client.post("/expenses", payload);
      }
      onSaved();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save expense");
    } finally {
      submitLock.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-xl w-full max-w-md p-6 relative max-h-[90vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
        >
          <X size={20} />
        </button>
        <h2 className="text-lg font-semibold mb-5">
          {expense ? "Edit Expense" : "Add Expense"}
        </h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Date *
            </label>
            <input
              type="date"
              required
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Amount *
            </label>
            <input
              type="number"
              required
              step="0.01"
              min="0.01"
              max={MAX_AMOUNT}
              placeholder="0.00"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Category *
            </label>
            <select
              required
              value={form.category}
              disabled={categoryLoading}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-gray-50"
            >
              <option value="">{categoryLoading ? "Loading..." : "Select category"}</option>
              {categories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
            {categoryError && <p className="text-red-500 text-xs mt-1">{categoryError}</p>}
            {!categoryLoading && !categoryError && categories.length === 0 && (
              <p className="text-xs text-amber-600 mt-1">
                No categories yet. Add one on the{" "}
                <Link to="/dashboard" className="underline font-medium">
                  Dashboard
                </Link>
                .
              </p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Description
            </label>
            <input
              type="text"
              maxLength={500}
              placeholder="Optional note..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          {error && <p className="text-red-500 text-sm">{error}</p>}
          <button
            type="submit"
            disabled={saving || categoryLoading}
            className="w-full bg-indigo-600 text-white rounded-lg py-2.5 text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
          >
            {saving ? "Saving..." : expense ? "Update" : "Add Expense"}
          </button>
        </form>
      </div>
    </div>
  );
}
