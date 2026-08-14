import * as fraudService from "../services/fraudService.js";
import { ApiError } from "../utils/errorHandler.js";

/**
 * Fraud Controller - handles fraud alert HTTP requests.
 */

export async function getAlerts(req, res, next) {
  try {
    const { status, limit } = req.query;
    const alerts = await fraudService.getFraudAlerts(req.user.id, {
      status: status || null,
      limit: parseInt(limit, 10) || 50,
    });
    res.json({ success: true, data: alerts });
  } catch (err) {
    next(err);
  }
}

export async function getAlert(req, res, next) {
  try {
    const { id } = req.params;
    const alerts = await fraudService.getFraudAlerts(req.user.id, { limit: 1, offset: 0 });
    const alert = alerts.find((a) => a.id === id);

    if (!alert) {
      return next(new ApiError("Fraud alert not found", 404));
    }
    res.json({ success: true, data: alert });
  } catch (err) {
    next(err);
  }
}

export async function acknowledgeAlert(req, res, next) {
  try {
    const { id } = req.params;
    const { action } = req.body;

    const result = await fraudService.acknowledgeFraudAlert(req.user.id, id, action);
    res.json({ success: true, message: `Alert ${action}`, data: result });
  } catch (err) {
    if (err.message === "Fraud alert not found") {
      return next(new ApiError(err.message, 404));
    }
    if (err.message.startsWith("Invalid action")) {
      return next(new ApiError(err.message, 400));
    }
    next(err);
  }
}

export async function getStats(req, res, next) {
  try {
    const stats = await fraudService.getFraudAlertStats(req.user.id);
    res.json({ success: true, data: stats });
  } catch (err) {
    next(err);
  }
}
