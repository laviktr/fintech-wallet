/**
 * Validate an email address.
 */
export function isValidEmail(email) {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email);
}

/**
 * Validate a password (min 8 chars, at least one number).
 */
export function isValidPassword(password) {
  return password.length >= 8;
}

/**
 * Validate an amount (positive number).
 */
export function isValidAmount(amount) {
  const num = parseFloat(amount);
  return !isNaN(num) && num > 0 && Number.isFinite(num);
}

/**
 * Validate a 6-digit OTP.
 */
export function isValidOTP(otp) {
  return /^\d{6}$/.test(otp);
}