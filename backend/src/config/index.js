import dotenv from "dotenv";
dotenv.config();

export const isTest = process.env.NODE_ENV === "test";

export const config = {
  server: {
    port: process.env.PORT || 5000,
    env: process.env.NODE_ENV || "development",
  },
  database: {
    // "postgres" (default) connects to a real PostgreSQL server.
    // "memory" uses an in-memory pg-mem database (dev/demo without PostgreSQL).
    provider: process.env.DB_PROVIDER || "postgres",
    host: process.env.DB_HOST || "localhost",
    port: parseInt(process.env.DB_PORT || "5432", 10),
    database: process.env.DB_NAME || "fintech_wallet",
    user: process.env.DB_USER || "fintech_user",
    password: process.env.DB_PASSWORD || "fintech_secure_pass_2024",
    ssl: process.env.DB_SSL === "true",
  },
  jwt: {
    secret: process.env.JWT_SECRET || "dev_secret_change_in_prod",
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "30d",
  },
  email: {
    host: process.env.SMTP_HOST || "smtp.ethereal.email",
    port: parseInt(process.env.SMTP_PORT || "587", 10),
    secure: process.env.SMTP_SECURE === "true",
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
    from: process.env.EMAIL_FROM || "noreply@fintech-wallet.com",
    otpExpiryMinutes: parseInt(process.env.OTP_EXPIRY_MINUTES || "5", 10),
  },
  paymentGateway: {
    url: process.env.PAYMENT_GATEWAY_URL || "https://api.stripe.com/v1",
    key: process.env.PAYMENT_GATEWAY_KEY || "",
    currency: process.env.PAYMENT_GATEWAY_CURRENCY || "USD",
  },
  fraud: {
    highAmountThreshold: parseFloat(process.env.FRAUD_HIGH_AMOUNT_THRESHOLD || "1000.00"),
    dailyTransactionLimit: parseInt(process.env.FRAUD_DAILY_TRANSACTION_LIMIT || "10", 10),
    velocityWindowMinutes: parseInt(process.env.FRAUD_VELOCITY_WINDOW_MINUTES || "10", 10),
    nightHoursStart: parseInt(process.env.FRAUD_NIGHT_HOURS_START || "2", 10),
    nightHoursEnd: parseInt(process.env.FRAUD_NIGHT_HOURS_END || "6", 10),
  },
};
