import { query } from "../../src/database/index.js";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";

/**
 * Create a test user in the database.
 * @param {object} overrides - Fields to override
 * @returns {Promise<{id: string, email: string, accessToken?: string}>}
 */
export async function createTestUser(overrides = {}) {
  const userId = uuidv4();
  const walletId = uuidv4();
  const email = overrides.email || `test-${Date.now()}@example.com`;
  const passwordHash = await bcrypt.hash(overrides.password || "password123", 12);

  await query(
    `INSERT INTO users (id, email, password_hash, first_name, last_name,
      status, is_2fa_enabled, two_fa_verified)
     VALUES ($1, $2, $3, $4, $5, 'active', $6, $7)`,
    [
      userId,
      email,
      passwordHash,
      overrides.firstName || "Test",
      overrides.lastName || "User",
      overrides.is2faEnabled || false,
      overrides.twoFaVerified || false,
    ]
  );

  await query(
    `INSERT INTO wallets (id, user_id, balance, currency, reserved_balance)
     VALUES ($1, $2, $3, 'USD', 0)`,
    [walletId, userId, overrides.initialBalance || 1000.0]
  );

  return { id: userId, email, walletId };
}

/**
 * Create a test transaction.
 */
export async function createTestTransaction(userId, walletId, overrides = {}) {
  const txnId = uuidv4();
  const amount = overrides.amount || 10.0;
  const type = overrides.type || "transfer";
  const status = overrides.status || "completed";

  await query(
    `INSERT INTO transactions (id, wallet_id, user_id, type, amount, currency,
     status, fee, description, reference_number, balance_before, balance_after, metadata)
     VALUES ($1, $2, $3, $4, $5, 'USD', $6, 0, $7, $8, $9, $10, $11::jsonb)`,
    [
      txnId, walletId, userId, type, amount, status,
      overrides.description || `Test ${type}`,
      overrides.referenceNumber || `TEST-${Date.now()}`,
      overrides.balanceBefore || 1000.0,
      overrides.balanceAfter || (1000.0 - amount),
      JSON.stringify(overrides.metadata || {}),
    ]
  );

  return txnId;
}

/**
 * Create a JWT token for a test user (for API testing).
 */
import jwt from "jsonwebtoken";
import { config } from "../../src/config/index.js";

export function generateTestToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      is_2fa_verified: user.twoFaVerified || false,
    },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn }
  );
}

/**
 * Clear all test data from the database.
 */
export async function clearTestData() {
  // Delete in reverse dependency order (children before parents) to satisfy
  // foreign-key constraints, e.g. fraud_alerts references transactions & users.
  await query("DELETE FROM fraud_alerts");
  await query("DELETE FROM transactions");
  await query("DELETE FROM otp_tokens");
  await query("DELETE FROM payment_methods");
  await query("DELETE FROM audit_logs");
  await query("DELETE FROM wallets");
  await query("DELETE FROM users");
  // Re-insert default fraud rules
  await query(
    `INSERT INTO fraud_rules (id, rule_type, name, description, parameters, severity) VALUES
     (gen_random_uuid(), 'high_amount', 'High Amount', 'desc', '{"threshold": 1000.00, "currency": "USD"}', 'high'),
     (gen_random_uuid(), 'velocity', 'Velocity', 'desc', '{"max_transactions": 10, "window_minutes": 10}', 'medium'),
     (gen_random_uuid(), 'night_hour', 'Night Hours', 'desc', '{"start_hour": 2, "end_hour": 6}', 'low'),
     (gen_random_uuid(), 'structuring', 'Structuring', 'desc', '{"threshold": 1000.00, "rounding_tolerance": 50.00, "count_threshold": 3}', 'high'),
     (gen_random_uuid(), 'balance_anomaly', 'Balance Anomaly', 'desc', '{"percentage_threshold": 50.0, "min_amount": 100.00}', 'medium')`
  );
}
