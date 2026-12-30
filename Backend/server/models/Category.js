const mongoose = require("mongoose");

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Category name is required"],
      trim: true,
      maxlength: [60, "Category name cannot exceed 60 characters"],
    },
    nameKey: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      select: false,
    },
    color: {
      type: String,
      default: "#6366f1",
      match: [HEX_COLOR_RE, "Color must be a valid six-digit hex color"],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    expenseCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

categorySchema.pre("validate", function () {
  if (typeof this.name === "string") {
    this.nameKey = this.name.trim().toLowerCase();
  }
});

categorySchema.index({ nameKey: 1, createdBy: 1 }, { unique: true });

module.exports = mongoose.model("Category", categorySchema);
module.exports.HEX_COLOR_RE = HEX_COLOR_RE;
