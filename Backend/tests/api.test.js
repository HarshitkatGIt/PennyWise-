process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-that-is-at-least-thirty-two-characters-long";
process.env.MONGO_URI = "mongodb://127.0.0.1:27017/placeholder";
process.env.APP_TIMEZONE = "Asia/Kolkata";
process.env.CLIENT_ORIGINS = "http://localhost:5173";

const { before, after, beforeEach, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");

const app = require("../server/app");
const User = require("../server/models/User");
const Category = require("../server/models/Category");
const Expense = require("../server/models/Expense");
const {
  getCurrentPeriod,
  getMonthRange,
  getYearRange,
} = require("../server/utils/dates");

let mongo;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await Promise.all([User.init(), Category.init(), Expense.init()]);
});

after(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

beforeEach(async () => {
  await Promise.all([
    Expense.deleteMany({}),
    Category.deleteMany({}),
    User.deleteMany({}),
  ]);
});

const register = async (email = "asha@example.com", name = "Asha", password = "secret123") => {
  const res = await request(app).post("/api/auth/register").send({ name, email, password });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return {
    token: res.body.token,
    user: res.body.user,
    auth: { Authorization: `Bearer ${res.body.token}` },
  };
};

const createCategory = async (auth, name = "Food", color = "#ef4444") => {
  const res = await request(app).post("/api/categories").set(auth).send({ name, color });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body;
};

const expensePayload = (categoryId, overrides = {}) => ({
  date: "2026-01-15",
  amount: 100,
  description: "Lunch",
  category: categoryId,
  ...overrides,
});

const createExpense = async (auth, categoryId, overrides = {}) => {
  const res = await request(app)
    .post("/api/expenses")
    .set(auth)
    .send(expensePayload(categoryId, overrides));
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body;
};

const dayString = (date) => date.toISOString().slice(0, 10);

describe("auth, health, and API errors", () => {
  it("registers, normalizes email, logs in, and returns a profile without secrets", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "  Asha Rao ", email: "  ASHA@Example.com ", password: "secret123" });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.email, "asha@example.com");
    assert.equal(res.body.user.name, "Asha Rao");
    assert.equal(res.body.user.password, undefined);
    assert.ok(res.body.token);

    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "ASHA@example.com", password: "secret123" });
    assert.equal(login.status, 200);
    assert.ok(login.body.token);

    const profile = await request(app)
      .get("/api/auth/profile")
      .set("Authorization", `Bearer ${login.body.token}`);
    assert.equal(profile.status, 200);
    assert.deepEqual(profile.body, {
      id: res.body.user.id,
      name: "Asha Rao",
      email: "asha@example.com",
    });
  });

  it("rejects invalid registration input and duplicate emails case-insensitively", async () => {
    const cases = [
      [{ name: " ", email: "a@example.com", password: "secret123" }, "Name is required"],
      [{ name: "A", email: "bad-email", password: "secret123" }, "valid email"],
      [{ name: "A", email: "a@example.com", password: "12345" }, "at least 6"],
      [{ name: "A", email: "a@example.com", password: "é".repeat(37) }, "72 bytes"],
      [{ name: "A".repeat(81), email: "a@example.com", password: "secret123" }, "80 characters"],
    ];
    for (const [body, expected] of cases) {
      const res = await request(app).post("/api/auth/register").send(body);
      assert.equal(res.status, 400, JSON.stringify(body));
      assert.match(res.body.message, new RegExp(expected, "i"));
    }

    await register("dup@example.com");
    const duplicate = await request(app)
      .post("/api/auth/register")
      .send({ name: "Other", email: "DUP@example.com", password: "secret123" });
    assert.equal(duplicate.status, 400);
    assert.match(duplicate.body.message, /already registered/i);
  });

  it("returns the same generic login error for unknown email and wrong password", async () => {
    await register("login@example.com", "Login User", "secret123");
    const wrongPassword = await request(app)
      .post("/api/auth/login")
      .send({ email: "login@example.com", password: "wrong-password" });
    const unknownEmail = await request(app)
      .post("/api/auth/login")
      .send({ email: "missing@example.com", password: "secret123" });

    assert.equal(wrongPassword.status, 401);
    assert.equal(unknownEmail.status, 401);
    assert.equal(wrongPassword.body.message, unknownEmail.body.message);
    assert.equal(wrongPassword.body.message, "Invalid email or password");
  });

  it("enforces strict bearer authentication and rejects deleted users", async () => {
    const user = await register();
    const noToken = await request(app).get("/api/expenses");
    assert.equal(noToken.status, 401);

    const wrongScheme = await request(app)
      .get("/api/expenses")
      .set("Authorization", `Token ${user.token}`);
    assert.equal(wrongScheme.status, 401);

    const invalidToken = await request(app)
      .get("/api/expenses")
      .set("Authorization", "Bearer not-a-real-token");
    assert.equal(invalidToken.status, 401);

    await User.deleteOne({ _id: user.user.id });
    const deletedUser = await request(app).get("/api/expenses").set(user.auth);
    assert.equal(deletedUser.status, 401);
  });

  it("returns JSON errors for malformed JSON and unknown routes, and reports health", async () => {
    const badJson = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send('{"email":');
    assert.equal(badJson.status, 400);
    assert.equal(badJson.body.message, "Invalid JSON body");

    const notFound = await request(app).get("/api/does-not-exist");
    assert.equal(notFound.status, 404);
    assert.equal(notFound.body.message, "Route not found");

    const health = await request(app).get("/api/health");
    assert.equal(health.status, 200);
    assert.deepEqual(health.body, { status: "ok", database: "connected" });
  });

  it("allows configured CORS origins only", async () => {
    const allowed = await request(app)
      .get("/api/health")
      .set("Origin", "http://localhost:5173");
    assert.equal(allowed.headers["access-control-allow-origin"], "http://localhost:5173");

    const denied = await request(app)
      .get("/api/health")
      .set("Origin", "http://evil.example.com");
    assert.equal(denied.headers["access-control-allow-origin"], undefined);
  });
});

