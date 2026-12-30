import { useEffect, useState } from "react";
import { Plus, Search } from "lucide-react";
import client from "../api/client";
import ExpenseTable from "../components/ExpenseTable";
import ExpenseForm from "../components/ExpenseForm";
import Pagination from "../components/Pagination";

export default function Expenses() {
  const [expenses, setExpenses] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [sort, setSort] = useState("date_desc");
  const [showForm, setShowForm] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError("");

    const params = { page, limit: 15, sort };
    if (search.trim()) params.search = search.trim();

    client
      .get("/expenses", { params, signal: controller.signal })
      .then(({ data }) => {
        if (!active) return;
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
          setExpenses([]);
          setPagination(null);
          setError(err.response?.data?.message || "Failed to load expenses");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [page, search, sort, reloadKey]);

  const reload = () => setReloadKey((key) => key + 1);

  const handleSearch = (e) => {
    e.preventDefault();
    setSearch(searchInput);
    setPage(1);
  };

  const handleEdit = (expense) => {
    setEditingExpense(expense);
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this expense?")) return;
    setActionError("");
    try {
      await client.delete(`/expenses/${id}`);
      reload();
    } catch (err) {
      setActionError(err.response?.data?.message || "Failed to delete expense");
    }
  };

  const handleSaved = () => {
    setShowForm(false);
    setEditingExpense(null);
    reload();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-800">Expenses</h1>
        <button
          type="button"
          onClick={() => {
            setEditingExpense(null);
            setShowForm(true);
          }}
          className="flex items-center gap-1.5 bg-indigo-600 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-indigo-700 transition-colors"
        >
          <Plus size={16} />
          Add Expense
        </button>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <form onSubmit={handleSearch} className="flex gap-2">
          <div className="relative">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              type="text"
              maxLength={100}
              placeholder="Search description..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 w-56"
            />
          </div>
          <button
            type="submit"
            className="px-3 py-2 bg-gray-100 rounded-lg text-sm text-gray-600 hover:bg-gray-200"
          >
            Search
          </button>
        </form>
        <select
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setPage(1);
          }}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="date_desc">Newest First</option>
          <option value="date_asc">Oldest First</option>
          <option value="amount_desc">Highest Amount</option>
          <option value="amount_asc">Lowest Amount</option>
        </select>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-5">
        {actionError && <p className="text-red-500 text-sm mb-3">{actionError}</p>}

        {loading ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
          </div>
        ) : error ? (
          <div className="text-center py-8">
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
          <ExpenseTable
            expenses={expenses}
            onEdit={handleEdit}
            onDelete={handleDelete}
          />
        )}

        {!loading && !error && pagination && (
          <Pagination page={page} pages={pagination.pages} onChange={setPage} />
        )}
      </div>

      {showForm && (
        <ExpenseForm
          expense={editingExpense}
          onClose={() => {
            setShowForm(false);
            setEditingExpense(null);
          }}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}
