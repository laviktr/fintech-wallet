import { hashPassword, comparePassword, createAndSendOTP, verifyOTP } from "./otpService.js";
import { generateAccessToken } from "../middleware/authMiddleware.js";
import { query, getClient } from "../database/index.js";
import { logger } from "../utils/logger.js";
import { v4 as uuidv4 } from "uuid";

/**
 * Register a new user account.
 * Creates the user, wallet, and sends a registration OTP.
 */
export async function register({ email, password, firstName, lastName, phoneNumber }, ipAddress) {
  const client = await getClient();

  try {
    await client.query("BEGIN");

    const existing = await client.query(
      "SELECT id FROM users WHERE email = $1 AND deleted_at IS NULL",
      [email.toLowerCase()]
    );
    if (existing.rows.length > 0) {
      throw new Error("User already exists with this email");
    }

    const passwordHash = await hashPassword(password);
    const userResult = await client.query(
      `INSERT INTO users (id, email, password_hash, first_name, last_name, phone_number)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, email, first_name, last_name, phone_number, is_2fa_enabled, two_fa_verified`,
      [uuidv4(), email.toLowerCase(), passwordHash, firstName, lastName, phoneNumber || null]
    );

    const user = userResult.rows[0];

    await client.query(
      `INSERT INTO wallets (id, user_id, currency, balance, reserved_balance)
       VALUES ($1, $2, 'USD', 0.00, 0.00)`,
      [uuidv4(), user.id]
    );

    await client.query(
      `INSERT INTO audit_logs (user_id, action, ip_address, details)
       VALUES ($1, $2, $3, $4)`,
      [user.id, "register", ipAddress, JSON.stringify({ email })]
    );

    await client.query("COMMIT");

    await createAndSendOTP(user.id, user.email, "registration", ipAddress);

    logger.info("User registered", { userId: user.id, email });

    return { user, wallet: { balance: 0.00, currency: "USD" } };
  } catch (err) {
    await client.query("ROLLBACK");
    logger.error("Registration failed", { error: err.message, email });
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Verify registration OTP and activate the account.
 */
export async function verifyRegistrationOTP(userId, otp) {
  const record = await verifyOTP(userId, otp, "registration");
  if (!record) {
    throw new Error("Invalid or expired OTP");
  }
  return { success: true, message: "Account activated successfully" };
}

/**
 * Initiate login. Verifies credentials and:
 * - If 2FA is enabled: sends login OTP and returns requires_2fa flag
 * - If 2FA is disabled: returns access token directly
 */
export async function login(email, password, ipAddress, userAgent) {
  const user = await query(
    `SELECT id, email, password_hash, first_name, last_name, status,
            is_2fa_enabled, two_fa_verified, last_login_at
     FROM users WHERE email = $1 AND deleted_at IS NULL`,
    [email.toLowerCase()]
  );

  if (user.rows.length === 0) {
    throw new Error("Invalid email or password");
  }

  const u = user.rows[0];

  if (u.status !== "active") {
    throw new Error("Account is not active");
  }

  const validPassword = await comparePassword(password, u.password_hash);
  if (!validPassword) {
    throw new Error("Invalid email or password");
  }

  if (u.is_2fa_enabled) {
    await createAndSendOTP(u.id, u.email, "login", ipAddress);
    await query(
      `INSERT INTO audit_logs (user_id, action, ip_address, user_agent)
       VALUES ($1, 'login_initiated', $2, $3)`,
      [u.id, ipAddress, userAgent]
    );
    return { requires_2fa: true, message: "OTP sent to your email" };
  } else {
    const accessToken = generateAccessToken(u);
    await query(`UPDATE users SET last_login_at = NOW() WHERE id = $1`, [u.id]);
    await query(
      `INSERT INTO audit_logs (user_id, action, ip_address, user_agent)
       VALUES ($1, 'login', $2, $3)`,
      [u.id, ipAddress, userAgent]
    );
        return {
      user: { id: u.id, email: u.email, firstName: u.first_name, lastName: u.last_name },
      accessToken,
    };
  }
}

/**
 * Verify login OTP and return access token.
 */
export async function verifyLoginOTP(userId, otp, ipAddress) {
  const record = await verifyOTP(userId, otp, "login");
  if (!record) {
    throw new Error("Invalid or expired OTP");
  }

  const user = await query(
    `SELECT id, email, first_name, last_name FROM users WHERE id = $1`,
    [userId]
  );

  await query(
    `UPDATE users SET two_fa_verified = TRUE, last_login_at = NOW() WHERE id = $1`,
    [userId]
  );

  const accessToken = generateAccessToken({ ...user.rows[0], two_fa_verified: true });
  await query(
    `INSERT INTO audit_logs (user_id, action, ip_address, details)
     VALUES ($1, 'otp_verified', $2, '{}')`,
    [userId, ipAddress]
  );

  return {
    user: {
      id: user.rows[0].id,
      email: user.rows[0].email,
      firstName: user.rows[0].first_name,
      lastName: user.rows[0].last_name,
    },
    accessToken,
  };
}

/**
 * Enable two-factor authentication.
 * Sends OTP to verify the user owns the email.
 */
export async function enable2FA(userId, ipAddress) {
  const user = await query("SELECT email FROM users WHERE id = $1", [userId]);
  if (user.rows.length === 0) {
    throw new Error("User not found");
  }
  await createAndSendOTP(userId, user.rows[0].email, "2fa_enable", ipAddress);
  return { message: "OTP sent to enable 2FA" };
}

/**
 * Confirm enabling 2FA by verifying OTP.
 */
export async function confirmEnable2FA(userId, otp) {
  const record = await verifyOTP(userId, otp, "2fa_enable");
  if (!record) {
    throw new Error("Invalid or expired OTP");
  }
  await query(
    `UPDATE users SET is_2fa_enabled = TRUE, two_fa_verified = FALSE WHERE id = $1`,
    [userId]
  );
  return { success: true, message: "Two-factor authentication enabled" };
}

/**
 * Disable 2FA (requires verification via OTP).
 */
export async function disable2FA(userId, otp) {
  const record = await verifyOTP(userId, otp, "2fa_disable");
  if (!record) {
    throw new Error("Invalid or expired OTP");
  }
  await query(
    `UPDATE users SET is_2fa_enabled = FALSE, two_fa_verified = FALSE WHERE id = $1`,
    [userId]
  );
  return { success: true, message: "Two-factor authentication disabled" };
}

/**
 * Request a password reset OTP.
 */
export async function requestPasswordReset(email, ipAddress) {
  const user = await query(
    "SELECT id, email FROM users WHERE email = $1 AND deleted_at IS NULL",
    [email.toLowerCase()]
  );
  if (user.rows.length === 0) {
    return { message: "If the email exists, a reset OTP has been sent" };
  }
  await createAndSendOTP(user.rows[0].id, user.rows[0].email, "password_reset", ipAddress);
  return { message: "If the email exists, a reset OTP has been sent" };
}

/**
 * Reset password using OTP.
 */
export async function resetPassword(userId, otp, newPassword) {
  const record = await verifyOTP(userId, otp, "password_reset");
  if (!record) {
    throw new Error("Invalid or expired OTP");
  }
  const passwordHash = await hashPassword(newPassword);
  await query("UPDATE users SET password_hash = $1 WHERE id = $2", [passwordHash, userId]);
  return { success: true, message: "Password reset successfully" };
}

/**
 * Get current user profile.
 */
export async function getProfile(userId) {
  const user = await query(
    `SELECT id, email, first_name, last_name, phone_number, status,
            is_2fa_enabled, two_fa_verified, created_at, last_login_at
     FROM users WHERE id = $1 AND deleted_at IS NULL`,
    [userId]
  );
  if (user.rows.length === 0) {
    throw new Error("User not found");
  }
  return user.rows[0];
}