describe("categories", () => {
  it("creates trimmed categories, enforces case-insensitive uniqueness, and validates input", async () => {
    const user = await register();
    const other = await register("other@example.com", "Other");
    const category = await createCategory(user.auth, "  Food  ", "#FF0000");
    assert.equal(category.name, "Food");
    assert.equal(category.color, "#FF0000");

    const duplicate = await request(app)
      .post("/api/categories")
      .set(user.auth)
      .send({ name: "fOoD", color: "#00ff00" });
    assert.equal(duplicate.status, 400);
    assert.match(duplicate.body.message, /already exists/i);

    const sameNameOtherUser = await request(app)
      .post("/api/categories")
      .set(other.auth)
      .send({ name: "Food" });
    assert.equal(sameNameOtherUser.status, 201);
    assert.equal(sameNameOtherUser.body.color, "#6366f1");

    for (const body of [
      { name: " " },
      { name: "x".repeat(61) },
      { name: "Books", color: "red" },
      { name: "Books", color: "#12345" },
      { name: "Books", color: "#1234567" },
    ]) {
      const res = await request(app).post("/api/categories").set(user.auth).send(body);
      assert.equal(res.status, 400, JSON.stringify(body));
    }
  });

  it("lists categories alphabetically, hides nameKey, and scopes deletion to the owner", async () => {
    const user = await register();
    const other = await register("other@example.com", "Other");
    await createCategory(user.auth, "Travel");
    await createCategory(user.auth, "books");
    const food = await createCategory(user.auth, "Food");
    const otherCategory = await createCategory(other.auth, "Other Cat");

    const list = await request(app).get("/api/categories").set(user.auth);
    assert.equal(list.status, 200);
    assert.deepEqual(list.body.map((c) => c.name), ["books", "Food", "Travel"]);
    assert.ok(list.body.every((c) => !("nameKey" in c)));

    const crossDelete = await request(app)
      .delete(`/api/categories/${otherCategory._id}`)
      .set(user.auth);
    assert.equal(crossDelete.status, 404);

    const deleted = await request(app)
      .delete(`/api/categories/${food._id}`)
      .set(user.auth);
    assert.equal(deleted.status, 200);
    assert.equal(deleted.body.message, "Category deleted");

    const missing = await request(app)
      .delete(`/api/categories/${food._id}`)
      .set(user.auth);
    assert.equal(missing.status, 404);
  });
});

