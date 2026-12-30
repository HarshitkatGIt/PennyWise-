const app = require("./app");
const connectDB = require("./config/db");
const config = require("./config");
const mongoose = require("mongoose");

const start = async () => {
  await connectDB();
  const server = app.listen(config.port, () => {
    console.log(`Server running on port ${config.port}`);
  });

  const shutdown = async (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close(async () => {
      await mongoose.connection.close();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
};

start().catch((err) => {
  console.error("Failed to start server:", err.message);
  process.exit(1);
});
