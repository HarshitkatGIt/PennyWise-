const Expense = require("../models/Expense");
const { MAX_AMOUNT } = require("../models/Expense");
const AppError = require("../utils/AppError");
const { reserveCategory, releaseCategory } = require("../utils/categoryGuard");
const { parseDateOnly } = require("../utils/dates");

const OBJECT_ID_RE = /^[0-9a-fA-F]{24}$/;
const ALLOWED_UPDATE_FIELDS = new Set(["date", "amount", "description", "category"]);

const SORT_OPTIONS = {
  date_desc: { date: -1, _id: -1 },
  date_asc: { date: 1, _id: 1 },
  amount_desc: { amount: -1, _id: -1 },
  amount_asc: { amount: 1, _id: 1 },
};

const validateAmount = (raw) => {
  if (raw === undefined || raw === null || (typeof raw === "string" && raw.trim() === "")) {
    throw new AppError("Amount is required", 400);
  }
  if (typeof raw !== "number" && typeof raw !== "string") {
    throw new AppError("Amount must be a valid number", 400);
  }

  const amount = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(amount)) {
    throw new AppError("Amount must be a valid number", 400);
  }
  if (amount <= 0) {
    throw new AppError("Amount must be greater than 0", 400);
  }
  if (amount > MAX_AMOUNT) {
    throw new AppError(`Amount cannot exceed ${MAX_AMOUNT}`, 400);
  }
  if (Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-8) {
    throw new AppError("Amount can have at most 2 decimal places", 400);
  }

  return Math.round(amount * 100) / 100;
};

const validateDescription = (raw) => {
  if (raw === undefined || raw === null) return "";
  if (typeof raw !== "string") {
    throw new AppError("Description must be text", 400);
  }
  const description = raw.trim();
  if (description.length > 500) {
    throw new AppError("Description cannot exceed 500 characters", 400);
  }
  return description;
};

const validateDate = (raw) => {
  if (raw === undefined || raw === null || raw === "") {
    throw new AppError("Date is required", 400);
  }
  const date = parseDateOnly(raw);
  if (!date) {
    throw new AppError("Date must be a valid date in YYYY-MM-DD format", 400);
  }
  return date;
};

const validateCategory = (raw) => {
  if (raw === undefined || raw === null || raw === "") {
    throw new AppError("Category is required", 400);
  }
  if (typeof raw !== "string" || !OBJECT_ID_RE.test(raw)) {
    throw new AppError("Invalid category id", 400);
  }
  return raw.toLowerCase();
};

const queryString = (value, name) => {
  if (value === undefined) return undefined;
  if (typeof value !== "string") {
    throw new AppError(`${name} must be a single string value`, 400);
  }
  return value;
};

const parsePositiveInt = (value, name, defaultValue, max) => {
  const raw = queryString(value, name);
  if (raw === undefined) return defaultValue;
  if (!/^\d+$/.test(raw)) {
    throw new AppError(`${name} must be a positive integer`, 400);
  }
  const num = Number(raw);
  if (!Number.isSafeInteger(num) || num < 1) {
    throw new AppError(`${name} must be a positive integer`, 400);
  }
  if (max && num > max) {
    throw new AppError(`${name} must be between 1 and ${max}`, 400);
  }
  return num;
};

