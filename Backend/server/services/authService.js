const User = require("../models/User");
const generateToken = require("../utils/generateToken");
const AppError = require("../utils/AppError");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const normalizeEmail = (value) => (typeof value === "string" ? value.trim().toLowerCase() : "");

const register = async ({ name, email, password }) => {
  const cleanName = typeof name === "string" ? name.trim() : "";
  if (!cleanName) {
    throw new AppError("Name is required", 400);
  }
  if (cleanName.length > 80) {
    throw new AppError("Name cannot exceed 80 characters", 400);
  }

  const cleanEmail = normalizeEmail(email);
  if (!cleanEmail) {
    throw new AppError("Email is required", 400);
  }
  if (cleanEmail.length > 254 || !EMAIL_RE.test(cleanEmail)) {
    throw new AppError("Please provide a valid email", 400);
  }

  if (typeof password !== "string" || password.length < 6) {
    throw new AppError("Password must be at least 6 characters", 400);
  }
  if (Buffer.byteLength(password, "utf8") > 72) {
    throw new AppError("Password cannot exceed 72 bytes", 400);
  }

  const existingUser = await User.findOne({ email: cleanEmail });
  if (existingUser) {
    throw new AppError("Email already registered", 400);
  }

  const user = await User.create({ name: cleanName, email: cleanEmail, password });
  const token = generateToken(user._id);

  return {
    token,
    user: { id: user._id, name: user.name, email: user.email },
  };
};

const login = async ({ email, password }) => {
  const cleanEmail = normalizeEmail(email);
  if (!cleanEmail || typeof password !== "string" || !password) {
    throw new AppError("Email and password are required", 400);
  }

  const user = await User.findOne({ email: cleanEmail }).select("+password");
  if (!user) {
    throw new AppError("Invalid email or password", 401);
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new AppError("Invalid email or password", 401);
  }

  const token = generateToken(user._id);

  return {
    token,
    user: { id: user._id, name: user.name, email: user.email },
  };
};

const getProfile = async (userId) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError("User not found", 404);
  }
  return { id: user._id, name: user.name, email: user.email };
};

module.exports = { register, login, getProfile };
