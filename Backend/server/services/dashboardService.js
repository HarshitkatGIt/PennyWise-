const Expense = require("../models/Expense");
const config = require("../config");
const AppError = require("../utils/AppError");
const {
  parseYearPeriod,
  parseMonthPeriod,
  getMonthRange,
  getYearRange,
  getCurrentPeriod,
} = require("../utils/dates");

const getSum = async (userId, range) => {
  const result = await Expense.aggregate([
    { $match: { createdBy: userId, date: { $gte: range.start, $lt: range.end } } },
    { $group: { _id: null, total: { $sum: "$amount" } } },
    { $project: { _id: 0, total: { $round: ["$total", 2] } } },
  ]);
  return result[0]?.total || 0;
};

const getCategoryTotals = async (userId, range) => {
  return Expense.aggregate([
    { $match: { createdBy: userId, date: { $gte: range.start, $lt: range.end } } },
    { $group: { _id: "$category", total: { $sum: "$amount" } } },
    {
      $lookup: {
        from: "categories",
        localField: "_id",
        foreignField: "_id",
        as: "category",
      },
    },
    { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        name: { $ifNull: ["$category.name", "Uncategorized"] },
        color: { $ifNull: ["$category.color", "#6b7280"] },
        total: 1,
      },
    },
    {
      $group: {
        _id: { name: "$name", color: "$color" },
        total: { $sum: "$total" },
      },
    },
    {
      $project: {
        _id: 0,
        name: "$_id.name",
        color: "$_id.color",
        total: { $round: ["$total", 2] },
      },
    },
    { $sort: { total: -1, name: 1 } },
  ]);
};

const getDashboard = async (userId) => {
  const current = getCurrentPeriod(new Date(), config.timeZone);
  const monthRange = getMonthRange(current.year, current.month);
  const yearRange = getYearRange(current.year);

  const [monthlyTotal, yearlyTotal, categoryBreakdown, recentExpenses, totalExpenses] =
    await Promise.all([
      getSum(userId, monthRange),
      getSum(userId, yearRange),
      getCategoryTotals(userId, yearRange),
      Expense.find({ createdBy: userId })
        .populate("category", "name color")
        .sort({ date: -1, _id: -1 })
        .limit(5),
      Expense.countDocuments({ createdBy: userId }),
    ]);

  return {
    monthlyTotal,
    yearlyTotal,
    categoryBreakdown,
    recentExpenses,
    totalExpenses,
  };
};

const parseYear = (value, fallback) => {
  if (value === undefined || value === "") return fallback;
  const year = parseYearPeriod(value);
  if (year === null) {
    throw new AppError("year must be a four-digit year between 1900 and 9999", 400);
  }
  return year;
};

const parseMonth = (value, fallback) => {
  if (value === undefined || value === "") return fallback;
  if (typeof value !== "string" || !/^\d+$/.test(value)) {
    throw new AppError("month must be an integer between 1 and 12", 400);
  }
  const month = Number(value);
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new AppError("month must be an integer between 1 and 12", 400);
  }
  return month;
};

const getMonthlyChart = async (userId, year, month) => {
  const current = getCurrentPeriod(new Date(), config.timeZone);
  const y = parseYear(year, current.year);
  const m = parseMonth(month, current.month);
  const categories = await getCategoryTotals(userId, getMonthRange(y, m));
  return { year: y, month: m, categories };
};

const getYearlyChart = async (userId, year) => {
  const current = getCurrentPeriod(new Date(), config.timeZone);
  const y = parseYear(year, current.year);
  const range = getYearRange(y);

  const monthlyData = await Expense.aggregate([
    { $match: { createdBy: userId, date: { $gte: range.start, $lt: range.end } } },
    {
      $group: {
        _id: { month: { $month: "$date" }, category: "$category" },
        total: { $sum: "$amount" },
      },
    },
    {
      $lookup: {
        from: "categories",
        localField: "_id.category",
        foreignField: "_id",
        as: "category",
      },
    },
    { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        month: "$_id.month",
        name: { $ifNull: ["$category.name", "Uncategorized"] },
        color: { $ifNull: ["$category.color", "#6b7280"] },
        total: 1,
      },
    },
    {
      $group: {
        _id: { month: "$month", name: "$name", color: "$color" },
        total: { $sum: "$total" },
      },
    },
    {
      $project: {
        _id: 0,
        month: "$_id.month",
        name: "$_id.name",
        color: "$_id.color",
        total: { $round: ["$total", 2] },
      },
    },
    { $sort: { month: 1, total: -1, name: 1 } },
  ]);

  return { year: y, monthlyData };
};

const getCompare = async (userId, type, period1, period2) => {
  if (type === "month") {
    const p1 = parseMonthPeriod(period1);
    const p2 = parseMonthPeriod(period2);
    if (!p1 || !p2) {
      throw new AppError("period1 and period2 must use the YYYY-MM format", 400);
    }
    if (p1.year === p2.year && p1.month === p2.month) {
      throw new AppError("Select two different periods", 400);
    }

    const [data1, data2] = await Promise.all([
      getCategoryTotals(userId, getMonthRange(p1.year, p1.month)),
      getCategoryTotals(userId, getMonthRange(p2.year, p2.month)),
    ]);

    return {
      type: "month",
      period1: { year: p1.year, month: p1.month, categories: data1 },
      period2: { year: p2.year, month: p2.month, categories: data2 },
    };
  }

  if (type === "year") {
    const y1 = parseYearPeriod(period1);
    const y2 = parseYearPeriod(period2);
    if (y1 === null || y2 === null) {
      throw new AppError("period1 and period2 must be four-digit years", 400);
    }
    if (y1 === y2) {
      throw new AppError("Select two different periods", 400);
    }

    const [data1, data2] = await Promise.all([
      getCategoryTotals(userId, getYearRange(y1)),
      getCategoryTotals(userId, getYearRange(y2)),
    ]);

    return {
      type: "year",
      period1: { year: y1, categories: data1 },
      period2: { year: y2, categories: data2 },
    };
  }

  throw new AppError("Invalid comparison type. Use 'month' or 'year'.", 400);
};

module.exports = {
  getDashboard,
  getMonthlyChart,
  getYearlyChart,
  getCompare,
};
