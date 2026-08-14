import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PageLayout from "../components/Layout/PageLayout.jsx";
import BalanceCard from "../components/Dashboard/BalanceCard.jsx";
import TransactionList from "../components/Dashboard/TransactionList.jsx";
import LoadingSpinner from "../components/common/LoadingSpinner.jsx";
import { walletApi } from "../api/wallet.js";
import { fraudApi } from "../api/fraud.js";
import { getErrorMessage } from "../api/client.js";

export default function DashboardPage() {
  const [balanceData, setBalanceData] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [fraudStats, setFraudStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [balanceRes, txnRes, fraudRes] = await Promise.all([
        walletApi.getBalance(),
        walletApi.getTransactions({ limit: 8 }),
        fraudApi.getStats(),
      ]);
      setBalanceData(balanceRes.data);
      setTransactions(txnRes.data.transactions || []);
      setFraudStats(fraudRes.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) {
    return (
      <PageLayout title="Dashboard" subtitle="Your wallet at a glance">
        <LoadingSpinner />
      </PageLayout>
    );
  }

  const openFraudCount = fraudStats ? parseInt(fraudStats.open_count || 0, 10) : 0;
  const criticalAlerts = fraudStats ? parseInt(fraudStats.critical_count || 0, 10) : 0;

  return (
    <PageLayout title="Dashboard" subtitle="Your wallet at a glance">
      {error && <div className="alert alert-error">{error}</div>}

      <div className="dashboard-grid">
        <BalanceCard
          balance={balanceData?.balance}
          currency={balanceData?.currency}
          availableBalance={balanceData?.available_balance}
        />
        <button className="btn btn-primary" onClick={loadData}>
          ↻ Refresh
        </button>
      </div>

      {openFraudCount > 0 && (
        <div className={`alert ${criticalAlerts > 0 ? "alert-error" : "alert-warning"}`}>
          <span>🛡️ {openFraudCount} open fraud alert{openFraudCount > 1 ? "s" : ""}.
            {criticalAlerts > 0 && ` ${criticalAlerts} critical.`} Please review.</span>
          <Link to="/fraud-alerts" className="alert-link">View alerts →</Link>
        </div>
      )}

      <div className="dashboard-grid-2">
        <div className="card">
          <h2>Recent Transactions</h2>
          <TransactionList transactions={transactions} limit={6} showViewAll />
        </div>

        <div className="card">
          <h2>Quick Actions</h2>
          <div className="quick-actions">
            <Link to="/payments" className="quick-action">
              <span className="qa-icon">💸</span>
              <span>Send Money</span>
            </Link>
            <Link to="/payments" className="quick-action">
              <span className="qa-icon">⬇️</span>
              <span>Add Funds</span>
            </Link>
            <Link to="/transactions" className="quick-action">
              <span className="qa-icon">📊</span>
              <span>View History</span>
            </Link>
            <Link to="/analytics" className="quick-action">
              <span className="qa-icon">📈</span>
              <span>Analytics</span>
            </Link>
          </div>
        </div>
      </div>
    </PageLayout>
  );
}