const jwt = require("jsonwebtoken");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const config = require("../config");

const auth = async (req, res, next) => {
  const header = req.headers.authorization;
  const match = typeof header === "string" ? /^Bearer\s+(\S+)$/i.exec(header) : null;

  if (!match) {
    return next(new AppError("Not authorized, no token", 401));
  }

  let decoded;
  try {
    decoded = jwt.verify(match[1], config.jwtSecret);
  } catch {
    return next(new AppError("Not authorized, token invalid", 401));
  }

  if (!decoded || typeof decoded !== "object" || !decoded.id) {
    return next(new AppError("Not authorized, token invalid", 401));
  }

  try {
    req.user = await User.findById(decoded.id);
  } catch (err) {
    return next(err);
  }

  if (!req.user) {
    return next(new AppError("User belonging to this token no longer exists", 401));
  }

  return next();
};

module.exports = auth;
