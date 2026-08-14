import { query } from "../database/index.js";
import { logger } from "../utils/logger.js";
import { config } from "../config/index.js";
import { v4 as uuidv4 } from "uuid";

/**
 * Fraud Detection Service - Rule-based engine.
 */

/**
 * Main entry point - run all fraud checks for a transaction.
 */
export async function runFraudChecks(userId, transactionId, transactionData = {}) {
  const { amount, type, ipAddress, recipientId } = transactionData;

  const checks = [
    runHighAmountCheck(userId, transactionId, amount, type, ipAddress),
    runVelocityCheck(userId, transactionId, amount, ipAddress),
    runNightHourCheck(userId, transactionId, amount, ipAddress),
    runStructuringCheck(userId, transactionId, amount),
    runBalanceAnomalyCheck(userId, transactionId, amount),
  ];

  const results = await Promise.allSettled(checks);
  results.forEach((result, index) => {
    if (result.status === "rejected") {
      logger.error("Fraud check failed", {
        error: result.reason?.message || result.reason, check: index,
        userId, transactionId,
      });
    }
  });
  logger.info("Fraud checks completed", { userId, transactionId });
}

/**
 * Rule: High Amount - single transaction exceeds threshold.
 */
async function runHighAmountCheck(userId, transactionId, amount, type, ipAddress) {
  const threshold = config.fraud.highAmountThreshold;
  const parsedAmount = parseFloat(amount);
  if (parsedAmount >= threshold) {
    const riskScore = Math.min(100, 60 + (parsedAmount / threshold) * 10);
    await createFraudAlert(
      userId, transactionId, "high_amount", "high",
      "High-value transaction detected",
      `A ${type} of $${parsedAmount.toFixed(2)} was made, exceeding the threshold of $${threshold.toFixed(2)}.`,
      { amount: parsedAmount, threshold, type, ip_address: ipAddress || null },
      riskScore
    );
    logger.warn("Fraud alert: high amount", { userId, amount: parsedAmount, transactionId });
  }
}

/**
 * Rule: Velocity - too many transactions within a time window.
 */
async function runVelocityCheck(userId, transactionId, amount, ipAddress) {
  const windowMinutes = config.fraud.velocityWindowMinutes;
  const maxTransactions = config.fraud.dailyTransactionLimit;
  const windowStart = new Date(Date.now() - windowMinutes * 60 * 1000);

  const result = await query(
    `SELECT COUNT(*) as txn_count, COALESCE(SUM(amount), 0) as total_amount
     FROM transactions WHERE user_id = $1 AND created_at >= $2 AND status = 'completed'`,
    [userId, windowStart]
  );

  const count = parseInt(result.rows[0].txn_count, 10);
  const totalAmount = parseFloat(result.rows[0].total_amount);
  const totalCount = count + 1;

  if (totalCount >= maxTransactions) {
    const riskScore = Math.min(100, 50 + (totalCount / maxTransactions) * 20);
    await createFraudAlert(
      userId, transactionId, "velocity", "medium",
      "Unusual transaction frequency",
      `${totalCount} transactions in the last ${windowMinutes} minutes (limit: ${maxTransactions}). Total: $${totalAmount.toFixed(2)}.`,
      { transaction_count: totalCount, max_allowed: maxTransactions, window_minutes: windowMinutes, total_amount: totalAmount, ip_address: ipAddress || null },
      riskScore
    );
        logger.warn("Fraud alert: velocity exceeded", { userId, count: totalCount, transactionId });
  }
}

/**
 * Rule: Night Hours - transactions during unusual hours (2AM-6AM).
 */
async function runNightHourCheck(userId, transactionId, amount, ipAddress) {
  const startHour = config.fraud.nightHoursStart;
  const endHour = config.fraud.nightHoursEnd;
  const hour = new Date().getHours();

  let inNightWindow = false;
  if (startHour <= endHour) {
    inNightWindow = hour >= startHour && hour < endHour;
  } else {
    inNightWindow = hour >= startHour || hour < endHour;
  }

  if (inNightWindow) {
    await createFraudAlert(
      userId, transactionId, "night_hour", "low",
      "Late-night transaction",
      `Transaction of $${parseFloat(amount).toFixed(2)} at ${hour}:00 (flagged hours: ${startHour}:00-${endHour}:00).`,
      { amount: parseFloat(amount), hour, start_hour: startHour, end_hour: endHour },
      25
    );
    logger.info("Fraud alert: night hour transaction", { userId, hour, transactionId });
  }
}

/**
 * Rule: Structuring - multiple near-threshold (round) amount transactions.
 */
async function runStructuringCheck(userId, transactionId, amount) {
  const threshold = config.fraud.highAmountThreshold;
  const roundingTolerance = 50;
  const countThreshold = 3;
  const parsedAmount = parseFloat(amount);

  const distanceToThreshold = Math.abs(parsedAmount - threshold);
  if (distanceToThreshold > roundingTolerance) return;

  const windowStart = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const result = await query(
    `SELECT COUNT(*) as count FROM transactions WHERE user_id = $1
     AND type = 'transfer' AND status = 'completed' AND created_at >= $2
     AND ABS(amount - $3) <= $4`,
    [userId, windowStart, threshold, roundingTolerance]
  );

  const count = parseInt(result.rows[0].count, 10) + 1;
  if (count >= countThreshold) {
    await createFraudAlert(
      userId, transactionId, "structuring", "high",
      "Potential structuring detected",
      `${count} transactions near $${threshold.toFixed(2)} threshold within 24h (possible structuring).`,
      { transaction_count: count, count_threshold: countThreshold, threshold, tolerance: roundingTolerance },
      80
    );
    logger.warn("Fraud alert: structuring detected", { userId, count, transactionId });
  }
}

