import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import client from "../api/client";
import StatCard from "../components/StatCard";
import BarChartCard from "../components/BarChartCard";
import ExpenseTable from "../components/ExpenseTable";
import CategoryForm from "../components/CategoryForm";

export default function Dashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [showCategoryForm, setShowCategoryForm] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError("");

    Promise.all([
      client.get("/dashboard", { signal: controller.signal }),
      client.get("/categories", { signal: controller.signal }),
    ])
      .then(([dashRes, catRes]) => {
        if (!active) return;
        setDashboard(dashRes.data);
        setCategories(catRes.data);
      })
      .catch((err) => {
        if (active && err.code !== "ERR_CANCELED") {
          setDashboard(null);
          setCategories([]);
          setError(err.response?.data?.message || "Failed to load dashboard");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadKey]);

  const reload = () => setReloadKey((key) => key + 1);

  const handleDeleteCategory = async (id) => {
    if (!window.confirm("Delete this category?")) return;
    setActionError("");
    setDeletingId(id);
    try {
      await client.delete(`/categories/${id}`);
      reload();
    } catch (err) {
      setActionError(err.response?.data?.message || "Cannot delete category");
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
      </div>
    );
  }

  if (error || !dashboard) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
        <p className="text-sm text-red-600">{error || "Failed to load dashboard"}</p>
        <button
          type="button"
          onClick={reload}
          className="mt-4 bg-indigo-600 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-indigo-700"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-800">Dashboard</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="This Month" value={dashboard.monthlyTotal} format="currency" color="indigo" />
        <StatCard title="This Year" value={dashboard.yearlyTotal} format="currency" color="green" />
        <StatCard
          title="Categories"
          value={categories.length}
          subtitle="All categories"
          format="number"
          color="amber"
        />
        <StatCard
          title="Total Expenses"
          value={dashboard.totalExpenses ?? dashboard.recentExpenses?.length ?? 0}
          subtitle="All time"
          format="number"
          color="blue"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <BarChartCard
          title="Yearly Spending by Category"
          data={dashboard.categoryBreakdown || []}
        />
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-700">Categories</h3>
            <button
              type="button"
              onClick={() => setShowCategoryForm(true)}
              className="flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
            >
              <Plus size={14} />
              Add
            </button>
          </div>
          {actionError && <p className="text-red-500 text-xs mb-3">{actionError}</p>}
          <div className="space-y-2">
            {categories.map((cat) => (
              <div key={cat._id} className="flex items-center justify-between py-2">
                <div className="flex items-center gap-2">
                  <span
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: cat.color }}
                  />
                  <span className="text-sm text-gray-700">{cat.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteCategory(cat._id)}
                  disabled={deletingId === cat._id}
                  className="text-xs text-red-400 hover:text-red-600 disabled:opacity-40"
                >
                  {deletingId === cat._id ? "Deleting..." : "Delete"}
                </button>
              </div>
            ))}
            {categories.length === 0 && (
              <p className="text-sm text-gray-400">No categories yet.</p>
            )}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-gray-700">Recent Expenses</h3>
          <Link to="/expenses" className="text-xs font-medium text-indigo-600 hover:text-indigo-800">
            View all
          </Link>
        </div>
        <ExpenseTable expenses={dashboard.recentExpenses} showActions={false} />
      </div>

      {showCategoryForm && (
        <CategoryForm
          onClose={() => setShowCategoryForm(false)}
          onCreated={() => {
            setShowCategoryForm(false);
            reload();
          }}
        />
      )}
    </div>
  );
}
