import { query } from "../../src/database/index.js";
import {
  clearTestData,
  createTestUser,
  createTestTransaction,
} from "../helpers/testHelpers.js";
import { v4 as uuidv4 } from "uuid";
import {
  runFraudChecks,
  createFraudAlert,
  getFraudAlerts,
  acknowledgeFraudAlert,
} from "../../src/services/fraudService.js";

describe("Fraud Detection Service", () => {
  let user;

  beforeAll(async () => {
    await clearTestData();
    user = await createTestUser({ email: "fraud-test@example.com", initialBalance: 5000.00 });
  });

  afterAll(async () => {
    await clearTestData();
  });

  describe("High Amount Rule", () => {
        it("should create a high-amount alert when amount exceeds threshold", async () => {
      const txnId = await createTestTransaction(user.id, user.walletId, {
        amount: 1500.00,
        type: "transfer",
        referenceNumber: "HF-1",
        balanceBefore: 5000.0,
        balanceAfter: 3500.0,
      });

      await runFraudChecks(user.id, txnId, { amount: 1500.00, type: "transfer" });

      const alerts = await getFraudAlerts(user.id);
      const highAmountAlerts = alerts.filter((a) => a.ruleType === "high_amount");
      expect(highAmountAlerts.length).toBeGreaterThanOrEqual(1);
      expect(highAmountAlerts[0].severity).toBe("high");
    });

    it("should NOT create a high-amount alert for small transactions", async () => {
      const before = (await query("SELECT COUNT(*) FROM fraud_alerts")).rows[0].count;
            const txnId = await createTestTransaction(user.id, user.walletId, { amount: 50.00, referenceNumber: "SM-1" });

      await runFraudChecks(user.id, txnId, { amount: 50.00, type: "transfer" });

      const after = (await query("SELECT COUNT(*) FROM fraud_alerts")).rows[0].count;
      expect(parseInt(after, 10)).toBe(parseInt(before, 10));
    });
  });

  describe("Transaction Velocity Rule", () => {
    it("should create an alert when transactions exceed the rate limit", async () => {
      // Create 10 recent transactions to trigger velocity (daily limit is 10)
      let txnId = null;
      for (let i = 0; i < 10; i++) {
                txnId = await createTestTransaction(user.id, user.walletId, { amount: 100.00, referenceNumber: `VEL-${i}` });
      }

      await runFraudChecks(user.id, txnId, { amount: 10.00, type: "transfer" });

      const alerts = await getFraudAlerts(user.id);
      const velocityAlerts = alerts.filter((a) => a.ruleType === "velocity");
      expect(velocityAlerts.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe("Fraud Alert Management", () => {
    it("should create and retrieve a fraud alert", async () => {
      await createFraudAlert(
        user.id, null, "velocity", "medium",
        "Test velocity alert", "Test description", { test: true }, 50
      );

      const alerts = await getFraudAlerts(user.id);
      const created = alerts.find((a) => a.title === "Test velocity alert");
      expect(created).toBeDefined();
      expect(created.severity).toBe("medium");
      expect(created.riskScore).toBe(50);
    });

    it("should acknowledge a fraud alert as resolved", async () => {
      await createFraudAlert(
        user.id, null, "balance_anomaly", "medium",
        "Acknowledge me", "Test", {}, 40
      );

      const alerts = await getFraudAlerts(user.id);
      const alert = alerts.find((a) => a.title === "Acknowledge me");
      expect(alert).toBeDefined();

      const result = await acknowledgeFraudAlert(user.id, alert.id, "resolved");
      expect(result.status).toBe("resolved");
      expect(result.isResolved).toBe(true);
    });

    it("should reject invalid acknowledge actions", async () => {
      await expect(acknowledgeFraudAlert(user.id, uuidv4(), "invalid-action"))
        .rejects.toThrow(/Invalid action/);
    });
  });
});
