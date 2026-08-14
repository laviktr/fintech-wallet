import jwt from "jsonwebtoken";
import { config } from "../config/index.js";
import { ApiError } from "../utils/errorHandler.js";
import { query } from "../database/index.js";

/**
 * Generate a JWT access token for a user.
 */
export function generateAccessToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      is_2fa_verified: user.two_fa_verified,
    },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn }
  );
}

/**
 * Extract and verify the JWT token from the request.
 */
export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || req.headers.Authorization;

    const token = authHeader && authHeader.startsWith("Bearer ")
      ? authHeader.substring(7)
      : null;

    if (!token) {
      return next(new ApiError("Access token is required", 401));
    }

    const decoded = jwt.verify(token, config.jwt.secret);

    // Check if user still exists and is active
    const result = await query(
      "SELECT id, email, status, is_2fa_enabled, two_fa_verified FROM users WHERE id = $1 AND deleted_at IS NULL",
      [decoded.id]
    );

    if (result.rows.length === 0) {
      return next(new ApiError("User not found or inactive", 401));
    }

    const user = result.rows[0];

    if (user.status !== "active") {
      return next(new ApiError("Account is not active", 403));
    }

    req.user = {
      id: user.id,
      email: user.email,
      status: user.status,
      is_2fa_enabled: user.is_2fa_enabled,
      two_fa_verified: user.two_fa_verified,
    };

    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return next(new ApiError("Token has expired", 401));
    }
    if (err.name === "JsonWebTokenError") {
      return next(new ApiError("Invalid token", 401));
    }
    next(err);
  }
}

/**
 * Require 2FA to be verified for sensitive operations.
 */
export function require2FA(req, res, next) {
  if (!req.user) {
    return next(new ApiError("Authentication required", 401));
  }

  if (req.user.is_2fa_enabled && !req.user.two_fa_verified) {
    return next(new ApiError(
      "Two-factor authentication required. Please verify OTP.", 403,
      { requires_2fa: true }
    ));
  }

  next();
}
