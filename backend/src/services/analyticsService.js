import { query } from "../database/index.js";
import { logger } from "../utils/logger.js";

/**
 * Analytics Service - Payment analytics and reporting.
 */

/**
 * Get dashboard summary statistics for a user.
 */
export async function getDashboardStats(userId) {
  const walletResult = await query(
    "SELECT balance, currency FROM wallets WHERE user_id = $1",
    [userId]
  );

  const txnSummary = await query(
    `SELECT
       COUNT(*) as total_txns,
       COALESCE(SUM(CASE WHEN type IN ('transfer','payment','withdrawal') AND t.user_id = $1 THEN amount ELSE 0 END), 0) as total_sent,
       COALESCE(SUM(CASE WHEN t.type = 'deposit' THEN amount ELSE 0 END), 0) as total_deposited,
       COALESCE(SUM(CASE WHEN t.type = 'transfer' AND recipient_wallet_id IN
         (SELECT id FROM wallets WHERE user_id = $1) THEN amount ELSE 0 END), 0) as total_received
     FROM transactions t
     WHERE t.user_id = $1
       AND t.created_at >= NOW() - INTERVAL '30 days' AND t.status = 'completed'`,
    [userId]
  );

  const recentTxns = await query(
    `SELECT COUNT(*) as count FROM transactions WHERE user_id = $1 AND created_at >= NOW() - INTERVAL '24 hours'`,
    [userId]
  );

  return {
    balance: walletResult.rows.length > 0 ? parseFloat(walletResult.rows[0].balance) : 0,
    currency: walletResult.rows.length > 0 ? walletResult.rows[0].currency : "USD",
    stats: {
      totalTransactions: parseInt(txnSummary.rows[0].total_txns, 10),
      totalSent: parseFloat(txnSummary.rows[0].total_sent),
      totalReceived: parseFloat(txnSummary.rows[0].total_received),
      totalDeposited: parseFloat(txnSummary.rows[0].total_deposited),
      recentTransactions: parseInt(recentTxns.rows[0].count, 10),
    },
  };
}

/**
 * Get spending breakdown by transaction type.
 */
export async function getSpendingByCategory(userId, period = "monthly") {
  const intervalMap = {
    daily: "1 day",
    weekly: "7 days",
    monthly: "30 days",
    yearly: "365 days",
  };
  const interval = intervalMap[period] || "30 days";

  const result = await query(
    `SELECT
       t.type,
       COUNT(*) as count,
       COALESCE(SUM(t.amount), 0) as total_amount,
       COALESCE(AVG(t.amount), 0) as avg_amount,
       MAX(t.amount) as max_amount
     FROM transactions t
     WHERE t.user_id = $1 AND t.created_at >= NOW() - INTERVAL '${interval}'
       AND t.status = 'completed'
     GROUP BY t.type ORDER BY total_amount DESC`,
    [userId]
  );

    return result.rows.map((row) => ({
    type: row.type,
    count: parseInt(row.count, 10),
    totalAmount: parseFloat(row.total_amount),
    averageAmount: parseFloat(row.avg_amount),
    maxAmount: parseFloat(row.max_amount),
  }));
}

/**
 * Get spending over time (trend data for charts).
 */
export async function getSpendingOverTime(userId, period = "daily") {
  const intervalMap = {
    daily: "1 day",
    weekly: "1 week",
    monthly: "1 month",
    yearly: "1 year",
  };
  const interval = intervalMap[period] || "1 day";

  const result = await query(
    `SELECT
       DATE_TRUNC('${period}', t.created_at) as date_key,
       COUNT(*) as transaction_count,
       COALESCE(SUM(t.amount), 0) as total_amount,
       COALESCE(SUM(t.fee), 0) as total_fees
     FROM transactions t
     WHERE t.user_id = $1 AND t.created_at >= NOW() - INTERVAL '90 days'
       AND t.status = 'completed'
     GROUP BY DATE_TRUNC('${period}', t.created_at)
     ORDER BY date_key`,
    [userId]
  );

  return result.rows.map((row) => ({
    date: row.date_key,
    transactionCount: parseInt(row.transaction_count, 10),
    totalAmount: parseFloat(row.total_amount),
    totalFees: parseFloat(row.total_fees),
  }));
}

