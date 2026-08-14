import { query } from "../database/index.js";

const TYPE_PREFIXES = {
  deposit: "DEP",
  withdrawal: "WTH",
  transfer: "TRF",
  payment: "PMT",
  refund: "RFD",
  fee: "FEE",
};

/**
 * Generate a unique reference number for a transaction.
 * Format: PREFIX-YYYYMMDD-XXXXXX (random alphanumeric suffix)
 */
export async function generateReferenceNumber(type = "transfer") {
  const prefix = (TYPE_PREFIXES[type] || "TXN").toUpperCase();
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randomSuffix = Math.random().toString(36).substring(2, 8).toUpperCase();

  const reference = `${prefix}-${datePart}-${randomSuffix}`;

  // Ensure uniqueness
  const existing = await query(
    "SELECT 1 FROM transactions WHERE reference_number = $1",
    [reference]
  );
  if (existing.rows.length > 0) {
    return generateReferenceNumber(type);
  }

  return reference;
}

