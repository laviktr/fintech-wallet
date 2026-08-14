import { query, getClient } from "../database/index.js";
import { logger } from "../utils/logger.js";
import { generateReferenceNumber } from "../utils/referenceGenerator.js";
import { v4 as uuidv4 } from "uuid";
import { processGatewayDeposit } from "./paymentService.js";
import { runFraudChecks } from "./fraudService.js";

/**
 * Get the wallet balance for a user.
 */
export async function getWalletBalance(userId) {
  const result = await query(
    `SELECT id, balance, currency, reserved_balance, status
     FROM wallets WHERE user_id = $1`,
    [userId]
  );
  if (result.rows.length === 0) {
    throw new Error("Wallet not found");
  }
  const wallet = result.rows[0];
  return {
    id: wallet.id,
    balance: parseFloat(wallet.balance),
    currency: wallet.currency,
    available_balance: parseFloat(wallet.balance) - parseFloat(wallet.reserved_balance),
    reserved_balance: parseFloat(wallet.reserved_balance),
    status: wallet.status,
  };
}

/**
 * Get transaction history for a user with pagination and filtering.
 */
export async function getTransactionHistory(userId, options = {}) {
  const {
    page = 1,
    limit = 20,
    type = null,
    status = null,
    startDate = null,
    endDate = null,
    search = null,
  } = options;

  const offset = (page - 1) * limit;
  const conditions = ["t.user_id = $1"];
  const params = [userId];
  let paramIndex = 2;

  if (type) {
    conditions.push(`t.type = $${paramIndex}`);
    params.push(type);
    paramIndex++;
  }
  if (status) {
    conditions.push(`t.status = $${paramIndex}`);
    params.push(status);
    paramIndex++;
  }
  if (startDate) {
    conditions.push(`t.created_at >= $${paramIndex}`);
    params.push(startDate);
    paramIndex++;
  }
  if (endDate) {
    conditions.push(`t.created_at <= $${paramIndex}`);
    params.push(endDate);
    paramIndex++;
  }
  if (search) {
    conditions.push(`(t.description ILIKE $${paramIndex} OR t.reference_number ILIKE $${paramIndex})`);
    params.push(`%${search}%`);
    paramIndex++;
  }

  const whereClause = conditions.join(" AND ");
  const countResult = await query(
    `SELECT COUNT(*) as total FROM transactions t WHERE ${whereClause}`,
    params
  );
  const total = parseInt(countResult.rows[0].total, 10);

  const result = await query(
    `SELECT t.id, t.type, t.amount, t.currency, t.status, t.fee,
            t.description, t.reference_number, t.balance_before, t.balance_after,
            t.metadata, t.created_at
     FROM transactions t
     WHERE ${whereClause}
     ORDER BY t.created_at DESC
     LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
    [...params, limit, offset]
  );

  const transactions = result.rows.map((t) => ({
    id: t.id,
    type: t.type,
    amount: parseFloat(t.amount),
    currency: t.currency,
    status: t.status,
    fee: parseFloat(t.fee),
    description: t.description,
    referenceNumber: t.reference_number,
    balanceBefore: parseFloat(t.balance_before),
    balanceAfter: parseFloat(t.balance_after),
    metadata: t.metadata || {},
    createdAt: t.created_at,
  }));

    return {
    transactions,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

/**
 * Deposit money into a wallet via a payment gateway.
 */
export async function deposit(userId, amount, paymentMethodToken, ipAddress) {
  if (amount <= 0) {
    throw new Error("Deposit amount must be greater than zero");
  }

  const client = await getClient();
  try {
    await client.query("BEGIN");

    const wallet = await client.query(
      "SELECT id, balance FROM wallets WHERE user_id = $1 FOR UPDATE",
      [userId]
    );
    if (wallet.rows.length === 0) throw new Error("Wallet not found");

    const walletId = wallet.rows[0].id;
    const currentBalance = parseFloat(wallet.rows[0].balance);

    const txnId = uuidv4();
    await client.query(
      `INSERT INTO transactions (id, wallet_id, user_id, type, amount, fee,
       description, balance_before, balance_after, status)
       VALUES ($1, $2, $3, 'deposit', $4, 0, 'Deposit via payment gateway',
       $5, $5, 'pending')`,
      [txnId, walletId, userId, parseFloat(amount), currentBalance]
    );

    await client.query("COMMIT");

    // Process payment via gateway (outside transaction)
    const paymentResult = await processGatewayDeposit(parseFloat(amount), paymentMethodToken);

    await client.query("BEGIN");
    const newBalance = currentBalance + parseFloat(amount);
    await client.query(
      "UPDATE wallets SET balance = $1 WHERE id = $2",
      [newBalance, walletId]
    );
    await client.query(
      "UPDATE transactions SET status = 'completed', balance_after = $1, metadata = $2 WHERE id = $3",
      [newBalance, JSON.stringify({ gateway_txn_id: paymentResult.id, gateway_status: paymentResult.status }), txnId]
    );
    await client.query("COMMIT");

        logger.info("Deposit completed", { userId, amount, txnId });
    return { transactionId: txnId, balance: newBalance };
  } catch (err) {
    await client.query("ROLLBACK");
    logger.error("Deposit failed", { error: err.message, userId, amount });
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Transfer money between wallets (peer-to-peer payment).
 * Includes fraud detection checks.
 */
export async function transfer(userId, recipientIdentifier, amount, description, ipAddress) {
  if (amount <= 0) {
    throw new Error("Transfer amount must be greater than zero");
  }

  const client = await getClient();
  try {
    await client.query("BEGIN");

    const senderWallet = await client.query(
      "SELECT id, balance FROM wallets WHERE user_id = $1 FOR UPDATE",
      [userId]
    );
    if (senderWallet.rows.length === 0) throw new Error("Sender wallet not found");
    if (parseFloat(senderWallet.rows[0].balance) < amount) {
      throw new Error("Insufficient balance");
    }

    let recipientWallet;
    if (recipientIdentifier.includes("@")) {
      recipientWallet = await client.query(
        `SELECT w.id, w.balance, w.user_id FROM wallets w
         JOIN users u ON w.user_id = u.id WHERE u.email = $1 AND u.deleted_at IS NULL FOR UPDATE`,
        [recipientIdentifier.toLowerCase()]
      );
    } else {
      recipientWallet = await client.query(
        "SELECT id, balance, user_id FROM wallets WHERE id = $1 FOR UPDATE",
        [recipientIdentifier]
      );
    }
    if (recipientWallet.rows.length === 0) throw new Error("Recipient not found");
    if (recipientWallet.rows[0].user_id === userId) {
      throw new Error("Cannot transfer to yourself");
    }

    const senderId = senderWallet.rows[0].id;
    const recipientId = recipientWallet.rows[0].id;
    const senderBalance = parseFloat(senderWallet.rows[0].balance);
    const recipientBalance = parseFloat(recipientWallet.rows[0].balance);

    const txnId = uuidv4();
    const recipientTxnId = uuidv4();
    const referenceNumber = await generateReferenceNumber("transfer");
    // Each ledger row needs a unique reference_number (the column is UNIQUE);
    // the sender and recipient entries of one transfer are linked via metadata.
    const recipientReferenceNumber = await generateReferenceNumber("transfer");

    const newSenderBalance = senderBalance - amount;
    const newRecipientBalance = recipientBalance + amount;

    await client.query("UPDATE wallets SET balance = $1 WHERE id = $2", [newSenderBalance, senderId]);
    await client.query("UPDATE wallets SET balance = $1 WHERE id = $2", [newRecipientBalance, recipientId]);

    await client.query(
      `INSERT INTO transactions (id, wallet_id, user_id, type, amount, fee,
       description, reference_number, recipient_wallet_id, balance_before, balance_after, status, metadata)
       VALUES ($1, $2, $3, 'transfer', $4, 0, $5, $6, $7, $8, $9, 'completed', $10::jsonb)`,
      [txnId, senderId, userId, parseFloat(amount),
        description || "Peer-to-peer transfer", referenceNumber,
        recipientId, senderBalance, newSenderBalance,
        JSON.stringify({ ip_address: ipAddress, recipient_reference: recipientReferenceNumber })]
    );

    await client.query(
      `INSERT INTO transactions (id, wallet_id, user_id, type, amount, fee,
       description, reference_number, sender_wallet_id, balance_before, balance_after, status, metadata)
       VALUES ($1, $2, $3, 'transfer', $4, 0, $5, $6, $7, $8, $9, 'completed', $10::jsonb)`,
      [recipientTxnId, recipientId, recipientWallet.rows[0].user_id, parseFloat(amount),
        description || "Received from peer", recipientReferenceNumber,
        senderId, recipientBalance, newRecipientBalance,
        JSON.stringify({ sender_id: userId, transfer_reference: referenceNumber })]
    );

    await client.query("COMMIT");

    runFraudChecks(userId, txnId, {
      amount,
      type: "transfer",
      ipAddress,
      recipientId: recipientWallet.rows[0].user_id,
    }).catch((err) => logger.error("Fraud check failed", { error: err.message }));

    logger.info("Transfer completed", {
      userId,
      recipientId: recipientWallet.rows[0].user_id,
      amount,
      txnId,
    });

    return {
      transactionId: txnId,
      referenceNumber,
      balance: newSenderBalance,
      recipientBalance: newRecipientBalance,
    };
    } catch (err) {
    await client.query("ROLLBACK");
    logger.error("Transfer failed", { error: err.message, userId, amount });
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Get transaction details by ID.
 */
export async function getTransactionById(userId, transactionId) {
  const result = await query(
    `SELECT id, type, amount, currency, status, fee,
            description, reference_number, balance_before, balance_after,
            metadata, created_at, updated_at
     FROM transactions WHERE id = $1 AND user_id = $2`,
    [transactionId, userId]
  );
  if (result.rows.length === 0) {
    throw new Error("Transaction not found");
  }
  const t = result.rows[0];
  return {
    id: t.id,
    type: t.type,
    amount: parseFloat(t.amount),
    currency: t.currency,
    status: t.status,
    fee: parseFloat(t.fee),
    description: t.description,
    referenceNumber: t.reference_number,
    balanceBefore: parseFloat(t.balance_before),
    balanceAfter: parseFloat(t.balance_after),
    metadata: t.metadata || {},
    createdAt: t.created_at,
    updatedAt: t.updated_at,
  };
}



