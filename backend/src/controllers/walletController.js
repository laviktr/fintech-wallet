import * as walletService from "../services/walletService.js";
import { ApiError } from "../utils/errorHandler.js";

/**
 * Wallet Controller - handles wallet HTTP requests.
 */

export async function getBalance(req, res, next) {
  try {
    const balance = await walletService.getWalletBalance(req.user.id);
    res.json({ success: true, data: balance });
  } catch (err) {
    next(err);
  }
}

export async function getTransactions(req, res, next) {
  try {
    const { page, limit, type, status, startDate, endDate, search } = req.query;
    const result = await walletService.getTransactionHistory(req.user.id, {
      page: parseInt(page, 10) || 1,
      limit: parseInt(limit, 10) || 20,
      type,
      status,
      startDate,
      endDate,
      search,
    });
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function getTransaction(req, res, next) {
  try {
    const { id } = req.params;
    const transaction = await walletService.getTransactionById(req.user.id, id);
    res.json({ success: true, data: transaction });
  } catch (err) {
    if (err.message === "Transaction not found") {
      return next(new ApiError(err.message, 404));
    }
    next(err);
  }
}

export async function sendTransfer(req, res, next) {
  try {
    const ipAddress = req.ip || req.connection.remoteAddress;
    const { recipient, amount, description } = req.body;

    const result = await walletService.transfer(
      req.user.id,
      recipient,
      parseFloat(amount),
      description,
      ipAddress
    );

    res.status(201).json({
      success: true,
      message: "Transfer completed successfully",
      data: {
        transactionId: result.transactionId,
        referenceNumber: result.referenceNumber,
        balance: result.balance,
        recipientBalance: result.recipientBalance,
      },
    });
  } catch (err) {
    if (err.message === "Insufficient balance") {
      return next(new ApiError(err.message, 400));
    }
    if (err.message === "Recipient not found") {
      return next(new ApiError(err.message, 404));
    }
    if (err.message === "Cannot transfer to yourself") {
      return next(new ApiError(err.message, 400));
    }
    next(err);
  }
}

export async function deposit(req, res, next) {
  try {
    const ipAddress = req.ip || req.connection.remoteAddress;
    const { amount, paymentMethodToken } = req.body;

    const result = await walletService.deposit(
      req.user.id,
      parseFloat(amount),
      paymentMethodToken,
      ipAddress
    );

    res.status(201).json({
      success: true,
      message: "Deposit completed successfully",
      data: { transactionId: result.transactionId, balance: result.balance },
    });
  } catch (err) {
    next(err);
  }
}

export async function getPaymentMethods(req, res, next) {
  try {
    res.json({ success: true, data: [] });
  } catch (err) {
    next(err);
  }
}
