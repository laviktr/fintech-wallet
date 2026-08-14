import express from "express";
import { body, param } from "express-validator";
import { authenticate, require2FA } from "../middleware/authMiddleware.js";
import { validate, asyncHandler } from "../middleware/validationMiddleware.js";
import * as authController from "../controllers/authController.js";

const router = express.Router();

/**
 * @route POST /api/auth/register
 * Register a new user account.
 */
router.post(
  "/register",
  [
    body("email").isEmail().normalizeEmail(),
    body("password").isLength({ min: 8 }),
    body("firstName").notEmpty().trim(),
    body("lastName").notEmpty().trim(),
  ],
  validate,
  asyncHandler(authController.register)
);

/**
 * @route POST /api/auth/verify-otp
 * Verify registration or login OTP.
 */
router.post(
  "/verify-otp",
  [
    body("otp").isLength({ min: 6, max: 6 }),
    body("userId").isUUID(),
  ],
  validate,
  asyncHandler(authController.verifyRegistrationOTP)
);

/**
 * @route POST /api/auth/login
 * Login with email and password. If 2FA is enabled, returns requires_2fa.
 */
router.post(
  "/login",
  [
    body("email").isEmail().normalizeEmail(),
    body("password").notEmpty(),
  ],
  validate,
  asyncHandler(authController.login)
);

/**
 * @route POST /api/auth/verify-login-otp
 * Verify login OTP when 2FA is enabled.
 */
router.post(
  "/verify-login-otp",
  [
    body("otp").isLength({ min: 6, max: 6 }),
    body("userId").isUUID(),
  ],
  validate,
  asyncHandler(authController.verifyLoginOTP)
);

/**
 * @route POST /api/auth/2fa/enable
 * Enable two-factor authentication (requires authentication).
 */
router.post("/2fa/enable", authenticate, asyncHandler(authController.enable2FA));

/**
 * @route POST /api/auth/2fa/confirm
 * Confirm 2FA activation with OTP.
 */
router.post(
  "/2fa/confirm",
  authenticate,
  [body("otp").isLength({ min: 6, max: 6 })],
  validate,
  asyncHandler(authController.confirmEnable2FA)
);

/**
 * @route POST /api/auth/2fa/disable
 * Disable two-factor authentication.
 */
router.post(
  "/2fa/disable",
  authenticate,
  [body("otp").isLength({ min: 6, max: 6 })],
  validate,
  asyncHandler(authController.disable2FA)
);

/**
 * @route POST /api/auth/forgot-password
 * Request a password reset OTP.
 */
router.post(
  "/forgot-password",
  [body("email").isEmail().normalizeEmail()],
  validate,
  asyncHandler(authController.forgotPassword)
);

/**
 * @route POST /api/auth/reset-password
 * Reset password using OTP.
 */
router.post(
  "/reset-password",
  [
    body("userId").isUUID(),
    body("otp").isLength({ min: 6, max: 6 }),
    body("newPassword").isLength({ min: 8 }),
  ],
  validate,
  asyncHandler(authController.resetPassword)
);

/**
 * @route GET /api/auth/profile
 * Get current user profile (requires authentication).
 */
router.get("/profile", authenticate, asyncHandler(authController.getProfile));

/**
 * @route GET /api/auth/fraud-stats
 * Get fraud alert statistics for the user.
 */
router.get("/fraud-stats", authenticate, asyncHandler(authController.getFraudStats));

export default router;
