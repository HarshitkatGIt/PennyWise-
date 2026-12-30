const Category = require("../models/Category");
const AppError = require("../utils/AppError");

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

const create = async ({ name, color, userId }) => {
  const cleanName = typeof name === "string" ? name.trim() : "";
  if (!cleanName) {
    throw new AppError("Category name is required", 400);
  }
  if (cleanName.length > 60) {
    throw new AppError("Category name cannot exceed 60 characters", 400);
  }

  const cleanColor = color === undefined ? "#6366f1" : color;
  if (typeof cleanColor !== "string" || !HEX_COLOR_RE.test(cleanColor)) {
    throw new AppError("Color must be a valid six-digit hex color", 400);
  }

  const nameKey = cleanName.toLowerCase();
  const existing = await Category.findOne({ nameKey, createdBy: userId });
  if (existing) {
    throw new AppError("Category with this name already exists", 400);
  }

  try {
    return await Category.create({
      name: cleanName,
      nameKey,
      color: cleanColor,
      createdBy: userId,
    });
  } catch (err) {
    if (err.code === 11000) {
      throw new AppError("Category with this name already exists", 400);
    }
    throw err;
  }
};

const getAll = async (userId) => {
  return Category.find({ createdBy: userId }).sort({ nameKey: 1, _id: 1 });
};

const remove = async (categoryId, userId) => {
  const deleted = await Category.findOneAndDelete({
    _id: categoryId,
    createdBy: userId,
    expenseCount: 0,
  });

  if (deleted) {
    return { message: "Category deleted" };
  }

  const existing = await Category.findOne({ _id: categoryId, createdBy: userId });
  if (!existing) {
    throw new AppError("Category not found", 404);
  }

  throw new AppError(
    "Cannot delete a category that is used by expenses. Delete those expenses first.",
    400
  );
};

module.exports = { create, getAll, remove };
