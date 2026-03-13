import { Outlet, Navigate, Link, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useThemeStore } from '../store/themeStore';
import { useEffect } from 'react';

export default function Layout() {
  const { user, role, loading, logout: authLogout } = useAuthStore();
  const { mode, toggle } = useThemeStore();
  const location = useLocation();

  if (loading) return <div className="loading-screen">Loading WorkWatch...</div>;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;

  const isNavActive = (path) => location.pathname === path ? 'active' : '';

  return (
    <div className={`app-layout ${mode}`}>
      <nav className="sidebar">
        <div className="sidebar-header">
          <h2>🛡️ WorkWatch</h2>
          <span className="role-badge">{role}</span>
        </div>
        <ul className="nav-links">
          <li>
            <Link to="/" className={isNavActive('/')}>📊 Dashboard</Link>
          </li>
          {role !== 'it_admin' && (
            <li>
              <Link to="/screenshots" className={isNavActive('/screenshots')}>📸 Screenshots</Link>
            </li>
          )}
          {role !== 'it_admin' && (
            <li>
              <Link to="/reports" className={isNavActive('/reports')}>📈 Reports</Link>
            </li>
          )}
          {(role === 'superadmin' || role === 'manager' || role === 'it_admin') && (
            <li>
              <Link to="/employees" className={isNavActive('/employees')}>👥 Employees</Link>
            </li>
          )}
          {role === 'superadmin' && (
            <li>
              <Link to="/settings" className={isNavActive('/settings')}>⚙️ Settings</Link>
            </li>
          )}
        </ul>
        <div className="sidebar-footer">
          <button className="theme-toggle" onClick={toggle}>
            {mode === 'dark' ? '☀️ Light Mode' : '🌙 Dark Mode'}
          </button>
          <button className="logout-btn" onClick={authLogout}>Logout</button>
        </div>
      </nav>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
