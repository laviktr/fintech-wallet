import { useCallback, useEffect, useState } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Tooltip,
  Legend,
} from "chart.js";
import { Bar, Line, Pie } from "react-chartjs-2";
import PageLayout from "../components/Layout/PageLayout.jsx";
import LoadingSpinner from "../components/common/LoadingSpinner.jsx";
import { analyticsApi } from "../api/analytics.js";
import { getErrorMessage } from "../api/client.js";
import { formatCurrency, formatShortDate } from "../utils/format.js";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Tooltip,
  Legend
);

export default function AnalyticsPage() {
  const [summary, setSummary] = useState(null);
  const [spendingOverTime, setSpendingOverTime] = useState([]);
  const [balanceHistory, setBalanceHistory] = useState([]);
  const [period, setPeriod] = useState("monthly");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [summaryRes, overTimeRes, balanceRes] = await Promise.all([
        analyticsApi.getSummary(period),
        analyticsApi.getSpendingOverTime("daily"),
        analyticsApi.getBalanceHistory("daily"),
      ]);
      setSummary(summaryRes.data);
      setSpendingOverTime(overTimeRes.data || []);
      setBalanceHistory(balanceRes.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) {
    return (
      <PageLayout title="Analytics" subtitle="Payment analytics and insights">
        <LoadingSpinner />
      </PageLayout>
    );
  }

  const spendingData = summary?.spendingByCategory || [];
  const categoryLabels = spendingData.map((s) => s.type);
  const categoryAmounts = spendingData.map((s) => s.totalAmount);
  const categoryColors = ["#2563eb", "#f59e0b", "#10b981", "#ef4444", "#8b5cf6", "#06b6d4"];

  const barData = {
    labels: categoryLabels,
    datasets: [
      {
        label: "Amount (USD)",
        data: categoryAmounts,
        backgroundColor: categoryColors,
        borderRadius: 6,
      },
    ],
  };

  const lineData = {
    labels: spendingOverTime.map((d) => formatShortDate(d.date)),
    datasets: [
      {
        label: "Spending (USD)",
        data: spendingOverTime.map((d) => d.totalAmount),
        borderColor: "#2563eb",
        backgroundColor: "rgba(37, 99, 235, 0.1)",
        fill: true,
        tension: 0.3,
      },
    ],
  };

  const balanceLineData = {
    labels: balanceHistory.map((d) => formatShortDate(d.date)),
    datasets: [
      {
        label: "Balance (USD)",
        data: balanceHistory.map((d) => d.balance),
        borderColor: "#10b981",
        backgroundColor: "rgba(16, 185, 129, 0.1)",
        fill: true,
        tension: 0.3,
      },
    ],
  };

  return (
    <PageLayout title="Analytics" subtitle="Payment analytics and insights">
      {error && <div className="alert alert-error">{error}</div>}

      <div className="period-selector">
        <span>Period:</span>
        {["daily", "weekly", "monthly", "yearly"].map((p) => (
          <button
            key={p}
            className={`btn btn-small ${period === p ? "btn-primary" : "btn-secondary"}`}
            onClick={() => setPeriod(p)}
          >
            {p}
          </button>
        ))}
      </div>

      {summary?.dashboard && (
        <div className="stats-row">
          <div className="stat-card">
            <div className="stat-value">{formatCurrency(summary.dashboard.balance, summary.dashboard.currency)}</div>
            <div className="stat-label">Current Balance</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{formatCurrency(summary.dashboard.stats?.totalSent)}</div>
            <div className="stat-label">Total Sent (30d)</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{formatCurrency(summary.dashboard.stats?.totalReceived)}</div>
            <div className="stat-label">Total Received</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{summary.dashboard.stats?.totalTransactions}</div>
            <div className="stat-label">Transactions (30d)</div>
          </div>
        </div>
      )}

      <div className="analytics-grid">
        <div className="card chart-card">
          <h2>Spending by Category</h2>
          <Bar data={barData} options={{ responsive: true, plugins: { legend: { display: false } } }} />
        </div>

        <div className="card chart-card">
          <h2>Spending Over Time</h2>
          <Line data={lineData} options={{ responsive: true }} />
        </div>

        <div className="card chart-card">
          <h2>Balance History</h2>
          <Line data={balanceLineData} options={{ responsive: true }} />
        </div>

        <div className="card chart-card">
          <h2>Top Recipients</h2>
          {summary?.topRecipients?.length ? (
            <ul className="recipient-list">
              {summary.topRecipients.map((r) => (
                <li key={r.id}>
                  <div>
                    <strong>{r.name || r.email}</strong>
                    <small>{r.email}</small>
                  </div>
                  <span>{formatCurrency(r.totalAmount)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty-text">No recipients yet.</p>
          )}
        </div>
      </div>
    </PageLayout>
  );
}