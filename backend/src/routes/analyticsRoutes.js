import express from "express";
import { query } from "express-validator";
import { authenticate } from "../middleware/authMiddleware.js";
import { validate, asyncHandler } from "../middleware/validationMiddleware.js";
import * as analyticsController from "../controllers/analyticsController.js";

const router = express.Router();

/**
 * @route GET /api/analytics/dashboard
 * Get dashboard statistics (balance, txn counts, totals).
 */
router.get("/dashboard", authenticate, asyncHandler(analyticsController.getDashboard));

/**
 * @route GET /api/analytics/spending-by-category
 * Get spending breakdown by transaction type.
 */
router.get("/spending-by-category", authenticate, asyncHandler(analyticsController.getSpendingByCategory));

/**
 * @route GET /api/analytics/spending-over-time
 * Get spending trend data over time for charting.
 */
router.get("/spending-over-time", authenticate, asyncHandler(analyticsController.getSpendingOverTime));

/**
 * @route GET /api/analytics/top-recipients
 * Get the top users the authenticated user has sent money to.
 */
router.get("/top-recipients", authenticate, asyncHandler(analyticsController.getTopRecipients));

/**
 * @route GET /api/analytics/top-transactions
 * Get the largest transactions.
 */
router.get("/top-transactions", authenticate, asyncHandler(analyticsController.getTopTransactions));

/**
 * @route GET /api/analytics/balance-history
 * Get balance history over time for charting.
 */
router.get("/balance-history", authenticate, asyncHandler(analyticsController.getBalanceHistory));

/**
 * @route GET /api/analytics/summary
 * Get a combined analytics summary.
 */
router.get("/summary", authenticate, asyncHandler(analyticsController.getSummary));

export default router;
