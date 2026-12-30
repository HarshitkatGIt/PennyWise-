const mongoose = require("mongoose");

const MAX_AMOUNT = 999999999.99;

const expenseSchema = new mongoose.Schema(
  {
    date: {
      type: Date,
      required: [true, "Date is required"],
    },
    amount: {
      type: Number,
      required: [true, "Amount is required"],
      min: [0.01, "Amount must be greater than 0"],
      max: [MAX_AMOUNT, `Amount cannot exceed ${MAX_AMOUNT}`],
      validate: {
        validator(value) {
          if (!Number.isFinite(value)) return false;
          return Math.abs(value * 100 - Math.round(value * 100)) < 1e-8;
        },
        message: "Amount can have at most 2 decimal places",
      },
    },
    description: {
      type: String,
      trim: true,
      default: "",
      maxlength: [500, "Description cannot exceed 500 characters"],
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: [true, "Category is required"],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
  },
  { timestamps: true }
);

expenseSchema.index({ createdBy: 1, date: -1, _id: -1 });
expenseSchema.index({ createdBy: 1, category: 1, date: -1 });

module.exports = mongoose.model("Expense", expenseSchema);
module.exports.MAX_AMOUNT = MAX_AMOUNT;
