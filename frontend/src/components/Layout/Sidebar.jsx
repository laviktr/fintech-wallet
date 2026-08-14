import { Link, useLocation } from "react-router-dom";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: "🏠" },
  { to: "/payments", label: "Payments", icon: "💸" },
  { to: "/transactions", label: "Transactions", icon: "📊" },
  { to: "/fraud-alerts", label: "Fraud Alerts", icon: "🛡️" },
  { to: "/analytics", label: "Analytics", icon: "📈" },
  { to: "/profile", label: "Profile", icon: "👤" },
];

export default function Sidebar({ user, onLogout }) {
  const location = useLocation();

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <span className="logo-mark">💰</span>
        <span className="logo-text">FinWallet</span>
      </div>

      <nav className="sidebar-nav">
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className={`nav-item ${location.pathname === item.to ? "active" : ""}`}
          >
            <span className="nav-icon">{item.icon}</span>
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>

      <div className="sidebar-footer">
        {user && (
          <div className="sidebar-user">
            <div className="avatar-sm">
              {user.firstName?.[0]}{user.lastName?.[0]}
            </div>
            <div className="user-info">
              <strong>{user.firstName} {user.lastName}</strong>
              <small>{user.email}</small>
            </div>
          </div>
        )}
        <button className="btn-logout" onClick={onLogout}>
          Logout
        </button>
      </div>
    </aside>
  );
}