import { useAuth } from "../../context/AuthContext.jsx";
import Sidebar from "./Sidebar.jsx";

export default function PageLayout({ title, subtitle, children }) {
  const { user, logout } = useAuth();

  return (
    <div className="app-shell">
      <Sidebar user={user} onLogout={logout} />
      <main className="main-content">
        <header className="page-header">
          <div>
            <h1>{title}</h1>
            {subtitle && <p>{subtitle}</p>}
          </div>
        </header>
        <div className="page-body">{children}</div>
      </main>
    </div>
  );
}