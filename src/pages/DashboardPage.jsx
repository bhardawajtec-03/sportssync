import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Calendar, ClipboardCheck, Trophy, Users } from 'lucide-react';
import { getDashboardSummary } from '../api/client';
import { animateCardsEntry } from '../animations/gsapHelpers';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/StateViews';
import { useAuth } from '../store/auth';
import { formatDateTime } from '../utils/formatters';

function WidgetCard({ title, loading, error, onRetry, empty, emptyProps, children }) {
  return (
    <section className="card animate-card" aria-label={title}>
      <h2 style={{ fontSize: '1.1rem', marginBottom: 14 }}>{title}</h2>
      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : error ? (
        <ErrorState message={error} onRetry={onRetry} />
      ) : empty ? (
        <EmptyState {...emptyProps} />
      ) : (
        children
      )}
    </section>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!user?.role) return;
    setLoading(true);
    setError('');
    const res = await getDashboardSummary(user.role);
    if (res.success) {
      setData(res.data);
    } else {
      setError(res.error?.message || 'Unable to load dashboard widgets.');
    }
    setLoading(false);
  }, [user?.role]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!loading && data && containerRef.current) {
      animateCardsEntry(containerRef.current);
    }
  }, [loading, data]);

  const role = user?.role || 'student';

  return (
    <div ref={containerRef}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: '1.75rem', marginBottom: 4 }}>Welcome back, {user?.name}</h1>
        <p style={{ color: 'var(--text-muted)', margin: 0 }}>
          {role.charAt(0).toUpperCase() + role.slice(1)} overview · {user?.department}
        </p>
      </div>

      {role === 'student' && (
        <div className="grid grid-2">
          <WidgetCard
            title="Upcoming Trials"
            loading={loading}
            error={error}
            onRetry={load}
            empty={!data?.upcomingTrials?.length}
            emptyProps={{
              title: 'No upcoming trials',
              message: 'Check open sports to register for upcoming campus trials.',
              actionLabel: 'Browse Sports',
              onAction: () => navigate('/sports'),
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {data?.upcomingTrials?.map((t) => (
                <div
                  key={t.id}
                  style={{
                    padding: 12,
                    borderRadius: 10,
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{t.title}</div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      {t.venue} · {formatDateTime(t.date)}
                    </div>
                  </div>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate('/trials')}>
                    View
                  </button>
                </div>
              ))}
            </div>
          </WidgetCard>

          <WidgetCard
            title="Next Match & Personal Stats"
            loading={loading}
            error={error}
            onRetry={load}
            empty={!data?.nextMatch && !data?.personalStats}
            emptyProps={{
              title: 'No scheduled matches',
              message: 'Explore active tournaments to see upcoming fixtures.',
              actionLabel: 'View Tournaments',
              onAction: () => navigate('/tournaments'),
            }}
          >
            {data?.nextMatch && (
              <div
                style={{
                  padding: 14,
                  borderRadius: 12,
                  background: 'var(--accent-soft)',
                  border: '1px solid rgba(47, 123, 255, 0.35)',
                  marginBottom: 14,
                }}
              >
                <div style={{ fontSize: '0.78rem', color: '#93c5fd', fontWeight: 600 }}>NEXT MATCH</div>
                <div style={{ fontWeight: 700, fontSize: '1.05rem', marginTop: 4 }}>{data.nextMatch.title}</div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                  {data.nextMatch.venue} · {formatDateTime(data.nextMatch.kickoffIso)}
                </div>
              </div>
            )}
            <div className="grid grid-3" style={{ gap: 10 }}>
              <div style={{ padding: 12, borderRadius: 10, background: 'rgba(5,7,13,0.45)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Matches</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 700 }}>{data?.personalStats?.matches ?? 0}</div>
              </div>
              <div style={{ padding: 12, borderRadius: 10, background: 'rgba(5,7,13,0.45)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Runs</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 700 }}>{data?.personalStats?.runs ?? 0}</div>
              </div>
              <div style={{ padding: 12, borderRadius: 10, background: 'rgba(5,7,13,0.45)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Wickets</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 700 }}>{data?.personalStats?.wickets ?? 0}</div>
              </div>
            </div>
          </WidgetCard>

          <WidgetCard
            title="Registered Sports"
            loading={loading}
            error={error}
            onRetry={load}
            empty={!data?.registeredSports?.length}
            emptyProps={{
              title: 'No sports registered yet',
              message: 'Pick your sport and preferred playing position to join trials.',
              actionLabel: 'Register for Sports',
              onAction: () => navigate('/sports'),
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {data?.registeredSports?.map((r) => (
                <div
                  key={r.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: 10,
                    borderRadius: 10,
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{r.sportName}</div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Role: {r.position}</div>
                  </div>
                  <span
                    className={`badge ${
                      r.status === 'approved' ? 'badge-success' : r.status === 'rejected' ? 'badge-danger' : 'badge-warning'
                    }`}
                    style={{ textTransform: 'capitalize' }}
                  >
                    {r.status}
                  </span>
                </div>
              ))}
            </div>
          </WidgetCard>

          <WidgetCard
            title="Unread Announcements"
            loading={loading}
            error={error}
            onRetry={load}
            empty={!data?.announcements?.length}
            emptyProps={{
              title: 'All caught up',
              message: 'You have no unread announcements.',
              actionLabel: 'View Notification History',
              onAction: () => navigate('/notifications'),
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {data?.announcements?.map((a) => (
                <div key={a.id} style={{ padding: 10, borderRadius: 10, background: 'rgba(5,7,13,0.45)' }}>
                  <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>{a.title}</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{a.body}</div>
                </div>
              ))}
            </div>
          </WidgetCard>
        </div>
      )}

      {role === 'coach' && (
        <div className="grid grid-3">
          <WidgetCard
            title="Pending Evaluations"
            loading={loading}
            error={error}
            onRetry={load}
            empty={!data?.pendingEvaluations?.length}
            emptyProps={{
              title: 'No pending evaluations',
              message: 'All candidates in your active trials have been scored.',
              actionLabel: 'Open Trials',
              onAction: () => navigate('/trials'),
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {data?.pendingEvaluations?.map((c) => (
                <div
                  key={c.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: 10,
                    borderRadius: 10,
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{c.name}</div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      {c.department} · {c.position}
                    </div>
                  </div>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/trials')}>
                    Score
                  </button>
                </div>
              ))}
            </div>
          </WidgetCard>

          <WidgetCard title="Shortlist Summary" loading={loading} error={error} onRetry={load} empty={false}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
              <ClipboardCheck size={28} color="#5a9bff" aria-hidden="true" />
              <div>
                <div style={{ fontSize: '2rem', fontWeight: 700, fontFamily: 'var(--font-heading)' }}>
                  {data?.shortlistCount ?? 0}
                </div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Athletes shortlisted this term</div>
              </div>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate('/teams')}>
              Manage Squads
            </button>
          </WidgetCard>

          <WidgetCard
            title="Upcoming Team Matches"
            loading={loading}
            error={error}
            onRetry={load}
            empty={!data?.upcomingMatches?.length}
            emptyProps={{
              title: 'No upcoming matches',
              message: 'Check tournament schedules for upcoming fixtures.',
              actionLabel: 'View Tournaments',
              onAction: () => navigate('/tournaments'),
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {data?.upcomingMatches?.map((m) => (
                <div key={m.id} style={{ padding: 10, borderRadius: 10, border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontWeight: 600 }}>
                    {m.teamA} vs {m.teamB}
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    {m.date} · {m.time} · {m.ground}
                  </div>
                </div>
              ))}
            </div>
          </WidgetCard>
        </div>
      )}

      {role === 'coordinator' && (
        <div className="grid grid-2">
          <WidgetCard
            title="Active Tournaments"
            loading={loading}
            error={error}
            onRetry={load}
            empty={!data?.activeTournaments?.length}
            emptyProps={{
              title: 'No active tournaments',
              message: 'Create a tournament to start generating fixtures.',
              actionLabel: 'Create Tournament',
              onAction: () => navigate('/tournaments'),
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {data?.activeTournaments?.map((t) => (
                <div
                  key={t.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: 10,
                    borderRadius: 10,
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{t.name}</div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      {t.sport} · {t.teamsCount} teams
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => navigate(`/tournaments/${t.id}`)}
                  >
                    Manage
                  </button>
                </div>
              ))}
            </div>
          </WidgetCard>

          <WidgetCard title="Registrations & Schedule Conflicts" loading={loading} error={error} onRetry={load} empty={false}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <Users size={24} color="#5a9bff" aria-hidden="true" />
              <div>
                <div style={{ fontSize: '1.6rem', fontWeight: 700 }}>{data?.registrationCount ?? 0}</div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Total active registrations</div>
              </div>
            </div>
            {data?.scheduleConflicts?.map((c) => (
              <div key={c.id} className="alert alert-warning" style={{ marginBottom: 10 }}>
                <AlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
                <span>{c.message}</span>
              </div>
            ))}
          </WidgetCard>

          <WidgetCard
            title="Today's Facility Bookings"
            loading={loading}
            error={error}
            onRetry={load}
            empty={!data?.todaysBookings?.length}
            emptyProps={{
              title: 'No bookings today',
              message: 'Book a ground or court for team practice.',
              actionLabel: 'Open Facilities',
              onAction: () => navigate('/facilities'),
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {data?.todaysBookings?.map((b) => (
                <div key={b.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{b.facilityName}</div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      {b.slot} · {b.userName}
                    </div>
                  </div>
                  <span className={`badge ${b.status === 'approved' ? 'badge-success' : 'badge-warning'}`}>
                    {b.status}
                  </span>
                </div>
              ))}
            </div>
          </WidgetCard>
        </div>
      )}

      {role === 'admin' && (
        <div className="grid grid-2">
          <WidgetCard title="College-Wide KPIs" loading={loading} error={error} onRetry={load} empty={false}>
            <div className="grid grid-2" style={{ gap: 12 }}>
              <div style={{ padding: 14, borderRadius: 12, background: 'rgba(5,7,13,0.45)' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Participation</div>
                <div style={{ fontSize: '1.6rem', fontWeight: 700 }}>{data?.kpis?.participationRate || '—'}</div>
              </div>
              <div style={{ padding: 14, borderRadius: 12, background: 'rgba(5,7,13,0.45)' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Registrations</div>
                <div style={{ fontSize: '1.6rem', fontWeight: 700 }}>{data?.kpis?.totalRegistrations ?? 0}</div>
              </div>
              <div style={{ padding: 14, borderRadius: 12, background: 'rgba(5,7,13,0.45)' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Selection Ratio</div>
                <div style={{ fontSize: '1.6rem', fontWeight: 700 }}>{data?.kpis?.selectionRatio || '—'}</div>
              </div>
              <div style={{ padding: 14, borderRadius: 12, background: 'rgba(5,7,13,0.45)' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Facility Utilization</div>
                <div style={{ fontSize: '1.6rem', fontWeight: 700 }}>{data?.kpis?.facilityUtilization || '—'}</div>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ marginTop: 14 }}
              onClick={() => navigate('/analytics')}
            >
              Open Full Analytics
            </button>
          </WidgetCard>

          <WidgetCard
            title="Pending Facility Approvals"
            loading={loading}
            error={error}
            onRetry={load}
            empty={!data?.pendingApprovals?.length}
            emptyProps={{
              title: 'No pending approvals',
              message: 'All facility requests have been reviewed.',
              actionLabel: 'View Facility Schedule',
              onAction: () => navigate('/facilities'),
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {data?.pendingApprovals?.map((b) => (
                <div
                  key={b.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: 10,
                    borderRadius: 10,
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{b.facilityName}</div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      {b.date} · {b.slot} · {b.userName}
                    </div>
                  </div>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate('/facilities')}>
                    Review
                  </button>
                </div>
              ))}
            </div>
          </WidgetCard>

          <WidgetCard
            title="Recent Activity Feed"
            loading={loading}
            error={error}
            onRetry={load}
            empty={!data?.recentActivity?.length}
            emptyProps={{ title: 'No recent activity', message: 'Audit events will appear here.' }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {data?.recentActivity?.map((log) => (
                <div key={log.id} style={{ padding: 10, borderRadius: 10, background: 'rgba(5,7,13,0.45)' }}>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{log.action}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {log.actor} · {log.target}
                  </div>
                </div>
              ))}
            </div>
          </WidgetCard>
        </div>
      )}
    </div>
  );
}
