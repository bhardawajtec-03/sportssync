import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bell, LogOut, Menu, Search, Settings, Shield, User, X } from 'lucide-react';
import { globalSearch } from '../api/client';
import { getNavForRole } from '../router/navConfig';
import { useAuth } from '../store/auth';
import { useNotifications } from '../store/notifications';
import { formatDateTime } from '../utils/formatters';
import './DashboardLayout.css';

export function DashboardLayout() {
  const { user, logout } = useAuth();
  const { items: notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searching, setSearching] = useState(false);

  const notifRef = useRef(null);
  const profileRef = useRef(null);
  const searchRef = useRef(null);

  const navItems = getNavForRole(user?.role || 'student');

  useEffect(() => {
    setMobileNavOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchResults(null);
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        setMobileNavOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
        setSearchResults(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults(null);
      return undefined;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      const res = await globalSearch(q);
      if (res.success) {
        setSearchResults(res.data);
      }
      setSearching(false);
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleLogout = async () => {
    navigate('/login', { replace: true, state: null });
    await logout();
  };

  const renderNavLinks = () => (
    <nav className="dash-nav" aria-label="Dashboard navigation">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) => `dash-nav-link${isActive ? ' active' : ''}`}
            title={item.label}
          >
            <Icon size={20} aria-hidden="true" />
            <span className="dash-nav-label">{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="dash-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <aside className="dash-sidebar" aria-label="Sidebar">
        <Link to="/" className="dash-brand">
          <span
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              background: 'var(--accent-primary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Shield size={18} color="#fff" aria-hidden="true" />
          </span>
          <span className="dash-brand-text">SportSync</span>
        </Link>
        {renderNavLinks()}
      </aside>

      {mobileNavOpen && (
        <div
          className="mobile-drawer-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileNavOpen(false);
          }}
        >
          <div className="mobile-drawer-nav">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.1rem' }}>SportSync</span>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            {renderNavLinks()}
          </div>
        </div>
      )}

      <div className="dash-main">
        <header className="dash-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1 }}>
            <button
              type="button"
              className="btn btn-ghost btn-icon mobile-menu-btn"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={20} aria-hidden="true" />
            </button>

            <div className="dash-search-wrap" ref={searchRef}>
              <label htmlFor="global-search" className="sr-only">
                Search sports, tournaments, or players
              </label>
              <div style={{ position: 'relative' }}>
                <Search
                  size={16}
                  color="#94a3b8"
                  aria-hidden="true"
                  style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  id="global-search"
                  type="search"
                  className="input"
                  placeholder="Search sports, tournaments, players..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{ paddingLeft: 38, minHeight: 40 }}
                />
              </div>

              {(searching || searchResults) && (
                <div className="dash-search-dropdown" role="region" aria-label="Search results">
                  {searching ? (
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Searching...</div>
                  ) : (
                    <>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 6 }}>
                        Tournaments ({searchResults.tournaments?.length || 0})
                      </div>
                      {searchResults.tournaments?.map((t) => (
                        <Link
                          key={t.id}
                          to={`/tournaments/${t.id}`}
                          onClick={() => { setSearchResults(null); setSearchQuery(''); }}
                          style={{ display: 'block', padding: '6px 8px', borderRadius: 8, color: '#fff' }}
                        >
                          {t.name} <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>({t.sport})</span>
                        </Link>
                      ))}
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: '8px 0 6px' }}>
                        Sports ({searchResults.sports?.length || 0})
                      </div>
                      {searchResults.sports?.map((s) => (
                        <Link
                          key={s.id}
                          to={user?.role === 'student' ? '/sports' : '/tournaments'}
                          onClick={() => { setSearchResults(null); setSearchQuery(''); }}
                          style={{ display: 'block', padding: '6px 8px', borderRadius: 8, color: '#fff' }}
                        >
                          {s.name}
                        </Link>
                      ))}
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: '8px 0 6px' }}>
                        Players ({searchResults.players?.length || 0})
                      </div>
                      {searchResults.players?.slice(0, 5).map((p) => (
                        <Link
                          key={p.id}
                          to="/leaderboard"
                          onClick={() => { setSearchResults(null); setSearchQuery(''); }}
                          style={{ display: 'block', padding: '6px 8px', borderRadius: 8, color: '#fff' }}
                        >
                          {p.name} <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>· {p.role}</span>
                        </Link>
                      ))}
                      {!searchResults.tournaments?.length &&
                        !searchResults.sports?.length &&
                        !searchResults.players?.length && (
                          <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem', padding: '4px 0' }}>
                            No matching results.
                          </div>
                        )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ position: 'relative' }} ref={notifRef}>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                aria-label={`Notifications (${unreadCount} unread)`}
                aria-expanded={notifOpen}
                onClick={() => setNotifOpen((prev) => !prev)}
                style={{ position: 'relative' }}
              >
                <Bell size={20} aria-hidden="true" />
                {unreadCount > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: 6,
                      right: 6,
                      minWidth: 18,
                      height: 18,
                      padding: '0 5px',
                      borderRadius: 999,
                      background: 'var(--accent-primary)',
                      color: '#fff',
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="dash-dropdown-menu" role="region" aria-label="Notifications panel">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                    <strong>Notifications</strong>
                    {unreadCount > 0 && (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={markAllAsRead}>
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 280, overflowY: 'auto' }}>
                    {notifications.length === 0 ? (
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', margin: 0 }}>
                        No notifications yet.
                      </p>
                    ) : (
                      notifications.slice(0, 5).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => markAsRead(n.id)}
                          style={{
                            textAlign: 'left',
                            background: n.read ? 'transparent' : 'var(--accent-soft)',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: 10,
                            padding: '10px 12px',
                            cursor: 'pointer',
                          }}
                        >
                          <div style={{ fontWeight: 600, fontSize: '0.875rem', color: '#fff' }}>{n.title}</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4 }}>
                            {formatDateTime(n.createdAt)}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                  <div style={{ marginTop: 10, borderTop: '1px solid var(--border-subtle)', paddingTop: 8, textAlign: 'center' }}>
                    <Link to="/notifications" onClick={() => setNotifOpen(false)} style={{ fontSize: '0.875rem' }}>
                      View all notifications
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <div style={{ position: 'relative' }} ref={profileRef}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                aria-expanded={profileOpen}
                aria-label="Open profile menu"
                onClick={() => setProfileOpen((prev) => !prev)}
              >
                <User size={16} aria-hidden="true" />
                <span>{user?.name?.split(' ')[0] || 'Account'}</span>
                <span className="badge badge-info" style={{ textTransform: 'capitalize' }}>
                  {user?.role}
                </span>
              </button>

              {profileOpen && (
                <div className="dash-dropdown-menu" style={{ width: 220 }} role="menu">
                  <div style={{ padding: '6px 10px', borderBottom: '1px solid var(--border-subtle)', marginBottom: 6 }}>
                    <div style={{ fontWeight: 600 }}>{user?.name}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{user?.email}</div>
                  </div>
                  <Link
                    to="/profile"
                    role="menuitem"
                    className="dash-nav-link"
                    onClick={() => setProfileOpen(false)}
                  >
                    <User size={16} aria-hidden="true" />
                    Profile
                  </Link>
                  <Link
                    to="/settings"
                    role="menuitem"
                    className="dash-nav-link"
                    onClick={() => setProfileOpen(false)}
                  >
                    <Settings size={16} aria-hidden="true" />
                    Settings
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    className="dash-nav-link"
                    onClick={handleLogout}
                    style={{ width: '100%', background: 'none', border: 'none', cursor: 'pointer', color: '#fca5a5' }}
                  >
                    <LogOut size={16} aria-hidden="true" />
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main id="main-content" className="dash-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
