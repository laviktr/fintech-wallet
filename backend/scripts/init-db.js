import fs from "fs";
import path from "path";
import pg from "pg";
import dotenv from "dotenv";
import { logger } from "../src/utils/logger.js";

dotenv.config();

const { Pool } = pg;

async function initDatabase() {
  const pool = new Pool({
    host: process.env.DB_HOST || "localhost",
    port: parseInt(process.env.DB_PORT || "5432", 10),
    database: process.env.DB_NAME || "postgres", // Connect to default DB first
    user: process.env.DB_USER || "fintech_user",
    password: process.env.DB_PASSWORD || "fintech_secure_pass_2024",
  });

  try {
    // Drop and recreate the database (only in development)
    if (process.env.NODE_ENV === "development") {
      await pool.query(`DROP DATABASE IF EXISTS ${process.env.DB_NAME || "fintech_wallet"} WITH (FORCE)`);
      await pool.query(`CREATE DATABASE ${process.env.DB_NAME || "fintech_wallet"}`);
      logger.info("Database created", { db: process.env.DB_NAME });
    }

    await pool.end();

    // Reconnect to the new database
    const schemaPool = new Pool({
      host: process.env.DB_HOST || "localhost",
      port: parseInt(process.env.DB_PORT || "5432", 10),
      database: process.env.DB_NAME || "fintech_wallet",
      user: process.env.DB_USER || "fintech_user",
      password: process.env.DB_PASSWORD || "fintech_secure_pass_2024",
    });

    const schemaPath = path.join(path.dirname(new URL(".", import.meta.url).pathname), "..", "database", "schema.sql");
    const schema = fs.readFileSync(schemaPath, "utf8");

    await schemaPool.query(schema);
    logger.info("Schema applied successfully");

    await schemaPool.end();
    logger.info("Database initialization complete");
    process.exit(0);
  } catch (err) {
    logger.error("Database initialization failed", { error: err.message });
    process.exit(1);
  }
}

initDatabase();
