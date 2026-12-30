const mongoose = require("mongoose");
const Category = require("../server/models/Category");
const Expense = require("../server/models/Expense");
const User = require("../server/models/User");

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const DEFAULT_COLOR = "#6366f1";

const toUtcMidnight = (date) =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

async function migrate({ mongoUri, dryRun = false, logger = console } = {}) {
  const uri = mongoUri || require("../server/config").mongoUri;
  let openedConnection = false;

  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    openedConnection = true;
  }

  try {
    const categories = await Category.collection.find({}).toArray();
    const expenses = await Expense.collection
      .find({}, { projection: { date: 1, category: 1, createdBy: 1 } })
      .toArray();
    const users = await User.collection.find({}, { projection: { _id: 1 } }).toArray();
    const userIds = new Set(users.map((user) => String(user._id)));

    const categoryById = new Map();
    const duplicateGroups = new Map();
    const invalidCategories = [];

    for (const category of categories) {
      categoryById.set(String(category._id), category);
      const name = typeof category.name === "string" ? category.name.trim() : "";
      if (!name || !category.createdBy) {
        invalidCategories.push({
          id: String(category._id),
          reason: !name ? "missing name" : "missing createdBy",
        });
        continue;
      }
      const nameKey = name.toLowerCase();
      const groupKey = `${String(category.createdBy)}|${nameKey}`;
      if (!duplicateGroups.has(groupKey)) duplicateGroups.set(groupKey, []);
      duplicateGroups.get(groupKey).push({ id: String(category._id), name: category.name });
    }

    const duplicates = [...duplicateGroups.entries()]
      .filter(([, items]) => items.length > 1)
      .map(([groupKey, items]) => {
        const [createdBy, nameKey] = groupKey.split("|");
        return { createdBy, nameKey, categories: items };
      });

    if (invalidCategories.length > 0 || duplicates.length > 0) {
      const details = [];
      if (invalidCategories.length > 0) {
        details.push(`invalid categories: ${JSON.stringify(invalidCategories)}`);
      }
      if (duplicates.length > 0) {
        details.push(
          `case-insensitive duplicate category names per owner: ${JSON.stringify(duplicates)}`
        );
      }
      throw new Error(`Migration aborted before writing. Fix conflicts: ${details.join("; ")}`);
    }

    let orphanCategoryOwners = 0;
    for (const category of categories) {
      if (!userIds.has(String(category.createdBy))) orphanCategoryOwners += 1;
    }

    const expenseCounts = new Map();
    const expenseDateOps = [];
    let orphanExpenses = 0;
    let mismatchedOwnerExpenses = 0;
    let expensesScanned = 0;
    let expenseDatesNormalized = 0;
    let invalidExpenseDates = 0;

    for (const expense of expenses) {
      expensesScanned += 1;
      const category = expense.category
        ? categoryById.get(String(expense.category))
        : null;

      if (!category) {
        orphanExpenses += 1;
      } else {
        if (
          category.createdBy &&
          expense.createdBy &&
          String(category.createdBy) !== String(expense.createdBy)
        ) {
          mismatchedOwnerExpenses += 1;
        }
        const countKey = `${String(expense.category)}|${String(expense.createdBy)}`;
        expenseCounts.set(countKey, (expenseCounts.get(countKey) || 0) + 1);
      }

      if (!(expense.date instanceof Date) || Number.isNaN(expense.date.getTime())) {
        invalidExpenseDates += 1;
        continue;
      }

      const midnight = toUtcMidnight(expense.date);
      if (midnight.getTime() !== expense.date.getTime()) {
        expenseDatesNormalized += 1;
        if (!dryRun) {
          expenseDateOps.push({
            updateOne: {
              filter: { _id: expense._id },
              update: { $set: { date: midnight } },
            },
          });
        }
      }
    }

    let categoryKeysBackfilled = 0;
    let categoryCountsUpdated = 0;
    let categoryColorsSanitized = 0;
    const categoryOps = [];

    for (const category of categories) {
      const nameKey = category.name.trim().toLowerCase();
      const expenseCount =
        expenseCounts.get(`${String(category._id)}|${String(category.createdBy)}`) || 0;
      const set = {};

      if (category.nameKey !== nameKey) {
        set.nameKey = nameKey;
        categoryKeysBackfilled += 1;
      }
      if (category.expenseCount !== expenseCount) {
        set.expenseCount = expenseCount;
        categoryCountsUpdated += 1;
      }
      if (typeof category.color !== "string" || !HEX_COLOR_RE.test(category.color)) {
        set.color = DEFAULT_COLOR;
        categoryColorsSanitized += 1;
      }

      if (Object.keys(set).length > 0 && !dryRun) {
        categoryOps.push({
          updateOne: {
            filter: { _id: category._id },
            update: { $set: set },
          },
        });
      }
    }

    if (!dryRun) {
      if (categoryOps.length > 0) {
        await Category.collection.bulkWrite(categoryOps, { ordered: false });
      }
      if (expenseDateOps.length > 0) {
        await Expense.collection.bulkWrite(expenseDateOps, { ordered: false });
      }
      await Category.syncIndexes();
      await Expense.syncIndexes();
      await User.syncIndexes();
    }

    const summary = {
      dryRun,
      categoriesScanned: categories.length,
      categoryKeysBackfilled,
      categoryCountsUpdated,
      categoryColorsSanitized,
      expensesScanned,
      expenseDatesNormalized,
      invalidExpenseDates,
      orphanExpenses,
      mismatchedOwnerExpenses,
      orphanCategoryOwners,
      indexesSynced: !dryRun,
    };

    logger.log(
      `${dryRun ? "[dry-run] " : ""}Migration summary: ${JSON.stringify(summary, null, 2)}`
    );
    if (orphanExpenses > 0 || mismatchedOwnerExpenses > 0 || invalidExpenseDates > 0) {
      logger.warn(
        "Integrity warnings remain: orphaned expenses, cross-owner category references, or invalid expense dates need manual review."
      );
    }

    return summary;
  } finally {
    if (openedConnection) await mongoose.disconnect();
  }
}

if (require.main === module) {
  const dryRun = process.argv.includes("--dry-run");
  migrate({ dryRun })
    .then(() => {
      process.exitCode = 0;
    })
    .catch((error) => {
      console.error(`Migration failed: ${error.message}`);
      process.exitCode = 1;
    });
}

module.exports = { migrate };
