import * as analyticsService from "../services/analyticsService.js";

/**
 * Analytics Controller - handles analytics/reporting HTTP requests.
 */

export async function getDashboard(req, res, next) {
  try {
    const stats = await analyticsService.getDashboardStats(req.user.id);
    res.json({ success: true, data: stats });
  } catch (err) {
    next(err);
  }
}

export async function getSpendingByCategory(req, res, next) {
  try {
    const period = req.query.period || "monthly";
    const data = await analyticsService.getSpendingByCategory(req.user.id, period);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getSpendingOverTime(req, res, next) {
  try {
    const period = req.query.period || "daily";
    const data = await analyticsService.getSpendingOverTime(req.user.id, period);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getTopRecipients(req, res, next) {
  try {
    const limit = parseInt(req.query.limit, 10) || 10;
    const data = await analyticsService.getTopRecipients(req.user.id, limit);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getTopTransactions(req, res, next) {
  try {
    const limit = parseInt(req.query.limit, 10) || 10;
    const data = await analyticsService.getTopTransactions(req.user.id, limit);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getBalanceHistory(req, res, next) {
  try {
    const period = req.query.period || "daily";
    const data = await analyticsService.getBalanceHistory(req.user.id, period);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getSummary(req, res, next) {
  try {
    const period = req.query.period || "monthly";
    const data = await analyticsService.getAnalyticsSummary(req.user.id, period);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
