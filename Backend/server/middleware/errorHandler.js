const AppError = require("../utils/AppError");

const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  if (process.env.NODE_ENV !== "test") {
    console.error("Error:", err);
  }

  let statusCode = err.statusCode || err.status || 500;
  let message = "Internal server error";

  if (err instanceof AppError) {
    message = err.message;
  } else if (err.name === "ValidationError") {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((e) => e.message)
      .join(". ");
  } else if (err.code === 11000) {
    statusCode = 400;
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0];
    if (field === "email") {
      message = "Email already registered";
    } else if (field === "nameKey") {
      message = "Category with this name already exists";
    } else {
      message = `Duplicate value for ${field || "field"}`;
    }
  } else if (err.name === "CastError") {
    statusCode = 400;
    message = `Invalid ${err.path}`;
  } else if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
    statusCode = 401;
    message = "Invalid or expired token";
  } else if (err.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Invalid JSON body";
  } else if (statusCode >= 400 && statusCode < 500) {
    message = err.message || "Bad request";
  }

  res.status(statusCode).json({ message });
};

module.exports = errorHandler;
