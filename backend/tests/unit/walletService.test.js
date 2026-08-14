import { query } from "../../src/database/index.js";
import { clearTestData, createTestUser, createTestTransaction, generateTestToken } from "../helpers/testHelpers.js";
import {
  getWalletBalance,
  getTransactionHistory,
  getTransactionById,
} from "../../src/services/walletService.js";

describe("Wallet Service", () => {
  let user;
  let recipientUser;

  beforeAll(async () => {
    await clearTestData();
    user = await createTestUser({ email: "wallet-test@example.com", initialBalance: 1000.00 });
    recipientUser = await createTestUser({ email: "wallet-recipient@example.com", initialBalance: 500.00 });
  });

  afterAll(async () => {
    await clearTestData();
  });

  describe("getWalletBalance", () => {
    it("should return the wallet balance for a user", async () => {
      const balance = await getWalletBalance(user.id);
      expect(balance.balance).toBe(1000.00);
      expect(balance.currency).toBe("USD");
      expect(balance.available_balance).toBe(1000.00);
      expect(balance.status).toBe("active");
    });
  });

  describe("getTransactionHistory", () => {
    it("should return an empty array for a user with no transactions", async () => {
      const result = await getTransactionHistory(user.id);
      expect(result.transactions).toEqual([]);
      expect(result.pagination.total).toBe(0);
    });

    it("should return transactions with pagination", async () => {
      await createTestTransaction(user.id, user.walletId, {
        amount: 250.00,
        description: "Test transaction",
        type: "deposit",
      });

      const result = await getTransactionHistory(user.id);
      expect(result.transactions.length).toBe(1);
      expect(result.transactions[0].amount).toBe(250.00);
      expect(result.transactions[0].type).toBe("deposit");
      expect(result.pagination.total).toBe(1);
    });

    it("should be able to filter transactions by type", async () => {
      await createTestTransaction(user.id, user.walletId, {
        amount: 150.00,
        description: "Transfer out",
        type: "transfer",
      });

      const deposits = await getTransactionHistory(user.id, { type: "deposit" });
      expect(deposits.transactions.length).toBeGreaterThan(0);
      expect(deposits.transactions.every((t) => t.type === "deposit")).toBe(true);

      const transfers = await getTransactionHistory(user.id, { type: "transfer" });
      expect(transfers.transactions.every((t) => t.type === "transfer")).toBe(true);
    });
  });

  describe("getTransactionById", () => {
    it("should return a specific transaction by ID", async () => {
      const txnId = await createTestTransaction(user.id, user.walletId, {
        amount: 75.50,
        description: "Find me",
      });

      const txn = await getTransactionById(user.id, txnId);
      expect(txn.id).toBe(txnId);
      expect(txn.amount).toBe(75.50);
      expect(txn.description).toBe("Find me");
    });

    it("should throw an error for a non-existent transaction", async () => {
      await expect(getTransactionById(user.id, "00000000-0000-0000-0000-000000000000"))
        .rejects.toThrow("Transaction not found");
    });

    it("should throw an error if the transaction belongs to another user", async () => {
      const txnId = await createTestTransaction(user.id, user.walletId, {
        amount: 12.00,
        description: "Private",
      });

      await expect(getTransactionById(recipientUser.id, txnId))
        .rejects.toThrow("Transaction not found");
    });
  });

  describe("generateTestToken", () => {
    it("should generate a valid JWT", () => {
      const token = generateTestToken(user);
      expect(typeof token).toBe("string");
      expect(token.split(".").length).toBe(3);
    });
  });
});