/**
 * Get top transaction recipients.
 */
export async function getTopRecipients(userId, limit = 10) {
  const result = await query(
    `SELECT
       u.id as recipient_id, u.email as recipient_email,
       u.first_name, u.last_name,
       COUNT(*) as transaction_count, SUM(t.amount) as total_amount
     FROM transactions t
     JOIN wallets w ON t.recipient_wallet_id = w.id
     JOIN users u ON w.user_id = u.id
     WHERE t.sender_wallet_id IN (SELECT id FROM wallets WHERE user_id = $1)
       AND t.type = 'transfer' AND t.status = 'completed'
     GROUP BY u.id, u.email, u.first_name, u.last_name
     ORDER BY total_amount DESC LIMIT $2`,
    [userId, limit]
  );

  return result.rows.map((row) => ({
    id: row.recipient_id,
    email: row.recipient_email,
    name: `${row.first_name} ${row.last_name}`,
    transactionCount: parseInt(row.transaction_count, 10),
    totalAmount: parseFloat(row.total_amount),
  }));
}

/**
 * Get the largest transactions for a user.
 */
export async function getTopTransactions(userId, limit = 10) {
  const result = await query(
    `SELECT id, type, amount, currency, status, description, reference_number, created_at
     FROM transactions WHERE user_id = $1 AND status = 'completed'
     ORDER BY amount DESC LIMIT $2`,
    [userId, limit]
  );

    return result.rows.map((row) => ({
    id: row.id,
    type: row.type,
    amount: parseFloat(row.amount),
    currency: row.currency,
    status: row.status,
    description: row.description,
    referenceNumber: row.reference_number,
    createdAt: row.created_at,
  }));
}

/**
 * Get balance history over time.
 */
export async function getBalanceHistory(userId, period = "daily") {
  const result = await query(
    `SELECT date_key, metric_value as balance
     FROM analytics_cache
     WHERE user_id = $1 AND metric_name = 'balance' AND period_type = $2
     ORDER BY date_key DESC LIMIT 90`,
    [userId, period]
  );

  if (result.rows.length > 0) {
    return result.rows.map((row) => ({
      date: row.date_key,
      balance: parseFloat(row.balance),
    }));
  }

  return computeBalanceHistory(userId, period);
}

/**
 * Compute balance history from raw transactions (fallback).
 */
async function computeBalanceHistory(userId, period = "daily") {
  const intervalMap = {
    daily: "1 day",
    weekly: "1 week",
    monthly: "1 month",
    yearly: "1 year",
  };
  const interval = intervalMap[period] || "1 day";

  const result = await query(
    `SELECT
       DATE_TRUNC('${period}', t.created_at) as date_key,
       SUM(CASE WHEN t.type IN ('deposit', 'transfer') THEN t.amount ELSE -t.amount END) as net_change
     FROM transactions t
     WHERE t.user_id = $1 AND t.created_at >= NOW() - INTERVAL '90 days'
       AND t.status = 'completed'
     GROUP BY DATE_TRUNC('${period}', t.created_at)
     ORDER BY date_key`,
    [userId]
  );

  let runningBalance = 0;
  const history = [];
  for (const row of result.rows) {
    runningBalance += parseFloat(row.net_change);
    history.push({ date: row.date_key, balance: runningBalance });
  }
  return history;
}

/**
 * Get analytics summary combining multiple reports.
 */
export async function getAnalyticsSummary(userId, period = "monthly") {
  const [dashboard, spending, recipients, topTxns] = await Promise.all([
    getDashboardStats(userId),
    getSpendingByCategory(userId, period),
    getTopRecipients(userId, 5),
    getTopTransactions(userId, 5),
  ]);

  logger.info("Analytics summary generated", { userId, period });

  return {
    period,
    dashboard,
    spendingByCategory: spending,
    topRecipients: recipients,
    topTransactions: topTxns,
  };
}


