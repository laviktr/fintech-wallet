import { createPaymentIntent, refundTransaction } from "../services/paymentService.js";
import { ApiError } from "../utils/errorHandler.js";

/**
 * Payment Controller - handles payment gateway HTTP requests.
 */

/**
 * Create a payment intent for wallet top-up.
 * The frontend uses the clientSecret to collect payment details via Stripe Elements.
 */
export async function createDepositIntent(req, res, next) {
  try {
    const { amount } = req.body;
    const result = await createPaymentIntent(parseFloat(amount));
    res.json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Refund a transaction (admin/special action).
 */
export async function refund(req, res, next) {
  try {
    const { gatewayTransactionId, amount } = req.body;
    if (!gatewayTransactionId) {
      return next(new ApiError("Gateway transaction ID is required", 400));
    }

    const result = await refundTransaction(gatewayTransactionId, parseFloat(amount));
    res.json({
      success: true,
      message: "Refund processed",
      data: result,
    });
  } catch (err) {
    next(err);
  }
}
