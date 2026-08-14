import { v4 as uuidv4 } from "uuid";
import bcrypt from "bcryptjs";
import { query, initializePool, getPool } from "../src/database/index.js";
import { logger } from "../src/utils/logger.js";
import dotenv from "dotenv";

dotenv.config();

/**
 * Seed the database with test data.
 * Run with: npm run db:seed
 */
async function seedDatabase() {
  try {
    const pool = initializePool();

    // Clear existing data (except fraud_rules which is set by schema)
    await query("DELETE FROM transactions");
    await query("DELETE FROM fraud_alerts");
    await query("DELETE FROM otp_tokens");
    await query("DELETE FROM payment_methods");
    await query("DELETE FROM wallets");
    await query("DELETE FROM users");

    // Create test users
    const passwordHash = await bcrypt.hash("password123", 12);

    const users = [
      { email: "alice@example.com", firstName: "Alice", lastName: "Johnson" },
      { email: "bob@example.com", firstName: "Bob", lastName: "Smith" },
      { email: "charlie@example.com", firstName: "Charlie", lastName: "Brown" },
    ];

    for (const userData of users) {
      const userId = uuidv4();
      const walletId = uuidv4();

      await query(
        `INSERT INTO users (id, email, password_hash, first_name, last_name, status, is_2fa_enabled, two_fa_verified)
         VALUES ($1, $2, $3, $4, $5, 'active', $6, $7)`,
        [userId, userData.email, passwordHash, userData.firstName, userData.lastName,
          userData.email === "alice@example.com", true]
      );

      await query(
        `INSERT INTO wallets (id, user_id, balance, currency, reserved_balance)
         VALUES ($1, $2, $3, 'USD', 0)`,
        [walletId, userId, userData.email === "alice@example.com" ? 1500.00 :
          userData.email === "bob@example.com" ? 500.00 : 250.00]
      );

      logger.info("Seeded user", { email: userData.email, userId });
    }

    // Create some sample transactions
    const aliceWallet = await query(
      `SELECT id, user_id FROM wallets w JOIN users u ON w.user_id = u.id WHERE u.email = 'alice@example.com'`
    );
    const bobWallet = await query(
      `SELECT id, user_id FROM wallets WHERE user_id = (SELECT id FROM users WHERE email = 'bob@example.com')`
    );

    if (aliceWallet.rows.length && bobWallet.rows.length) {
      const txns = [
        {
          walletId: aliceWallet.rows[0].id,
          userId: aliceWallet.rows[0].user_id,
          type: "transfer",
          amount: 100.00,
          recipientWalletId: bobWallet.rows[0].id,
          ref: "TRF-SEED-001",
        },
        {
          walletId: aliceWallet.rows[0].id,
          userId: aliceWallet.rows[0].user_id,
          type: "transfer",
          amount: 50.00,
          recipientWalletId: bobWallet.rows[0].id,
          ref: "TRF-SEED-002",
        },
        {
          walletId: aliceWallet.rows[0].id,
          userId: aliceWallet.rows[0].user_id,
          type: "deposit",
          amount: 500.00,
          recipientWalletId: null,
          ref: "DEP-SEED-001",
        },
      ];

      for (const txn of txns) {
        await query(
          `INSERT INTO transactions (id, wallet_id, user_id, type, amount, currency, status,
           fee, description, reference_number, recipient_wallet_id, balance_before, balance_after)
           VALUES ($1, $2, $3, $4, $5, 'USD', 'completed', 0, 'Seed transaction', $6, $7, $8, $9)`,
          [uuidv4(), txn.walletId, txn.userId, txn.type, txn.amount,
            txn.ref, txn.recipientWalletId, 1500.00, 1500.00]
        );
      }
    }

    logger.info("Database seeded successfully");
    await pool.end();
    process.exit(0);
  } catch (err) {
    logger.error("Seeding failed", { error: err.message });
    process.exit(1);
  }
}

seedDatabase();
