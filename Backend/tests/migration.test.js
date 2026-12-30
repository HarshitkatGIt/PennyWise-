const { before, after, beforeEach, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");

const User = require("../server/models/User");
const Category = require("../server/models/Category");
const Expense = require("../server/models/Expense");
const { migrate } = require("../scripts/migrate");

let mongo;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri(), { autoIndex: false });
});

after(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

beforeEach(async () => {
  await mongoose.connection.db.dropDatabase();
});

const insertLegacyUser = async () => {
  const result = await User.collection.insertOne({
    name: "Asha",
    email: "asha@example.com",
    password: "legacy-hash",
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  return result.insertedId;
};

const insertLegacyCategory = async (createdBy, overrides = {}) => {
  const doc = {
    _id: new mongoose.Types.ObjectId(),
    name: "Food",
    color: "#ef4444",
    createdBy,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
  await Category.collection.insertOne(doc);
  return doc._id;
};

const insertLegacyExpense = async (createdBy, category, overrides = {}) => {
  const doc = {
    _id: new mongoose.Types.ObjectId(),
    date: new Date("2026-01-15T00:00:00.000Z"),
    amount: 10,
    description: "Legacy",
    category,
    createdBy,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
  await Expense.collection.insertOne(doc);
  return doc._id;
};

describe("legacy data migration", () => {
  it("backfills name keys and counts, normalizes dates/colors, and syncs indexes", async () => {
    const userId = await insertLegacyUser();
    const foodId = await insertLegacyCategory(userId, { name: "Food", color: "red" });
    const travelId = await insertLegacyCategory(userId, {
      name: "Travel",
      color: "#22c55e",
    });
    const oldId = await insertLegacyCategory(userId, { name: "Old" });
    await Category.collection.createIndex(
      { name: 1, createdBy: 1 },
      { unique: true, name: "name_1_createdBy_1" }
    );

    const timedExpenseId = await insertLegacyExpense(userId, foodId, {
      date: new Date("2026-01-15T13:45:00.000Z"),
    });
    await insertLegacyExpense(userId, foodId);
    await insertLegacyExpense(userId, travelId);
    await insertLegacyExpense(userId, new mongoose.Types.ObjectId());

    const logs = [];
    const logger = {
      log: (...args) => logs.push(args.join(" ")),
      warn: (...args) => logs.push(args.join(" ")),
    };

    const summary = await migrate({ mongoUri: mongo.getUri(), logger });
    assert.deepEqual(summary, {
      dryRun: false,
      categoriesScanned: 3,
      categoryKeysBackfilled: 3,
      categoryCountsUpdated: 3,
      categoryColorsSanitized: 1,
      expensesScanned: 4,
      expenseDatesNormalized: 1,
      invalidExpenseDates: 0,
      orphanExpenses: 1,
      mismatchedOwnerExpenses: 0,
      orphanCategoryOwners: 0,
      indexesSynced: true,
    });
    assert.ok(logs.some((line) => /Integrity warnings remain/.test(line)));

    const food = await Category.collection.findOne({ _id: foodId });
    assert.equal(food.nameKey, "food");
    assert.equal(food.expenseCount, 2);
    assert.equal(food.color, "#6366f1");
    assert.equal(food.name, "Food");

    const travel = await Category.collection.findOne({ _id: travelId });
    assert.equal(travel.nameKey, "travel");
    assert.equal(travel.expenseCount, 1);
    assert.equal(travel.color, "#22c55e");

    const old = await Category.collection.findOne({ _id: oldId });
    assert.equal(old.nameKey, "old");
    assert.equal(old.expenseCount, 0);

    const normalized = await Expense.collection.findOne({ _id: timedExpenseId });
    assert.equal(normalized.date.toISOString(), "2026-01-15T00:00:00.000Z");

    const indexes = await Category.collection.indexes();
    assert.ok(!indexes.some((index) => index.name === "name_1_createdBy_1"));
    assert.ok(
      indexes.some(
        (index) =>
          index.unique &&
          index.key.nameKey === 1 &&
          index.key.createdBy === 1
      )
    );

    const secondSummary = await migrate({ mongoUri: mongo.getUri(), logger });
    assert.equal(secondSummary.categoryKeysBackfilled, 0);
    assert.equal(secondSummary.categoryCountsUpdated, 0);
    assert.equal(secondSummary.categoryColorsSanitized, 0);
    assert.equal(secondSummary.expenseDatesNormalized, 0);
    assert.equal(secondSummary.expensesScanned, 4);
  });

  it("does not write anything in dry-run mode", async () => {
    const userId = await insertLegacyUser();
    const categoryId = await insertLegacyCategory(userId, { name: "Food", color: "red" });
    const expenseId = await insertLegacyExpense(userId, categoryId, {
      date: new Date("2026-01-15T13:45:00.000Z"),
    });

    const summary = await migrate({
      mongoUri: mongo.getUri(),
      dryRun: true,
      logger: { log() {}, warn() {} },
    });
    assert.equal(summary.dryRun, true);
    assert.equal(summary.categoryKeysBackfilled, 1);
    assert.equal(summary.expenseDatesNormalized, 1);
    assert.equal(summary.categoryColorsSanitized, 1);
    assert.equal(summary.indexesSynced, false);

    const category = await Category.collection.findOne({ _id: categoryId });
    assert.equal(category.nameKey, undefined);
    assert.equal(category.expenseCount, undefined);
    assert.equal(category.color, "red");

    const expense = await Expense.collection.findOne({ _id: expenseId });
    assert.equal(expense.date.toISOString(), "2026-01-15T13:45:00.000Z");
  });

  it("aborts before writing when case-insensitive duplicate names exist per owner", async () => {
    const userId = await insertLegacyUser();
    const foodId = await insertLegacyCategory(userId, { name: "Food" });
    const duplicateId = await insertLegacyCategory(userId, { name: "food" });
    const expenseId = await insertLegacyExpense(userId, foodId, {
      date: new Date("2026-01-15T13:45:00.000Z"),
    });

    await assert.rejects(
      () =>
        migrate({
          mongoUri: mongo.getUri(),
          logger: { log() {}, warn() {} },
        }),
      /duplicate category names/i
    );

    const categories = await Category.collection.find({}).toArray();
    assert.equal(categories.length, 2);
    assert.ok(categories.every((category) => category.nameKey === undefined));
    assert.ok(categories.every((category) => category.expenseCount === undefined));

    const expense = await Expense.collection.findOne({ _id: expenseId });
    assert.equal(expense.date.toISOString(), "2026-01-15T13:45:00.000Z");

    await Category.collection.deleteOne({ _id: duplicateId });
    const summary = await migrate({
      mongoUri: mongo.getUri(),
      logger: { log() {}, warn() {} },
    });
    assert.equal(summary.categoryKeysBackfilled, 1);
  });
});
