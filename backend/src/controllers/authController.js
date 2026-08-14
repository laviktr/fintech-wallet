import * as authService from "../services/authService.js";
import * as fraudService from "../services/fraudService.js";
import { ApiError } from "../utils/errorHandler.js";

/**
 * Auth Controller - handles authentication HTTP requests.
 */

export async function register(req, res, next) {
  try {
    const ipAddress = req.ip || req.connection.remoteAddress;
    const { email, password, firstName, lastName, phoneNumber } = req.body;

    const result = await authService.register(
      { email, password, firstName, lastName, phoneNumber },
      ipAddress
    );

    res.status(201).json({
      success: true,
      message: "Registration successful. Please check your email for OTP.",
      data: { userId: result.user.id, email: result.user.email },
    });
  } catch (err) {
    if (err.message === "User already exists with this email") {
      return next(new ApiError(err.message, 409));
    }
    next(err);
  }
}

export async function verifyRegistrationOTP(req, res, next) {
  try {
    const { userId, otp } = req.body;
    const result = await authService.verifyRegistrationOTP(userId, otp);
    res.json({ success: true, message: result.message });
  } catch (err) {
    if (err.message === "Invalid or expired OTP") {
      return next(new ApiError(err.message, 400));
    }
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const ipAddress = req.ip || req.connection.remoteAddress;
    const userAgent = req.get("User-Agent") || "";
    const { email, password } = req.body;

    const result = await authService.login(email, password, ipAddress, userAgent);

    if (result.requires_2fa) {
      return res.json({
        success: true,
        requires2FA: true,
        message: result.message,
      });
    }

    res.json({
      success: true,
      message: "Login successful",
      data: {
        accessToken: result.accessToken,
        user: result.user,
      },
    });
  } catch (err) {
    if (err.message === "Invalid email or password" || err.message === "Account is not active") {
      return next(new ApiError(err.message, err.message.includes("active") ? 403 : 401));
    }
    next(err);
  }
}

export async function verifyLoginOTP(req, res, next) {
  try {
    const ipAddress = req.ip || req.connection.remoteAddress;
    const { userId, otp } = req.body;
    const result = await authService.verifyLoginOTP(userId, otp, ipAddress);
    res.json({
      success: true,
      message: "Login successful",
      data: { accessToken: result.accessToken, user: result.user },
    });
  } catch (err) {
    if (err.message === "Invalid or expired OTP") {
      return next(new ApiError(err.message, 400));
    }
    next(err);
  }
}

export async function enable2FA(req, res, next) {
  try {
    const ipAddress = req.ip || req.connection.remoteAddress;
    const result = await authService.enable2FA(req.user.id, ipAddress);
    res.json({ success: true, message: result.message });
  } catch (err) {
    next(err);
  }
}

export async function confirmEnable2FA(req, res, next) {
  try {
    const { otp } = req.body;
    const result = await authService.confirmEnable2FA(req.user.id, otp);
    res.json({ success: true, message: result.message });
  } catch (err) {
    if (err.message === "Invalid or expired OTP") {
      return next(new ApiError(err.message, 400));
    }
    next(err);
  }
}

export async function disable2FA(req, res, next) {
  try {
    const { otp } = req.body;
    const result = await authService.disable2FA(req.user.id, otp);
    res.json({ success: true, message: result.message });
  } catch (err) {
    if (err.message === "Invalid or expired OTP") {
      return next(new ApiError(err.message, 400));
    }
    next(err);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    const ipAddress = req.ip || req.connection.remoteAddress;
    const { email } = req.body;
    const result = await authService.requestPasswordReset(email, ipAddress);
    res.json({ success: true, message: result.message });
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const { userId, otp, newPassword } = req.body;
    const result = await authService.resetPassword(userId, otp, newPassword);
    res.json({ success: true, message: result.message });
  } catch (err) {
    if (err.message === "Invalid or expired OTP") {
      return next(new ApiError(err.message, 400));
    }
    next(err);
  }
}

export async function getProfile(req, res, next) {
  try {
    const profile = await authService.getProfile(req.user.id);
    res.json({ success: true, data: profile });
  } catch (err) {
    next(err);
  }
}

export async function getFraudStats(req, res, next) {
  try {
    const stats = await fraudService.getFraudAlertStats(req.user.id);
    res.json({ success: true, data: stats });
  } catch (err) {
    next(err);
  }
}
