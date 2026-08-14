import http from "http";
import dotenv from "dotenv";
import { initializePool, getPool } from "./database/index.js";
import { logger } from "./utils/logger.js";
import app from "./app.js";
import { config } from "./config/index.js";

dotenv.config();

const server = http.createServer(app);
const PORT = config.server.port;

let shuttingDown = false;

process.on("SIGTERM", () => {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info("SIGTERM received, shutting down gracefully");
  server.close(() => {
    logger.info("Process terminated");
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000);
});

process.on("unhandledRejection", (err) => {
  logger.error("Unhandled Promise rejection", { error: err.message, stack: err.stack });
});

async function start() {
  try {
    await initializePool();
    const pool = getPool();
    await pool.query("SELECT NOW()");

    server.listen(PORT, () => {
      logger.info(`Fintech Wallet Backend Server running on port ${PORT}`, {
        env: config.server.env,
        nodeVersion: process.version,
      });
    });
  } catch (err) {
    logger.error("Failed to start server", { error: err.message });
    process.exit(1);
  }
}

start();

export default server;

