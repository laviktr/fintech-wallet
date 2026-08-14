import { validationResult } from "express-validator";
import { ApiError } from "../utils/errorHandler.js";

/**
 * Middleware to handle express-validator results.
 * Call this after defining validation chains in route handlers.
 */
export function validate(req, _res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map((e) => e.msg);
    return next(new ApiError(
      `Validation failed: ${errorMessages.join(", ")}`, 400,
      { errors: errors.array() }
    ));
  }
  next();
}

/**
 * Async handler wrapper (avoids try/catch in every route).
 */
export function asyncHandler(fn) {
  return function (req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Validation rule chains for auth endpoints.
 */
import { body } from "express-validator";

export const registerValidation = [
  body("email").isEmail().normalizeEmail().withMessage("Valid email is required"),
  body("password").isLength({ min: 8 }).withMessage("Password must be at least 8 characters"),
  body("firstName").notEmpty().trim().withMessage("First name is required"),
  body("lastName").notEmpty().trim().withMessage("Last name is required"),
  body("phoneNumber").optional({ nullable: true }).isMobilePhone().withMessage("Invalid phone number"),
];

export const loginValidation = [
  body("email").isEmail().normalizeEmail().withMessage("Valid email is required"),
  body("password").notEmpty().withMessage("Password is required"),
];

export const otpValidation = [
  body("otp").isLength({ min: 6, max: 6 }).withMessage("OTP must be 6 digits"),
  body("userId").optional().isUUID().withMessage("Invalid user ID"),
  body("email").optional().isEmail().withMessage("Invalid email"),
];

export const transferValidation = [
  body("recipient").notEmpty().withMessage("Recipient is required"),
  body("amount").isFloat({ min: 0.01 }).withMessage("Amount must be greater than 0"),
  body("description").optional(),
];

export const depositValidation = [
  body("amount").isFloat({ min: 0.01 }).withMessage("Amount must be greater than 0"),
  body("paymentMethodToken").notEmpty().withMessage("Payment method token is required"),
];

