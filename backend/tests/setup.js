/**
 * Jest setup file (setupFiles - runs before test framework).
 * Initializes an in-memory PostgreSQL-compatible database (pg-mem)
 * and mocks the email transporter.
 */
import crypto from "crypto";
import { newDb } from "pg-mem";
import { initializePool } from "../src/database/index.js";
import { setTransporter } from "../src/services/emailService.js";

// Set test environment variables BEFORE config loads
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test_jwt_secret_key_for_testing_1234567890";
process.env.DB_HOST = "localhost";
process.env.DB_PORT = "5432";
process.env.DB_NAME = "fintech_wallet";
process.env.DB_USER = "test";
process.env.DB_PASSWORD = "test";
process.env.SMTP_HOST = "smtp.ethereal.email";
process.env.SMTP_PORT = "587";
process.env.SMTP_SECURE = "false";
process.env.SMTP_USER = "test";
process.env.SMTP_PASS = "test";
process.env.EMAIL_FROM = "test@fintech-wallet.com";
process.env.OTP_EXPIRY_MINUTES = "5";
process.env.PAYMENT_GATEWAY_KEY = "";
process.env.PAYMENT_GATEWAY_CURRENCY = "USD";
process.env.FRAUD_HIGH_AMOUNT_THRESHOLD = "1000.00";
process.env.FRAUD_DAILY_TRANSACTION_LIMIT = "10";
process.env.FRAUD_VELOCITY_WINDOW_MINUTES = "10";
process.env.FRAUD_NIGHT_HOURS_START = "2";
process.env.FRAUD_NIGHT_HOURS_END = "6";

// Create an in-memory PostgreSQL-compatible pool using pg-mem
const memDb = newDb();
// Register gen_random_uuid (used for default UUID generation)
memDb.public.registerFunction({
  name: "gen_random_uuid",
  returns: "uuid",
  implementation: () => crypto.randomUUID(),
});

// pg-mem 2.x adapter for node-postgres
const { Pool } = memDb.adapters.createPg();
const pool = new Pool();
initializePool(pool);

// Apply the simplified test schema at module load (top-level await)
// The test schema omits PL/pgSQL triggers which pg-mem cannot parse.
const fs = await import("fs");
const path = await import("path");
const schemaPath = path.join(process.cwd(), "tests", "schema-test.sql");
const schema = fs.readFileSync(schemaPath, "utf8");
await pool.query(schema);

// Mock the email transporter so no real SMTP is needed
setTransporter({
  sendMail: async (message) => ({
    messageId: "test-message-id",
    previewURL: "https://ethereal.email/message-preview",
    ...message,
  }),
  verify: (cb) => cb(null),
  close: () => {},
});

