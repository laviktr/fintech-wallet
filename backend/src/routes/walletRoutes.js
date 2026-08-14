import express from "express";
import { body, param, query } from "express-validator";
import { authenticate, require2FA } from "../middleware/authMiddleware.js";
import { validate, asyncHandler } from "../middleware/validationMiddleware.js";
import * as walletController from "../controllers/walletController.js";

const router = express.Router();

/**
 * @route GET /api/wallet/balance
 * Get the authenticated user's wallet balance.
 */
router.get("/balance", authenticate, require2FA, asyncHandler(walletController.getBalance));

/**
 * @route GET /api/wallet/transactions
 * Get transaction history with filtering and pagination.
 */
router.get("/transactions", authenticate, require2FA, asyncHandler(walletController.getTransactions));

/**
 * @route GET /api/wallet/transactions/:id
 * Get a specific transaction by ID.
 */
router.get(
  "/transactions/:id",
  authenticate,
  require2FA,
  [param("id").isUUID()],
  validate,
  asyncHandler(walletController.getTransaction)
);

/**
 * @route POST /api/wallet/transfer
 * Send money to another user (peer-to-peer).
 */
router.post(
  "/transfer",
  authenticate,
  require2FA,
  [
    body("recipient").notEmpty(),
    body("amount").isFloat({ min: 0.01 }),
    body("description").optional().isString().isLength({ max: 500 }),
  ],
  validate,
  asyncHandler(walletController.sendTransfer)
);

/**
 * @route POST /api/wallet/deposit
 * Deposit money into wallet via payment gateway.
 */
router.post(
  "/deposit",
  authenticate,
  [
    body("amount").isFloat({ min: 0.01 }),
    body("paymentMethodToken").notEmpty(),
  ],
  validate,
  asyncHandler(walletController.deposit)
);

/**
 * @route GET /api/wallet/payment-methods
 * List saved payment methods for the user.
 */
router.get("/payment-methods", authenticate, asyncHandler(walletController.getPaymentMethods));

export default router;
