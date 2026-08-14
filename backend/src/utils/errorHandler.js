import { logger } from "./logger.js";

/**
 * Custom API Error class with HTTP status code and optional response data.
 */
class ApiError extends Error {
  constructor(message, statusCode, data = null) {
    super(message);
    this.statusCode = statusCode;
    this.status = statusCode >= 400 && statusCode < 500 ? "fail" : "error";
    this.isOperational = true;
    this.data = data;

    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Express error-handling middleware.
 * Must be registered last (after all routes) to catch errors.
 */
function errorHandler(err, req, res, _next) {
  let error = { ...err };
  error.message = err.message;

  if (error.statusCode) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
      ...(error.data ? { data: error.data } : {}),
    });
  }

  // PostgreSQL duplicate key
  if (err.code === "23505") {
    const field = Object.keys(err.fields || {});
    error = new ApiError(`Duplicate field value: ${field}`, 409);
  }

  // JWT errors
  if (err.name === "JsonWebTokenError") {
    error = new ApiError("Invalid token", 401);
  }
  if (err.name === "TokenExpiredError") {
    error = new ApiError("Token expired", 401);
  }

  // Validation errors
  if (err.name === "ValidationError") {
    const message = Object.values(err.errors).map((e) => e.message).join(", ");
    error = new ApiError(message, 400);
  }

  const statusCode = error.statusCode || 500;
  const message = error.message || "Internal Server Error";

  if (statusCode >= 500) {
    logger.error("Unhandled error", { error: err.message, stack: err.stack });
  }

  res.status(statusCode).json({
    success: false,
    message,
  });
}

export { ApiError, errorHandler };

