import express from "express";
import { body } from "express-validator";
import { authenticate } from "../middleware/authMiddleware.js";
import { validate, asyncHandler } from "../middleware/validationMiddleware.js";
import * as paymentController from "../controllers/paymentController.js";

const router = express.Router();

/**
 * @route POST /api/payments/intent
 * Create a payment intent for wallet top-up.
 */
router.post(
  "/intent",
  authenticate,
  [body("amount").isFloat({ min: 0.01 })],
  validate,
  asyncHandler(paymentController.createDepositIntent)
);

/**
 * @route POST /api/payments/refund
 * Refund a processed payment.
 */
router.post(
  "/refund",
  authenticate,
  [
    body("gatewayTransactionId").notEmpty(),
    body("amount").isFloat({ min: 0.01 }),
  ],
  validate,
  asyncHandler(paymentController.refund)
);

export default router;
