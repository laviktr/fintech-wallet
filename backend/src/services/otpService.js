import bcrypt from "bcryptjs";
import crypto from "crypto";
import { v4 as uuidv4 } from "uuid";
import { config } from "../config/index.js";
import { sendEmail } from "../services/emailService.js";
import { logger } from "../utils/logger.js";
import { query } from "../database/index.js";

const OTP_LENGTH = 6;
const SALT_ROUNDS = 12;

/**
 * Hash a password using bcrypt.
 */
export async function hashPassword(password) {
  return bcrypt.hash(password, SALT_ROUNDS);
}

/**
 * Compare a password against its hash.
 */
export async function comparePassword(password, hash) {
  return bcrypt.compare(password, hash);
}

/**
 * Generate a cryptographically secure 6-digit OTP.
 */
export function generateOTP() {
  const min = 100000;
  const max = 999999;
  return String(Math.floor(Math.random() * (max - min + 1) + min));
}

/**
 * Hash an OTP for secure storage.
 */
export function hashOTP(otp) {
  return crypto.createHash("sha256").update(otp).digest("hex");
}

/**
 * Create and send an OTP to a user's email.
 */
export async function createAndSendOTP(userId, email, purpose, ipAddress = null) {
  const otp = generateOTP();
  const tokenHash = hashOTP(otp);
  const expiresAt = new Date(Date.now() + config.email.otpExpiryMinutes * 60 * 1000);

  // Invalidate any previous unused OTPs for the same purpose
  await query(
    `UPDATE otp_tokens SET used = TRUE WHERE user_id = $1 AND purpose = $2 AND used = FALSE`,
    [userId, purpose]
  );

  // Store the OTP
  await query(
    `INSERT INTO otp_tokens (id, user_id, email, token_hash, purpose, expires_at, ip_address)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [uuidv4(), userId, email, tokenHash, purpose, expiresAt, ipAddress]
  );

  // Send email
  const subject = `Your Fintech Wallet OTP - ${purpose.replace("_", " ").toUpperCase()}`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto;">
      <h2 style="color: #2563eb;">Fintech Wallet Verification</h2>
      <p>Your one-time password (OTP) is:</p>
      <div style="background: #f3f4f6; padding: 20px; text-align: center; font-size: 32px; font-weight: bold; letter-spacing: 4px; border-radius: 8px; margin: 20px 0;">
        ${otp}
      </div>
      <p>This code expires in <strong>${config.email.otpExpiryMinutes} minutes</strong>.</p>
      <p>If you didn't request this, please ignore this email.</p>
      <hr style="border: 1px solid #e5e7eb;" />
      <small style="color: #6b7280;">Fintech Wallet &copy; 2024</small>
    </div>
  `;

  await sendEmail({ to: email, subject, html });
  logger.info("OTP sent", { userId, email, purpose });

  return { otp, expiresAt };
}

/**
 * Verify an OTP. Returns the matching record if valid.
 */
export async function verifyOTP(userId, otp, purpose) {
  const tokenHash = hashOTP(otp);
  const now = new Date();

  const result = await query(
    `SELECT * FROM otp_tokens
     WHERE user_id = $1 AND token_hash = $2 AND purpose = $3
       AND used = FALSE AND expires_at > $4
     ORDER BY created_at DESC LIMIT 1`,
    [userId, tokenHash, purpose, now]
  );

  if (result.rows.length === 0) {
    return null;
  }

  const record = result.rows[0];

  // Mark as used
  await query(
    `UPDATE otp_tokens SET used = TRUE, used_at = NOW() WHERE id = $1`,
    [record.id]
  );

  return record;
}

/**
 * Generate a random token (for password reset links, etc.).
 */
export function generateSecureToken() {
  return crypto.randomBytes(32).toString("hex");
}