describe("expenses", () => {
  it("creates an expense, maintains category counters, and blocks deleting used categories", async () => {
    const user = await register();
    const category = await createCategory(user.auth);

    const expense = await createExpense(user.auth, category._id, {
      date: "2026-01-15",
      amount: "123.45",
      description: "  Lunch  ",
    });
    assert.equal(expense.amount, 123.45);
    assert.equal(expense.description, "Lunch");
    assert.equal(expense.date, "2026-01-15T00:00:00.000Z");

    let categories = await request(app).get("/api/categories").set(user.auth);
    assert.equal(categories.body[0].expenseCount, 1);

    const blocked = await request(app)
      .delete(`/api/categories/${category._id}`)
      .set(user.auth);
    assert.equal(blocked.status, 400);
    assert.match(blocked.body.message, /cannot delete/i);

    const removedExpense = await request(app)
      .delete(`/api/expenses/${expense._id}`)
      .set(user.auth);
    assert.equal(removedExpense.status, 200);

    categories = await request(app).get("/api/categories").set(user.auth);
    assert.equal(categories.body[0].expenseCount, 0);

    const deletedCategory = await request(app)
      .delete(`/api/categories/${category._id}`)
      .set(user.auth);
    assert.equal(deletedCategory.status, 200);
  });

  it("rejects invalid amounts, dates, descriptions, and categories without leaking counters", async () => {
    const user = await register();
    const other = await register("other@example.com", "Other");
    const category = await createCategory(user.auth);
    const otherCategory = await createCategory(other.auth, "Other Food");
    const missingCategory = new mongoose.Types.ObjectId().toString();

    const invalidCases = [
      [{ amount: 0 }, /greater than 0/i],
      [{ amount: -5 }, /greater than 0/i],
      [{ amount: 1000000000 }, /cannot exceed/i],
      [{ amount: 10.999 }, /2 decimal/i],
      [{ amount: "abc" }, /valid number/i],
      [{ amount: null }, /required/i],
      [{ date: "2026-02-30" }, /valid date/i],
      [{ date: "15-01-2026" }, /valid date/i],
      [{ date: "2026-02-29" }, /valid date/i],
      [{ description: "x".repeat(501) }, /500 characters/i],
      [{ description: 42 }, /must be text/i],
      [{ category: "not-an-id" }, /invalid category id/i],
      [{ category: "" }, /category is required/i],
    ];

    for (const [override, pattern] of invalidCases) {
      const res = await request(app)
        .post("/api/expenses")
        .set(user.auth)
        .send(expensePayload(category._id, override));
      assert.equal(res.status, 400, JSON.stringify(override));
      assert.match(res.body.message, pattern);
    }

    const missing = await request(app)
      .post("/api/expenses")
      .set(user.auth)
      .send(expensePayload(missingCategory));
    assert.equal(missing.status, 404);

    const foreignCategory = await request(app)
      .post("/api/expenses")
      .set(user.auth)
      .send(expensePayload(otherCategory._id));
    assert.equal(foreignCategory.status, 404);

    const categories = await request(app).get("/api/categories").set(user.auth);
    assert.equal(categories.body[0].expenseCount, 0);

    const leapDay = await createExpense(user.auth, category._id, { date: "2024-02-29" });
    assert.equal(leapDay.date, "2024-02-29T00:00:00.000Z");
  });

  it("updates allowed fields, moves category counters, and rejects immutable or unknown fields", async () => {
    const user = await register();
    const first = await createCategory(user.auth, "Food");
    const second = await createCategory(user.auth, "Travel");
    const expense = await createExpense(user.auth, first._id, {
      date: "2026-01-15",
      amount: 100,
    });

    const updated = await request(app)
      .put(`/api/expenses/${expense._id}`)
      .set(user.auth)
      .send({
        category: second._id,
        amount: 250.5,
        description: "Train",
        date: "2026-02-01",
      });
    assert.equal(updated.status, 200, JSON.stringify(updated.body));
    assert.equal(updated.body.amount, 250.5);
    assert.equal(updated.body.description, "Train");
    assert.equal(updated.body.category._id, second._id);

    const categories = await request(app).get("/api/categories").set(user.auth);
    const byName = Object.fromEntries(categories.body.map((c) => [c.name, c.expenseCount]));
    assert.equal(byName.Food, 0);
    assert.equal(byName.Travel, 1);

    const deleteOld = await request(app).delete(`/api/categories/${first._id}`).set(user.auth);
    assert.equal(deleteOld.status, 200);
    const deleteUsed = await request(app).delete(`/api/categories/${second._id}`).set(user.auth);
    assert.equal(deleteUsed.status, 400);

    for (const body of [
      { createdBy: new mongoose.Types.ObjectId().toString() },
      { unknownField: true },
      {},
    ]) {
      const res = await request(app)
        .put(`/api/expenses/${expense._id}`)
        .set(user.auth)
        .send(body);
      assert.equal(res.status, 400, JSON.stringify(body));
    }

    const invalidAmount = await request(app)
      .put(`/api/expenses/${expense._id}`)
      .set(user.auth)
      .send({ amount: -1 });
    assert.equal(invalidAmount.status, 400);

    const categoriesAfterFailedUpdate = await request(app)
      .get("/api/categories")
      .set(user.auth);
    assert.equal(
      categoriesAfterFailedUpdate.body.find((c) => c.name === "Travel").expenseCount,
      1
    );
  });

  it("isolates users and handles invalid or missing ids", async () => {
    const owner = await register();
    const other = await register("other@example.com", "Other");
    const category = await createCategory(owner.auth);
    const expense = await createExpense(owner.auth, category._id);

    const otherList = await request(app).get("/api/expenses").set(other.auth);
    assert.equal(otherList.status, 200);
    assert.deepEqual(otherList.body.expenses, []);
    assert.equal(otherList.body.pagination.total, 0);

    for (const req of [
      request(app).get(`/api/expenses/${expense._id}`).set(other.auth),
      request(app).put(`/api/expenses/${expense._id}`).set(other.auth).send({ amount: 5 }),
      request(app).delete(`/api/expenses/${expense._id}`).set(other.auth),
    ]) {
      const res = await req;
      assert.equal(res.status, 404);
    }

    const invalidId = await request(app).get("/api/expenses/not-an-id").set(owner.auth);
    assert.equal(invalidId.status, 400);

    const missingId = await request(app)
      .get(`/api/expenses/${new mongoose.Types.ObjectId().toString()}`)
      .set(owner.auth);
    assert.equal(missingId.status, 404);

    const stillThere = await request(app).get("/api/expenses").set(owner.auth);
    assert.equal(stillThere.body.pagination.total, 1);
  });

  it("supports literal escaped search, UTC date filters, category filters, sorting, and pagination", async () => {
    const user = await register();
    const category = await createCategory(user.auth);
    const otherCategory = await createCategory(user.auth, "Other");

    const e1 = await createExpense(user.auth, category._id, {
      date: "2026-01-10",
      amount: 10,
      description: "100% coffee",
    });
    const e2 = await createExpense(user.auth, category._id, {
      date: "2026-01-11",
      amount: 20,
      description: "100 coffee",
    });
    const e3 = await createExpense(user.auth, otherCategory._id, {
      date: "2026-02-01",
      amount: 30,
      description: "a.b",
    });
    await createExpense(user.auth, otherCategory._id, {
      date: "2026-02-15",
      amount: 40,
      description: "axb",
    });

    const percent = await request(app)
      .get("/api/expenses")
      .query({ search: "100%" })
      .set(user.auth);
    assert.equal(percent.status, 200, JSON.stringify(percent.body));
    assert.deepEqual(percent.body.expenses.map((e) => e._id), [e1._id]);

    const dot = await request(app)
      .get("/api/expenses")
      .query({ search: "." })
      .set(user.auth);
    assert.deepEqual(dot.body.expenses.map((e) => e._id), [e3._id]);

    const caseInsensitive = await request(app)
      .get("/api/expenses")
      .query({ search: "COFFEE" })
      .set(user.auth);
    assert.equal(caseInsensitive.body.pagination.total, 2);

    const range = await request(app)
      .get("/api/expenses")
      .query({ from: "2026-01-11", to: "2026-02-01" })
      .set(user.auth);
    assert.deepEqual(range.body.expenses.map((e) => e._id), [e2._id]);

    const fromOnly = await request(app)
      .get("/api/expenses")
      .query({ from: "2026-02-01" })
      .set(user.auth);
    assert.equal(fromOnly.body.pagination.total, 2);

    const defaultSort = await request(app).get("/api/expenses").set(user.auth);
    assert.deepEqual(
      defaultSort.body.expenses.map((e) => e.amount),
      [40, 30, 20, 10]
    );

    const amountDesc = await request(app)
      .get("/api/expenses")
      .query({ sort: "amount_desc", limit: "2", page: "2" })
      .set(user.auth);
    assert.deepEqual(amountDesc.body.expenses.map((e) => e.amount), [20, 10]);
    assert.deepEqual(amountDesc.body.pagination, { page: 2, limit: 2, total: 4, pages: 2 });

    const byCategory = await request(app)
      .get("/api/expenses")
      .query({ category: otherCategory._id })
      .set(user.auth);
    assert.equal(byCategory.body.pagination.total, 2);
    assert.ok(byCategory.body.expenses.every((e) => e.category._id === otherCategory._id));

    const unmatchedCategory = await request(app)
      .get("/api/expenses")
      .query({ category: new mongoose.Types.ObjectId().toString() })
      .set(user.auth);
    assert.equal(unmatchedCategory.body.pagination.total, 0);
  });

  it("keeps counters consistent when category deletion races expense creation", async () => {
    const user = await register();
    const category = await createCategory(user.auth);

    const [deleteRes, ...createResults] = await Promise.all([
      request(app).delete(`/api/categories/${category._id}`).set(user.auth),
      ...Array.from({ length: 10 }, (_, index) =>
        request(app)
          .post("/api/expenses")
          .set(user.auth)
          .send(expensePayload(category._id, { amount: index + 1 }))
      ),
    ]);

    assert.ok([200, 400].includes(deleteRes.status), `delete status ${deleteRes.status}`);
    for (const res of createResults) {
      assert.ok([201, 404].includes(res.status), `create status ${res.status}`);
    }

    const storedCategory = await Category.findById(category._id);
    const actualExpenses = await Expense.countDocuments({ category: category._id });
    if (deleteRes.status === 200) {
      assert.equal(storedCategory, null);
      assert.equal(actualExpenses, 0);
      assert.ok(createResults.every((res) => res.status === 404));
    } else {
      assert.ok(storedCategory);
      assert.equal(actualExpenses, createResults.filter((res) => res.status === 201).length);
      assert.equal(storedCategory.expenseCount, actualExpenses);
    }
  });

  it("prevents orphaned expenses when category deletion races an update into it", async () => {
    const user = await register();
    const source = await createCategory(user.auth, "Source");
    const target = await createCategory(user.auth, "Target");
    const expense = await createExpense(user.auth, source._id);

    const [deleteRes, updateRes] = await Promise.all([
      request(app).delete(`/api/categories/${target._id}`).set(user.auth),
      request(app)
        .put(`/api/expenses/${expense._id}`)
        .set(user.auth)
        .send({ category: target._id }),
    ]);

    const storedExpense = await Expense.findById(expense._id);
    const storedTarget = await Category.findById(target._id);
    const storedSource = await Category.findById(source._id);

    if (deleteRes.status === 200) {
      assert.equal(updateRes.status, 404);
      assert.equal(storedTarget, null);
      assert.equal(String(storedExpense.category), source._id);
      assert.equal(storedSource.expenseCount, 1);
    } else {
      assert.equal(deleteRes.status, 400);
      assert.equal(updateRes.status, 200);
      assert.ok(storedTarget);
      assert.equal(String(storedExpense.category), target._id);
      assert.equal(storedTarget.expenseCount, 1);
      assert.equal(storedSource.expenseCount, 0);
    }
  });

  it("rejects invalid query parameters with 400", async () => {
    const user = await register();
    const category = await createCategory(user.auth);
    await createExpense(user.auth, category._id);

    const badQueries = [
      { page: "0" },
      { page: "1.5" },
      { page: "abc" },
      { limit: "0" },
      { limit: "101" },
      { sort: "newest" },
      { from: "2026-02-30" },
      { to: "not-a-date" },
      { from: "2026-02-01", to: "2026-02-01" },
      { from: "2026-02-02", to: "2026-02-01" },
      { category: "bad-id" },
      { search: "x".repeat(101) },
    ];

    for (const query of badQueries) {
      const res = await request(app).get("/api/expenses").query(query).set(user.auth);
      assert.equal(res.status, 400, JSON.stringify(query));
    }

    const repeatedSearch = await request(app)
      .get("/api/expenses?search=food&search=lunch")
      .set(user.auth);
    assert.equal(repeatedSearch.status, 400);
  });
});

