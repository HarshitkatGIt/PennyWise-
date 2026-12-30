const categoryService = require("../services/categoryService");
const asyncHandler = require("../utils/asyncHandler");

const create = asyncHandler(async (req, res) => {
  const { name, color } = req.body;
  const category = await categoryService.create({
    name,
    color,
    userId: req.user._id,
  });
  res.status(201).json(category);
});

const getAll = asyncHandler(async (req, res) => {
  const categories = await categoryService.getAll(req.user._id);
  res.json(categories);
});

const remove = asyncHandler(async (req, res) => {
  const result = await categoryService.remove(req.params.id, req.user._id);
  res.json(result);
});

module.exports = { create, getAll, remove };
