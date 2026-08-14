import pg from "pg";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import { fileURLToPath } from "url";
import { newDb } from "pg-mem";
import { v4 as uuidv4 } from "uuid";
import { config } from "../config/index.js";
import { logger } from "../utils/logger.js";

const { Pool } = pg;

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let pool;
let initializationPromise = null;

/**
 * Initialize the database pool.
 *
 * - Default ("postgres"): connects to a real PostgreSQL server.
 * - "memory": creates an in-memory pg-mem database and seeds demo users. This
 *   is intended for development/demo environments without PostgreSQL. Data is
 *   not persisted and is lost when the process exits.
 * - Tests inject a custom pg-mem pool via `initializePool(customPool)`.
 */
export function initializePool(customPool = null) {
  if (customPool) {
    pool = customPool;
    initializationPromise = null;
    return pool;
  }

  // Both app.js (at module load) and server.js (at startup) call this, so share
  // a single in-flight/completed setup to avoid double-creating the database.
  if (initializationPromise) {
    return initializationPromise;
  }

  initializationPromise = (async () => {
    if (config.database.provider === "memory") {
      pool = await createMemoryPool();
      return pool;
    }

    pool = new Pool({
      host: config.database.host,
      port: config.database.port,
      database: config.database.database,
      user: config.database.user,
      password: config.database.password,
      ssl: config.database.ssl ? { rejectUnauthorized: false } : false,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });

    pool.on("error", (err) => {
      logger.error("Unexpected error on idle db client", err);
    });

    return pool;
  })();

  return initializationPromise;
}

/**
 * Build an in-memory PostgreSQL-compatible pool (pg-mem).
 * Loads the (trigger-free) schema and seeds demo users.
 */
async function createMemoryPool() {
  const memDb = newDb();

  // gen_random_uuid() is used as the default for several UUID columns.
  memDb.public.registerFunction({
    name: "gen_random_uuid",
    returns: "uuid",
    implementation: () => crypto.randomUUID(),
  });

  // DATE_TRUNC(text, timestamptz) — used by the analytics service for
  // time-series grouping. pg-mem does not implement it natively.
  memDb.public.registerFunction({
    name: "date_trunc",
    args: ["text", "timestamptz"],
    returns: "timestamptz",
    implementation: (unit, value) => {
      const d = value instanceof Date ? new Date(value.getTime()) : new Date(value);
      switch (String(unit).toLowerCase()) {
        case "year":
        case "yearly":
          return new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
        case "month":
        case "monthly":
          return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
        case "week":
        case "weekly": {
          const dow = d.getUTCDay();
          const diff = (dow + 6) % 7; // weeks start on Monday
          return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - diff));
        }
        case "day":
        case "daily":
        default:
          return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
      }
    },
  });

  const { Pool: MemoryPool } = memDb.adapters.createPg();
  const memPool = new MemoryPool();

  // pg-mem cannot parse PL/pgSQL triggers, so we use the simplified schema
  // (the same one used by the Jest test setup).
  const schemaPath = path.join(__dirname, "..", "..", "tests", "schema-test.sql");
  const schema = fs.readFileSync(schemaPath, "utf8");
  await memPool.query(schema);

  await seedDemoUsers(memPool);

  logger.warn(
    "Using in-memory PostgreSQL database (DB_PROVIDER=memory). Data resets on restart."
  );

  return memPool;
}

/**
 * Seed the in-memory database with demo accounts so the app is usable
 * immediately. Balances match the README demo accounts table.
 */
async function seedDemoUsers(db) {
  const passwordHash = await bcrypt.hash("password123", 12);

  const users = [
    { email: "alice@example.com", firstName: "Alice", lastName: "Johnson", balance: 1500.0, twoFa: true },
    { email: "bob@example.com", firstName: "Bob", lastName: "Smith", balance: 500.0, twoFa: false },
    { email: "charlie@example.com", firstName: "Charlie", lastName: "Brown", balance: 250.0, twoFa: false },
  ];

  for (const u of users) {
    const userId = uuidv4();
    const walletId = uuidv4();

    await db.query(
      `INSERT INTO users (id, email, password_hash, first_name, last_name,
        status, is_2fa_enabled, two_fa_verified)
       VALUES ($1, $2, $3, $4, $5, 'active', $6, FALSE)`,
      [userId, u.email, passwordHash, u.firstName, u.lastName, u.twoFa]
    );

    await db.query(
      `INSERT INTO wallets (id, user_id, balance, currency, reserved_balance)
       VALUES ($1, $2, $3, 'USD', 0)`,
      [walletId, userId, u.balance]
    );
  }

  logger.info("Seeded demo users", { emails: users.map((u) => u.email) });
}

/**
 * Get the current pool instance.
 */
export function getPool() {
  if (!pool) {
    initializePool();
  }
  return pool;
}

/**
 * Execute a query using the connection pool.
 */
export async function query(text, params) {
  const start = Date.now();
  const result = await getPool().query(text, params);
  const duration = Date.now() - start;
  logger.debug("Executed query", { text, duration, rows: result.rowCount });
  return result;
}

/**
 * Get a client from the pool for transactions.
 */
export async function getClient() {
  const client = await getPool().connect();
  const query = client.query.bind(client);
  const release = () => client.release();
  return { query, release, client };
}

export { pool };