const parseSearch = (value) => {
  const raw = queryString(value, "search");
  if (raw === undefined) return undefined;
  const search = raw.trim();
  if (!search) return undefined;
  if (search.length > 100) {
    throw new AppError("search cannot exceed 100 characters", 400);
  }
  return search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

const parseDateParam = (value, name) => {
  const raw = queryString(value, name);
  if (raw === undefined || raw === "") return undefined;
  const date = parseDateOnly(raw);
  if (!date) {
    throw new AppError(`${name} must be a valid date in YYYY-MM-DD format`, 400);
  }
  return date;
};

const create = async ({ date, amount, description, category, userId }) => {
  const cleanDate = validateDate(date);
  const cleanAmount = validateAmount(amount);
  const cleanDescription = validateDescription(description);
  const cleanCategory = validateCategory(category);

  const reserved = await reserveCategory(cleanCategory, userId);
  if (!reserved) {
    throw new AppError("Category not found", 404);
  }

  try {
    return await Expense.create({
      date: cleanDate,
      amount: cleanAmount,
      description: cleanDescription,
      category: cleanCategory,
      createdBy: userId,
    });
  } catch (err) {
    await releaseCategory(cleanCategory).catch(() => {});
    throw err;
  }
};

const getAll = async ({ userId, page, limit, search, category, sort, from, to }) => {
  const query = { createdBy: userId };

  const categoryFilter = queryString(category, "category");
  if (categoryFilter !== undefined && categoryFilter !== "") {
    if (!OBJECT_ID_RE.test(categoryFilter)) {
      throw new AppError("Invalid category id", 400);
    }
    query.category = categoryFilter.toLowerCase();
  }

  const searchPattern = parseSearch(search);
  if (searchPattern) {
    query.description = { $regex: searchPattern, $options: "i" };
  }

  const fromDate = parseDateParam(from, "from");
  const toDate = parseDateParam(to, "to");
  if (fromDate && toDate && fromDate >= toDate) {
    throw new AppError("from must be earlier than to", 400);
  }
  if (fromDate || toDate) {
    query.date = {};
    if (fromDate) query.date.$gte = fromDate;
    if (toDate) query.date.$lt = toDate;
  }

  const pageNum = parsePositiveInt(page, "page", 1);
  const limitNum = parsePositiveInt(limit, "limit", 20, 100);
  if (!Number.isSafeInteger((pageNum - 1) * limitNum)) {
    throw new AppError("page is too large", 400);
  }
  const skip = (pageNum - 1) * limitNum;

  const sortValue = queryString(sort, "sort");
  const sortKey = sortValue === undefined ? "date_desc" : sortValue;
  const sortOption = SORT_OPTIONS[sortKey];
  if (!sortOption) {
    throw new AppError(
      "sort must be one of date_desc, date_asc, amount_desc, amount_asc",
      400
    );
  }

  const [expenses, total] = await Promise.all([
    Expense.find(query)
      .populate("category", "name color")
      .sort(sortOption)
      .skip(skip)
      .limit(limitNum),
    Expense.countDocuments(query),
  ]);

  return {
    expenses,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  };
};

const getById = async (expenseId, userId) => {
  const expense = await Expense.findOne({
    _id: expenseId,
    createdBy: userId,
  }).populate("category", "name color");

  if (!expense) {
    throw new AppError("Expense not found", 404);
  }

  return expense;
};

const update = async (expenseId, userId, updates) => {
  if (!updates || typeof updates !== "object" || Array.isArray(updates)) {
    throw new AppError("Invalid update payload", 400);
  }

  const keys = Object.keys(updates);
  const invalidKey = keys.find((key) => !ALLOWED_UPDATE_FIELDS.has(key));
  if (invalidKey) {
    throw new AppError(`Field "${invalidKey}" cannot be updated`, 400);
  }
  if (keys.length === 0) {
    throw new AppError("No valid fields to update", 400);
  }

  const expense = await Expense.findOne({ _id: expenseId, createdBy: userId });
  if (!expense) {
    throw new AppError("Expense not found", 404);
  }

  const updateData = {};
  if ("date" in updates) updateData.date = validateDate(updates.date);
  if ("amount" in updates) updateData.amount = validateAmount(updates.amount);
  if ("description" in updates) updateData.description = validateDescription(updates.description);

  const oldCategoryId = String(expense.category);
  let newCategoryId = null;
  if ("category" in updates) {
    const category = validateCategory(updates.category);
    if (category !== oldCategoryId) {
      newCategoryId = category;
      updateData.category = category;
    }
  }

  if (newCategoryId) {
    const reserved = await reserveCategory(newCategoryId, userId);
    if (!reserved) {
      throw new AppError("Category not found", 404);
    }
  }

  try {
    Object.assign(expense, updateData);
    await expense.save();
  } catch (err) {
    if (newCategoryId) {
      await releaseCategory(newCategoryId).catch(() => {});
    }
    throw err;
  }

  if (newCategoryId) {
    await releaseCategory(oldCategoryId).catch(() => {});
  }

  await expense.populate("category", "name color");
  return expense;
};

const remove = async (expenseId, userId) => {
  const expense = await Expense.findOne({ _id: expenseId, createdBy: userId });
  if (!expense) {
    throw new AppError("Expense not found", 404);
  }

  const categoryId = String(expense.category);
  const result = await Expense.deleteOne({ _id: expense._id, createdBy: userId });
  if (result.deletedCount === 0) {
    throw new AppError("Expense not found", 404);
  }

  await releaseCategory(categoryId).catch(() => {});
  return { message: "Expense deleted" };
};

module.exports = { create, getAll, getById, update, remove };