describe("dashboard, charts, and comparison", () => {
  it("computes UTC period-bounded current totals, breakdowns, and totals count", async () => {
    const user = await register();
    const food = await createCategory(user.auth, "Food");
    const travel = await createCategory(user.auth, "Travel");

    const now = new Date();
    const current = getCurrentPeriod(now, "Asia/Kolkata");
    const currentRange = getMonthRange(current.year, current.month);
    const currentFirst = dayString(currentRange.start);
    const currentLast = dayString(new Date(currentRange.end.getTime() - 86400000));

    let prevYear = current.year;
    let prevMonth = current.month - 1;
    if (prevMonth === 0) {
      prevMonth = 12;
      prevYear -= 1;
    }
    const prevRange = getMonthRange(prevYear, prevMonth);
    const prevLast = dayString(new Date(prevRange.end.getTime() - 86400000));

    await createExpense(user.auth, food._id, { date: currentFirst, amount: 10.1 });
    await createExpense(user.auth, travel._id, { date: currentLast, amount: 20.2 });
    await createExpense(user.auth, food._id, { date: prevLast, amount: 100 });
    await createExpense(user.auth, food._id, {
      date: `${current.year - 2}-06-15`,
      amount: 1000,
    });

    const dashboard = await request(app).get("/api/dashboard").set(user.auth);
    assert.equal(dashboard.status, 200, JSON.stringify(dashboard.body));
    const body = dashboard.body;

    assert.equal(body.monthlyTotal, 30.3);
    const prevCountsInYear = prevYear === current.year;
    assert.equal(body.yearlyTotal, prevCountsInYear ? 130.3 : 30.3);
    assert.equal(body.totalExpenses, 4);
    assert.equal(body.recentExpenses.length, 4);
    assert.equal(body.recentExpenses[0].amount, 20.2);

    const breakdown = Object.fromEntries(body.categoryBreakdown.map((c) => [c.name, c.total]));
    assert.equal(breakdown.Food, prevCountsInYear ? 110.1 : 10.1);
    assert.equal(breakdown.Travel, 20.2);

    const monthlyChart = await request(app)
      .get("/api/dashboard/monthly-chart")
      .query({ year: current.year, month: current.month })
      .set(user.auth);
    assert.equal(monthlyChart.status, 200);
    const monthlyTotals = Object.fromEntries(
      monthlyChart.body.categories.map((c) => [c.name, c.total])
    );
    assert.deepEqual(monthlyTotals, { Food: 10.1, Travel: 20.2 });
  });

  it("attributes expenses by UTC month and year boundaries and keeps future dates period-bounded", async () => {
    const user = await register();
    const category = await createCategory(user.auth);
    await createExpense(user.auth, category._id, { date: "2026-01-31", amount: 100 });
    await createExpense(user.auth, category._id, { date: "2026-02-01", amount: 200 });
    await createExpense(user.auth, category._id, { date: "2027-01-15", amount: 300 });

    const jan = await request(app)
      .get("/api/dashboard/monthly-chart")
      .query({ year: 2026, month: 1 })
      .set(user.auth);
    assert.deepEqual(jan.body, {
      year: 2026,
      month: 1,
      categories: [{ name: "Food", color: "#ef4444", total: 100 }],
    });

    const feb = await request(app)
      .get("/api/dashboard/monthly-chart")
      .query({ year: 2026, month: 2 })
      .set(user.auth);
    assert.equal(feb.body.categories[0].total, 200);

    const dec = await request(app)
      .get("/api/dashboard/monthly-chart")
      .query({ year: 2026, month: 12 })
      .set(user.auth);
    assert.deepEqual(dec.body.categories, []);

    const jan2027 = await request(app)
      .get("/api/dashboard/monthly-chart")
      .query({ year: 2027, month: 1 })
      .set(user.auth);
    assert.equal(jan2027.body.categories[0].total, 300);

    const yearly = await request(app)
      .get("/api/dashboard/yearly-chart")
      .query({ year: 2026 })
      .set(user.auth);
    assert.equal(yearly.status, 200);
    assert.deepEqual(yearly.body, {
      year: 2026,
      monthlyData: [
        { month: 1, name: "Food", color: "#ef4444", total: 100 },
        { month: 2, name: "Food", color: "#ef4444", total: 200 },
      ],
    });
  });

  it("returns nested compare responses and validates compare/chart query input", async () => {
    const user = await register();
    const food = await createCategory(user.auth, "Food");
    const travel = await createCategory(user.auth, "Travel");
    await createExpense(user.auth, food._id, { date: "2025-03-01", amount: 30 });
    await createExpense(user.auth, food._id, { date: "2026-01-15", amount: 100 });
    await createExpense(user.auth, food._id, { date: "2026-02-10", amount: 150 });
    await createExpense(user.auth, travel._id, { date: "2026-02-20", amount: 50 });

    const months = await request(app)
      .get("/api/dashboard/compare")
      .query({ type: "month", period1: "2026-01", period2: "2026-02" })
      .set(user.auth);
    assert.equal(months.status, 200, JSON.stringify(months.body));
    assert.deepEqual(months.body, {
      type: "month",
      period1: {
        year: 2026,
        month: 1,
        categories: [{ name: "Food", color: "#ef4444", total: 100 }],
      },
      period2: {
        year: 2026,
        month: 2,
        categories: [
          { name: "Food", color: "#ef4444", total: 150 },
          { name: "Travel", color: "#ef4444", total: 50 },
        ],
      },
    });

    const years = await request(app)
      .get("/api/dashboard/compare")
      .query({ type: "year", period1: "2026", period2: "2025" })
      .set(user.auth);
    assert.equal(years.status, 200);
    assert.equal(years.body.type, "year");
    assert.equal(years.body.period1.year, 2026);
    assert.deepEqual(
      years.body.period1.categories.map((c) => [c.name, c.total]),
      [["Food", 250], ["Travel", 50]]
    );
    assert.deepEqual(
      years.body.period2.categories.map((c) => [c.name, c.total]),
      [["Food", 30]]
    );

    const badQueries = [
      { type: "month", period1: "2026-01", period2: "2026-01" },
      { type: "month", period1: "2026-13", period2: "2026-02" },
      { type: "month", period1: "2026-01" },
      { type: "year", period1: "2026", period2: "2026" },
      { type: "year", period1: "26", period2: "2025" },
      { type: "week", period1: "2026-01", period2: "2026-02" },
      {},
    ];
    for (const query of badQueries) {
      const res = await request(app).get("/api/dashboard/compare").query(query).set(user.auth);
      assert.equal(res.status, 400, JSON.stringify(query));
    }

    for (const query of [
      { year: "2026", month: "0" },
      { year: "2026", month: "13" },
      { year: "99" },
      { year: "abcd" },
    ]) {
      const monthly = await request(app)
        .get("/api/dashboard/monthly-chart")
        .query(query)
        .set(user.auth);
      assert.equal(monthly.status, 400, JSON.stringify(query));
    }

    const badYear = await request(app)
      .get("/api/dashboard/yearly-chart")
      .query({ year: "20265" })
      .set(user.auth);
    assert.equal(badYear.status, 400);
  });

  it("surfaces orphaned-category expenses as Uncategorized", async () => {
    const user = await register();
    const category = await createCategory(user.auth, "Food");
    await createExpense(user.auth, category._id, { date: "2026-04-10", amount: 42.5 });
    await Category.collection.deleteOne({ _id: new mongoose.Types.ObjectId(category._id) });

    const chart = await request(app)
      .get("/api/dashboard/monthly-chart")
      .query({ year: 2026, month: 4 })
      .set(user.auth);
    assert.equal(chart.status, 200);
    assert.deepEqual(chart.body.categories, [
      { name: "Uncategorized", color: "#6b7280", total: 42.5 },
    ]);

    const list = await request(app).get("/api/expenses").set(user.auth);
    assert.equal(list.status, 200);
    assert.equal(list.body.expenses[0].category, null);
  });
});