/**
 * Rule: Balance Anomaly - transaction is unusually large relative to wallet balance.
 */
async function runBalanceAnomalyCheck(userId, transactionId, amount) {
  const parsedAmount = parseFloat(amount);
  const minAmount = 100.0;
  const percentageThreshold = 50.0;
  if (parsedAmount < minAmount) return;

  const wallet = await query("SELECT balance FROM wallets WHERE user_id = $1", [userId]);
  if (wallet.rows.length === 0) return;

  const balance = parseFloat(wallet.rows[0].balance) + parsedAmount;
  if (balance > 0 && parsedAmount > 0) {
    const percentage = (parsedAmount / balance) * 100;
    if (percentage >= percentageThreshold) {
      await createFraudAlert(
        userId, transactionId, "balance_anomaly", "medium",
        "Unusual balance change",
        `Transaction of $${parsedAmount.toFixed(2)} is ${percentage.toFixed(1)}% of balance (threshold: ${percentageThreshold}%).`,
        { amount: parsedAmount, balance, percentage, percentage_threshold: percentageThreshold },
        Math.min(100, 40 + percentage)
      );
      logger.info("Fraud alert: balance anomaly", { userId, percentage, transactionId });
    }
  }
}

/**
 * Create a fraud alert record in the database.
 */
export async function createFraudAlert(userId, transactionId, ruleType, severity, title, description, evidence, riskScore) {
  await query(
    `INSERT INTO fraud_alerts (id, user_id, transaction_id, rule_type, severity,
     title, description, evidence, risk_score, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'open')`,
    [uuidv4(), userId, transactionId, ruleType, severity, title, description,
     JSON.stringify(evidence || {}), riskScore]
  );
    logger.info("Fraud alert created", { userId, ruleType, severity, riskScore });
}

/**
 * Get all fraud alerts for a user.
 */
export async function getFraudAlerts(userId, options = {}) {
  const { status = null, limit = 50, offset = 0 } = options;

  const conditions = ["fa.user_id = $1"];
  const params = [userId];
  let paramIndex = 2;

  if (status) {
    conditions.push(`fa.status = $${paramIndex}`);
    params.push(status);
    paramIndex++;
  }

  const result = await query(
    `SELECT fa.id, fa.transaction_id, fa.rule_type, fa.severity,
            fa.status, fa.title, fa.description, fa.evidence,
            fa.risk_score, fa.is_resolved, fa.created_at, fa.updated_at
     FROM fraud_alerts fa
     WHERE ${conditions.join(" AND ")}
     ORDER BY fa.created_at DESC
     LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
    [...params, limit, offset]
  );

  return result.rows.map((row) => ({
    id: row.id,
    transactionId: row.transaction_id,
    ruleType: row.rule_type,
    severity: row.severity,
    status: row.status,
    title: row.title,
    description: row.description,
    evidence: row.evidence || {},
    riskScore: parseFloat(row.risk_score),
    isResolved: row.is_resolved,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

/**
 * Acknowledge/dismiss a fraud alert.
 */
export async function acknowledgeFraudAlert(userId, alertId, action) {
  const validActions = ["reviewed", "dismissed", "resolved"];
  if (!validActions.includes(action)) {
    throw new Error(`Invalid action. Must be one of: ${validActions.join(", ")}`);
  }

  const result = await query(
    `UPDATE fraud_alerts SET status = $1, is_resolved = $2,
     resolved_at = CASE WHEN $1 IN ('resolved','dismissed') THEN NOW() ELSE resolved_at END
     WHERE id = $3 AND user_id = $4
     RETURNING id, status, is_resolved, resolved_at`,
    [action, action === "resolved" || action === "dismissed", alertId, userId]
  );

  if (result.rows.length === 0) {
    throw new Error("Fraud alert not found");
  }

  return {
    id: result.rows[0].id,
    status: result.rows[0].status,
    isResolved: result.rows[0].is_resolved,
    resolvedAt: result.rows[0].resolved_at,
  };
}

/**
 * Get fraud alert summary stats.
 */
export async function getFraudAlertStats(userId) {
  const result = await query(
    `SELECT
       COUNT(*) FILTER (WHERE status = 'open') as open_count,
       COUNT(*) FILTER (WHERE status = 'reviewed') as reviewed_count,
       COUNT(*) FILTER (WHERE severity = 'critical' AND status = 'open') as critical_count,
       COUNT(*) FILTER (WHERE severity = 'high' AND status = 'open') as high_count,
       COUNT(*) FILTER (WHERE severity = 'medium' AND status = 'open') as medium_count,
       COUNT(*) FILTER (WHERE severity = 'low' AND status = 'open') as low_count,
       COUNT(*) as total_alerts
     FROM fraud_alerts WHERE user_id = $1`,
    [userId]
  );
  return result.rows[0];
}


