import React from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Shield } from 'lucide-react';
import { useAuth } from '../store/auth';

export function PublicLayout() {
  const { isAuthenticated } = useAuth();

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          background: 'rgba(5, 7, 13, 0.8)',
          backdropFilter: 'blur(12px)',
          borderBottom: '1px solid var(--border-subtle)',
        }}
      >
        <div
          className="container"
          style={{
            height: 68,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          <Link
            to="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              color: '#fff',
              fontFamily: 'var(--font-heading)',
              fontWeight: 700,
              fontSize: '1.2rem',
              textDecoration: 'none',
            }}
          >
            <span
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                background: 'var(--accent-primary)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 0 18px rgba(47, 123, 255, 0.5)',
              }}
            >
              <Shield size={18} color="#fff" aria-hidden="true" />
            </span>
            SportSync
          </Link>

          <nav aria-label="Primary navigation" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <NavLink
              to="/tournaments"
              className="btn btn-ghost btn-sm"
              style={({ isActive }) => (isActive ? { color: '#fff', background: 'var(--accent-soft)' } : undefined)}
            >
              Tournaments
            </NavLink>
            {isAuthenticated ? (
              <Link to="/dashboard" className="btn btn-primary btn-sm">
                Dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-secondary btn-sm">
                  Login
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm">
                  Register
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main id="main-content" style={{ flex: 1 }}>
        <Outlet />
      </main>

      <footer
        style={{
          borderTop: '1px solid var(--border-subtle)',
          padding: '28px 0',
          color: 'var(--text-muted)',
          fontSize: '0.875rem',
        }}
      >
        <div
          className="container"
          style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 }}
        >
          <span>© {new Date().getFullYear()} SportSync — College Sports Management Platform</span>
          <span>Built with accessibility, clarity, and performance in mind.</span>
        </div>
      </footer>
    </div>
  );
}
