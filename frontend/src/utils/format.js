/**
 * Format a number as a currency string.
 */
export function formatCurrency(amount, currency = "USD") {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount || 0);
  } catch {
    return `$${(amount || 0).toFixed(2)}`;
  }
}

/**
 * Format a date string.
 */
export function formatDate(dateString) {
  if (!dateString) return "—";
  try {
    return new Date(dateString).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return dateString;
  }
}

/**
 * Format a date-only string.
 */
export function formatShortDate(dateString) {
  if (!dateString) return "—";
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Format a transaction type display label.
 */
export function formatTransactionType(type) {
  const labels = {
    deposit: "Deposit",
    withdrawal: "Withdrawal",
    transfer: "Transfer",
    payment: "Payment",
    refund: "Refund",
    fee: "Fee",
  };
  return labels[type] || type;
}