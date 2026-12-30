const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env"), quiet: true });

const fail = (message) => {
  throw new Error(`Configuration error: ${message}`);
};

const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  fail("JWT_SECRET is required");
}
if (jwtSecret.length < 32) {
  fail("JWT_SECRET must be at least 32 characters long");
}

const mongoUri = process.env.MONGO_URI;
if (!mongoUri) {
  fail("MONGO_URI is required");
}

const timeZone = process.env.APP_TIMEZONE || "Asia/Kolkata";
try {
  new Intl.DateTimeFormat("en-US", { timeZone }).format(new Date());
} catch {
  fail(`APP_TIMEZONE is not a valid IANA timezone: ${timeZone}`);
}

const port = Number(process.env.PORT || 5000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  fail("PORT must be an integer between 1 and 65535");
}

const clientOrigins = (process.env.CLIENT_ORIGINS || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

module.exports = {
  port,
  mongoUri,
  jwtSecret,
  jwtExpire: process.env.JWT_EXPIRE || "7d",
  clientOrigins,
  timeZone,
};
