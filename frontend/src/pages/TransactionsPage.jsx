import { useCallback, useEffect, useState } from "react";
import PageLayout from "../components/Layout/PageLayout.jsx";
import LoadingSpinner from "../components/common/LoadingSpinner.jsx";
import { walletApi } from "../api/wallet.js";
import { getErrorMessage } from "../api/client.js";
import { formatCurrency, formatDate, formatTransactionType } from "../utils/format.js";

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState([]);
  const [pagination, setPagination] = useState({});
  const [filters, setFilters] = useState({ type: "", status: "", page: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = { page: filters.page, limit: 15 };
      if (filters.type) params.type = filters.type;
      if (filters.status) params.status = filters.status;
      const res = await walletApi.getTransactions(params);
      setTransactions(res.data.transactions);
      setPagination(res.data.pagination);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const changeFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value, page: key === "page" ? value : 1 }));
  };

  return (
    <PageLayout title="Transactions" subtitle="Complete transaction history">
      {error && <div className="alert alert-error">{error}</div>}

      <div className="filters-bar">
        <select value={filters.type} onChange={(e) => changeFilter("type", e.target.value)}>
          <option value="">All Types</option>
          <option value="deposit">Deposit</option>
          <option value="withdrawal">Withdrawal</option>
          <option value="transfer">Transfer</option>
          <option value="payment">Payment</option>
          <option value="refund">Refund</option>
          <option value="fee">Fee</option>
        </select>
        <select value={filters.status} onChange={(e) => changeFilter("status", e.target.value)}>
          <option value="">All Statuses</option>
          <option value="completed">Completed</option>
          <option value="pending">Pending</option>
          <option value="failed">Failed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : transactions.length === 0 ? (
        <div className="empty-state">
          <p>No transactions found.</p>
        </div>
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Description</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Reference</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((txn) => {
                const isCredit = ["deposit", "refund"].includes(txn.type);
                return (
                  <tr key={txn.id}>
                    <td>
                      <span className={`badge badge-${txn.type}`}>
                        {formatTransactionType(txn.type)}
                      </span>
                    </td>
                    <td>{txn.description || "—"}</td>
                    <td className={isCredit ? "positive" : ""}>
                      {isCredit ? "+" : "-"}{formatCurrency(txn.amount, txn.currency)}
                    </td>
                    <td>
                      <span className={`badge badge-status-${txn.status}`}>{txn.status}</span>
                    </td>
                    <td className="mono">{txn.referenceNumber || txn.id?.slice(0, 8)}</td>
                    <td>{formatDate(txn.createdAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {pagination.totalPages > 1 && (
            <div className="pagination">
              <button
                className="btn btn-secondary"
                disabled={filters.page <= 1}
                onClick={() => changeFilter("page", filters.page - 1)}
              >
                Previous
              </button>
              <span>Page {filters.page} of {pagination.totalPages}</span>
              <button
                className="btn btn-secondary"
                disabled={filters.page >= pagination.totalPages}
                onClick={() => changeFilter("page", filters.page + 1)}
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}
    </PageLayout>
  );
}