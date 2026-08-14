import request from "supertest";
import app from "../../src/app.js";
import { clearTestData, createTestUser, generateTestToken } from "../helpers/testHelpers.js";

describe("Auth Routes Integration", () => {
  beforeAll(async () => {
    await clearTestData();
  });

  afterAll(async () => {
    await clearTestData();
  });

  describe("POST /api/auth/register", () => {
    it("should register a new user and return 201", async () => {
      const res = await request(app)
        .post("/api/auth/register")
        .send({
          email: `register-${Date.now()}@example.com`,
          password: "password123",
          firstName: "Register",
          lastName: "Test",
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.userId).toBeDefined();
      expect(res.body.data.email).toBeDefined();
    });

    it("should reject invalid email", async () => {
      const res = await request(app)
        .post("/api/auth/register")
        .send({
          email: "not-an-email",
          password: "password123",
          firstName: "Bad",
          lastName: "Email",
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it("should reject short password", async () => {
      const res = await request(app)
        .post("/api/auth/register")
        .send({
          email: "shortpass@example.com",
          password: "123",
          firstName: "Short",
          lastName: "Pass",
        });

      expect(res.status).toBe(400);
    });
  });

  describe("POST /api/auth/login", () => {
    it("should login with valid credentials", async () => {
      await createTestUser({ email: "login-test@example.com", password: "password123" });

      const res = await request(app)
        .post("/api/auth/login")
        .send({ email: "login-test@example.com", password: "password123" });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.accessToken).toBeDefined();
    });

    it("should reject invalid credentials with 401", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ email: "login-test@example.com", password: "wrongpass" });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  describe("GET /api/auth/profile", () => {
    it("should return user profile with valid token", async () => {
      const user = await createTestUser({ email: "profile-test@example.com", password: "password123" });
      const token = generateTestToken(user);

      const res = await request(app)
        .get("/api/auth/profile")
        .set("Authorization", `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.email).toBe("profile-test@example.com");
    });

    it("should return 401 without token", async () => {
      const res = await request(app).get("/api/auth/profile");
      expect(res.status).toBe(401);
    });

    it("should return 401 with invalid token", async () => {
      const res = await request(app)
        .get("/api/auth/profile")
        .set("Authorization", "Bearer invalidtoken");

      expect(res.status).toBe(401);
    });
  });

  describe("Health check", () => {
    it("should return healthy status", async () => {
      const res = await request(app).get("/health");
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.status).toBe("healthy");
    });

    it("should return 404 for unknown routes", async () => {
      const res = await request(app).get("/api/unknown");
      expect(res.status).toBe(404);
    });
  });
});
