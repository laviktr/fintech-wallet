import express from "express";
import { param, body } from "express-validator";
import { authenticate } from "../middleware/authMiddleware.js";
import { validate, asyncHandler } from "../middleware/validationMiddleware.js";
import * as fraudController from "../controllers/fraudController.js";

const router = express.Router();

/**
 * @route GET /api/fraud/alerts
 * Get all fraud alerts for the authenticated user.
 */
router.get("/alerts", authenticate, asyncHandler(fraudController.getAlerts));

/**
 * @route GET /api/fraud/alerts/:id
 * Get a specific fraud alert by ID.
 */
router.get(
  "/alerts/:id",
  authenticate,
  [param("id").isUUID()],
  validate,
  asyncHandler(fraudController.getAlert)
);

/**
 * @route POST /api/fraud/alerts/:id/acknowledge
 * Acknowledge (review/dismiss/resolve) a fraud alert.
 */
router.post(
  "/alerts/:id/acknowledge",
  authenticate,
  [param("id").isUUID(), body("action").isIn(["reviewed", "dismissed", "resolved"])],
  validate,
  asyncHandler(fraudController.acknowledgeAlert)
);

/**
 * @route GET /api/fraud/stats
 * Get fraud alert statistics.
 */
router.get("/stats", authenticate, asyncHandler(fraudController.getStats));

export default router;
