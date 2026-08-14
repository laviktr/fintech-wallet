import { query } from "../../src/database/index.js";
import { clearTestData, createTestUser, createTestTransaction } from "../helpers/testHelpers.js";
import {
  getDashboardStats,
  getSpendingByCategory,
  getTopRecipients,
  getTopTransactions,
} from "../../src/services/analyticsService.js";

describe("Analytics Service", () => {
  let user;
  let recipient;

  beforeAll(async () => {
    await clearTestData();
    user = await createTestUser({ email: "analytics-owner@example.com", initialBalance: 5000.00 });
    recipient = await createTestUser({ email: "analytics-recipient@example.com", initialBalance: 100.00 });
  });

  afterAll(async () => {
    await clearTestData();
  });

  describe("getDashboardStats", () => {
    it("should return wallet balance and zero stats for new user", async () => {
      const stats = await getDashboardStats(user.id);
      expect(stats.balance).toBe(5000.00);
      expect(stats.currency).toBe("USD");
      expect(stats.stats.totalTransactions).toBeDefined();
    });
  });

  describe("getSpendingByCategory", () => {
    it("should return spending grouped by transaction type", async () => {
      await createTestTransaction(user.id, user.walletId, { type: "transfer", amount: 200.00 });
      await createTestTransaction(user.id, user.walletId, { type: "transfer", amount: 300.00 });
      await createTestTransaction(user.id, user.walletId, { type: "deposit", amount: 500.00 });

      const spending = await getSpendingByCategory(user.id, "monthly");
      expect(Array.isArray(spending)).toBe(true);

      const transfer = spending.find((s) => s.type === "transfer");
      expect(transfer).toBeDefined();
      expect(transfer.count).toBe(2);
      expect(transfer.totalAmount).toBeCloseTo(500.00, 2);

      const deposit = spending.find((s) => s.type === "deposit");
      expect(deposit).toBeDefined();
    });
  });

  describe("getTopRecipients", () => {
    it("should return users who received the most money", async () => {
      // Create outgoing transfers to recipient
      await query(
        `INSERT INTO transactions (id, wallet_id, user_id, type, amount, currency,
         status, fee, description, reference_number, recipient_wallet_id, balance_before, balance_after, sender_wallet_id)
         VALUES (gen_random_uuid(), $1, $2, 'transfer', 100.00, 'USD', 'completed',
         0, 'To recipient', 'ANA-1', $3, 200, 100, $1)`,
        [user.walletId, user.id, recipient.walletId]
      );

      const top = await getTopRecipients(user.id, 5);
      expect(Array.isArray(top)).toBe(true);
      expect(top.some((r) => r.email === "analytics-recipient@example.com")).toBe(true);
    });
  });

  describe("getTopTransactions", () => {
    it("should return the largest transactions", async () => {
      await createTestTransaction(user.id, user.walletId, { amount: 999.99, type: "transfer" });
      await createTestTransaction(user.id, user.walletId, { amount: 5.00, type: "deposit" });

      const top = await getTopTransactions(user.id, 3);
      expect(Array.isArray(top)).toBe(true);
      expect(top.length).toBeGreaterThan(0);
      expect(top[0].amount).toBeGreaterThanOrEqual(top[top.length - 1].amount);
    });
  });
});
