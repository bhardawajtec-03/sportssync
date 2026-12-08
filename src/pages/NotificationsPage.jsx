import React, { useMemo, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/StateViews';
import { useNotifications } from '../store/notifications';
import { formatDateTime } from '../utils/formatters';

const TYPES = [
  { key: 'all', label: 'All' },
  { key: 'match', label: 'Matches' },
  { key: 'trial', label: 'Trials' },
  { key: 'booking', label: 'Bookings' },
];

export function NotificationsPage() {
  const { items, unreadCount, loading, error, refresh, markAsRead, markAllAsRead } = useNotifications();
  const [typeFilter, setTypeFilter] = useState('all');

  const filtered = useMemo(() => {
    if (typeFilter === 'all') return items;
    return items.filter((n) => n.type === typeFilter);
  }, [items, typeFilter]);

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16, marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', marginBottom: 4 }}>Notifications</h1>
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>
            {unreadCount} unread notification{unreadCount === 1 ? '' : 's'}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={markAllAsRead}
          disabled={unreadCount === 0}
        >
          <CheckCheck size={16} aria-hidden="true" />
          Mark all as read
        </button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 20 }} role="group" aria-label="Filter notifications">
        {TYPES.map((t) => (
          <button
            key={t.key}
            type="button"
            className={`chip${typeFilter === t.key ? ' active' : ''}`}
            onClick={() => setTypeFilter(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="card">
        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : error ? (
          <ErrorState message={error} onRetry={refresh} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No notifications"
            message="Updates about matches, trial results, and facility bookings will appear here."
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {filtered.map((n) => (
              <div
                key={n.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 12,
                  padding: 14,
                  borderRadius: 12,
                  border: '1px solid var(--border-subtle)',
                  background: n.read ? 'transparent' : 'var(--accent-soft)',
                }}
              >
                <div style={{ display: 'flex', gap: 12 }}>
                  <Bell size={18} color={n.read ? '#94a3b8' : '#5a9bff'} aria-hidden="true" style={{ marginTop: 2 }} />
                  <div>
                    <div style={{ fontWeight: 600 }}>{n.title}</div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: '4px 0' }}>{n.body}</p>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {formatDateTime(n.createdAt)} · <span style={{ textTransform: 'capitalize' }}>{n.type}</span>
                    </div>
                  </div>
                </div>
                {!n.read && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => markAsRead(n.id)}>
                    Mark read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
