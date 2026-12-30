const Category = require("../models/Category");

const reserveCategory = (categoryId, userId) =>
  Category.findOneAndUpdate(
    { _id: categoryId, createdBy: userId },
    { $inc: { expenseCount: 1 } },
    { returnDocument: "after" }
  );

const releaseCategory = (categoryId) =>
  Category.updateOne(
    { _id: categoryId, expenseCount: { $gt: 0 } },
    { $inc: { expenseCount: -1 } }
  );

module.exports = { reserveCategory, releaseCategory };
