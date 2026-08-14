import nodemailer from "nodemailer";
import { config } from "../config/index.js";
import { logger } from "../utils/logger.js";

let transporter;

/**
 * Lazily create the SMTP transporter to allow test overrides.
 */
function createTransporter() {
  if (transporter) return transporter;

  const smtpConfig = {
    host: config.email.host,
    port: config.email.port,
    secure: config.email.secure,
    auth: {
      user: config.email.user,
      pass: config.email.pass,
    },
  };

  transporter = nodemailer.createTransport(smtpConfig);

  transporter.verify((err) => {
    if (err) {
      logger.warn("SMTP connection verification failed. Emails will not be sent.", err.message);
    } else {
      logger.info("SMTP transporter verified successfully.");
    }
  });

  return transporter;
}

/**
 * Allow injecting a mock transporter (used in tests).
 */
export function setTransporter(mockTransporter) {
  transporter = mockTransporter;
}

/**
 * Send an email.
 *
 * In non-production environments without SMTP credentials (e.g. the in-memory
 * dev/demo mode), emails are not actually delivered. Instead the message is
 * logged to the console so developers can read OTPs, and a mock result is
 * returned. Real SMTP delivery is used whenever credentials are configured.
 */
export async function sendEmail({ to, subject, html, text }) {
  const message = {
    from: config.email.from,
    to,
    subject,
    text: text || html.replace(/<[^>]*>/g, ""),
    html,
  };

  // Dev fallback: no SMTP credentials and not production -> log instead of fail.
  if (!config.email.user && config.server.env !== "production") {
    logger.warn("[DEV] SMTP is not configured — email will be logged, not sent.");
    logger.info(`📧 To: ${to} | Subject: ${subject}`, { to, subject });
    logger.info(message.text);
    return { messageId: `dev-${Date.now()}`, previewURL: null, ...message };
  }

  const t = createTransporter();

  try {
    const info = await t.sendMail(message);
    logger.info("Email sent", { to, messageId: info.messageId });
    // In test/dev environments using Ethereal, log the preview URL
    if (info.messageId && info.previewURL) {
      logger.info("Email preview URL", { url: info.previewURL });
    }
    return info;
  } catch (err) {
    logger.error("Failed to send email", { to, error: err.message });
    throw new Error("Failed to send email");
  }
}

export { createTransporter };
