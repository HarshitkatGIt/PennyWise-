const expenseService = require("../services/expenseService");
const asyncHandler = require("../utils/asyncHandler");

const create = asyncHandler(async (req, res) => {
  const { date, amount, description, category } = req.body;
  const expense = await expenseService.create({
    date,
    amount,
    description,
    category,
    userId: req.user._id,
  });
  res.status(201).json(expense);
});

const getAll = asyncHandler(async (req, res) => {
  const { page, limit, search, category, sort, from, to } = req.query;
  const result = await expenseService.getAll({
    userId: req.user._id,
    page,
    limit,
    search,
    category,
    sort,
    from,
    to,
  });
  res.json(result);
});

const getById = asyncHandler(async (req, res) => {
  const expense = await expenseService.getById(req.params.id, req.user._id);
  res.json(expense);
});

const update = asyncHandler(async (req, res) => {
  const expense = await expenseService.update(
    req.params.id,
    req.user._id,
    req.body
  );
  res.json(expense);
});

const remove = asyncHandler(async (req, res) => {
  const result = await expenseService.remove(req.params.id, req.user._id);
  res.json(result);
});

module.exports = { create, getAll, getById, update, remove };
