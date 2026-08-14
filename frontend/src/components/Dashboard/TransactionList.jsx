import { Link } from "react-router-dom";
import { formatCurrency, formatDate, formatTransactionType } from "../../utils/format.js";

export default function TransactionList({ transactions, showViewAll = true, limit }) {
  const items = limit ? transactions.slice(0, limit) : transactions;

  if (!items || items.length === 0) {
    return (
      <div className="empty-state">
        <p>No transactions yet.</p>
        <Link to="/payments" className="btn btn-primary">Send Money</Link>
      </div>
    );
  }

  return (
    <div className="transaction-list">
      {items.map((txn) => {
        const isCredit = txn.type === "deposit" || txn.type === "refund";
        const isTransferOut = txn.type === "transfer" || txn.type === "payment" || txn.type === "withdrawal";
        const positive = isCredit;
        const neutral = txn.type === "fee";
        const amountSign = positive ? "+" : neutral ? "" : "-";

        return (
          <div className="transaction-item" key={txn.id}>
            <div className={`txn-icon ${txn.type}`}>
              {txn.type === "deposit" ? "⬇️" :
               txn.type === "transfer" ? "↔️" :
               txn.type === "payment" ? "💳" :
               txn.type === "withdrawal" ? "🏦" : "🔁"}
            </div>
            <div className="txn-details">
              <div className="txn-title">{txn.description || formatTransactionType(txn.type)}</div>
              <div className="txn-meta">{formatDate(txn.createdAt)}</div>
              <div className="txn-ref">{txn.referenceNumber || txn.id?.slice(0, 8)}</div>
            </div>
            <div className={`txn-amount ${positive ? "positive" : ""}`}>
              {amountSign}{formatCurrency(txn.amount, txn.currency)}
            </div>
          </div>
        );
      })}
      {showViewAll && (
        <Link to="/transactions" className="view-all">View all transactions →</Link>
      )}
    </div>
  );
}