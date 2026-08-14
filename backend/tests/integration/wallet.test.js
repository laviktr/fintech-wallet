import request from "supertest";
import app from "../../src/app.js";
import { clearTestData, createTestUser, generateTestToken } from "../helpers/testHelpers.js";

describe("Wallet Routes Integration", () => {
  let user;
  let token;

  beforeAll(async () => {
    await clearTestData();
    user = await createTestUser({ email: "wallet-route@example.com", initialBalance: 1000.00 });
    token = generateTestToken(user);
  });

  afterAll(async () => {
    await clearTestData();
  });

  describe("GET /api/wallet/balance", () => {
    it("should return the user's wallet balance with valid token", async () => {
      const res = await request(app)
        .get("/api/wallet/balance")
        .set("Authorization", `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.balance).toBe(1000.00);
      expect(res.body.data.currency).toBe("USD");
    });

    it("should return 401 without token", async () => {
      const res = await request(app).get("/api/wallet/balance");
      expect(res.status).toBe(401);
    });
  });

  describe("GET /api/wallet/transactions", () => {
    it("should return an empty list for a user with no transactions", async () => {
      const res = await request(app)
        .get("/api/wallet/transactions")
        .set("Authorization", `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.transactions).toEqual([]);
    });
  });

  describe("POST /api/wallet/transfer", () => {
    it("should reject transfer with insufficient balance", async () => {
      const res = await request(app)
        .post("/api/wallet/transfer")
        .set("Authorization", `Bearer ${token}`)
        .send({
          recipient: "someone@example.com",
          amount: 999999,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it("should reject transfer to non-existent recipient", async () => {
      const res = await request(app)
        .post("/api/wallet/transfer")
        .set("Authorization", `Bearer ${token}`)
        .send({
          recipient: "nobody@nowhere.com",
          amount: 20,
        });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });
});
