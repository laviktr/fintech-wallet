import axios from "axios";
import { config } from "../config/index.js";
import { logger } from "../utils/logger.js";

/**
 * Stripe-like Payment Gateway Service.
 * Handles deposits (top-ups) via external payment gateway.
 */

/**
 * Process a deposit through the payment gateway.
 * @param {number} amount - Amount to deposit
 * @param {string} paymentMethodToken - Token from the gateway (card token)
 * @returns {Promise<{id: string, status: string, amount: number}>}
 */
export async function processGatewayDeposit(amount, paymentMethodToken) {
  if (!config.paymentGateway.key) {
    // In development without a real gateway, simulate success
    logger.info("Payment gateway key not configured, simulating deposit", { amount });
    return {
      id: `sim_${Date.now()}`,
      status: "succeeded",
      amount: parseFloat(amount),
      method: "simulated",
    };
  }

  try {
    const response = await axios.post(
      `${config.paymentGateway.url}/charges`,
      {
        amount: Math.round(parseFloat(amount) * 100), // cents
        currency: config.paymentGateway.currency,
        source: paymentMethodToken,
        description: "Wallet top-up",
      },
      {
        headers: {
          Authorization: `Bearer ${config.paymentGateway.key}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        timeout: 30000,
      }
    );

    logger.info("Gateway deposit processed", { amount, gatewayId: response.data.id });
    return {
      id: response.data.id,
      status: response.data.status,
      amount: parseFloat(amount),
      method: response.data.payment_method || "unknown",
    };
  } catch (err) {
    logger.error("Gateway deposit failed", {
      error: err.message,
      amount,
      status: err.response?.status,
    });

    if (err.response?.status === 402 || err.response?.data?.decline_code) {
      throw new Error("Payment declined: insufficient funds or card issue");
    }
    throw new Error("Payment gateway error. Please try again.");
  }
}

/**
 * Create a payment intent for the frontend to collect payment details.
 * @param {number} amount
 * @param {object} options
 */
export async function createPaymentIntent(amount, options = {}) {
  if (!config.paymentGateway.key) {
    return {
      clientSecret: `sim_${Date.now()}`,
      paymentIntentId: `pi_sim_${Date.now()}`,
      amount: Math.round(parseFloat(amount) * 100),
      currency: config.paymentGateway.currency,
    };
  }

  const response = await axios.post(
    `${config.paymentGateway.url}/payment_intents`,
    {
      amount: Math.round(parseFloat(amount) * 100),
      currency: config.paymentGateway.currency,
      ...options,
    },
    {
      headers: {
        Authorization: `Bearer ${config.paymentGateway.key}`,
      },
    }
  );

  return {
    clientSecret: response.data.client_secret,
    paymentIntentId: response.data.id,
    amount: response.data.amount,
    currency: response.data.currency,
  };
}

/**
 * Refund a transaction through the payment gateway.
 */
export async function refundTransaction(gatewayTransactionId, amount) {
  if (!config.paymentGateway.key) {
    logger.info("Simulating refund", { gatewayTransactionId, amount });
    return { id: `refund_${Date.now()}`, status: "succeeded", amount };
  }

  const response = await axios.post(
    `${config.paymentGateway.url}/refunds`,
    {
      charge: gatewayTransactionId,
      amount: Math.round(parseFloat(amount) * 100),
    },
    {
      headers: { Authorization: `Bearer ${config.paymentGateway.key}` },
    }
  );

  return {
    id: response.data.id,
    status: response.data.status,
    amount: parseFloat(amount),
  };
}
