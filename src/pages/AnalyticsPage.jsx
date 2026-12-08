import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { Download, Save, Search } from 'lucide-react';
import {
  downloadAnalyticsCsv,
  getAdminAnalytics,
  getAdminUsers,
  getSports,
  updateAdminUserRole,
  updateSportWeights,
} from '../api/client';
import { ErrorState, LoadingSkeleton } from '../components/StateViews';
import { useToast } from '../store/toast';
import { formatDateTime } from '../utils/formatters';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

const PAGE_SIZE = 4;

export function AnalyticsPage() {
  const { addToast } = useToast();
  const [range, setRange] = useState('30d');
  const [department, setDepartment] = useState('all');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [logSearch, setLogSearch] = useState('');
  const [page, setPage] = useState(1);

  // Admin User Role & Weights management
  const [users, setUsers] = useState([]);
  const [cricketSport, setCricketSport] = useState(null);
  const [weights, setWeights] = useState(null);
  const [savingWeights, setSavingWeights] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const [res, uRes, spRes] = await Promise.all([
      getAdminAnalytics({ range, department }),
      getAdminUsers(),
      getSports(),
    ]);
    if (res.success) {
      setData(res.data);
    } else {
      setError(res.error?.message || 'Unable to load analytics.');
    }
    if (uRes.success) setUsers(uRes.data || []);
    if (spRes.success) {
      const cricket = (spRes.data || []).find((s) => s.name === 'Cricket');
      if (cricket) {
        setCricketSport(cricket);
        setWeights(cricket.scoringWeights);
      }
    }
    setLoading(false);
  }, [range, department]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredLogs = useMemo(() => {
    const logs = data?.auditLogs || [];
    const q = logSearch.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (l) =>
        l.actor.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.target.toLowerCase().includes(q)
    );
  }, [data, logSearch]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE));
  const pagedLogs = filteredLogs.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleExport = async () => {
    if (!data) return;
    const res = await downloadAnalyticsCsv({ range, department });
    if (!res.success) {
      addToast(res.error?.message || 'CSV export failed.', 'error');
      return;
    }
    addToast('Analytics CSV exported from server.', 'success');
  };

  const handleRoleChange = async (userId, nextRole) => {
    const res = await updateAdminUserRole(userId, { role: nextRole });
    if (!res.success) {
      addToast(res.error?.message || 'Failed to update role.', 'error');
      return;
    }
    setUsers((prev) => prev.map((u) => (u.id === userId ? res.data : u)));
    addToast(`Role updated to ${nextRole} (logged in Audit Log).`, 'success');
    load();
  };

  const weightsSum = weights
    ? Object.values(weights).reduce((s, v) => s + Number(v || 0), 0)
    : 0;

  const handleSaveWeights = async (e) => {
    e.preventDefault();
    if (!cricketSport || !weights) return;
    setSavingWeights(true);
    const res = await updateSportWeights(cricketSport.id, weights);
    setSavingWeights(false);
    if (!res.success) {
      addToast(res.error?.message || 'Invalid scoring weights.', 'error');
      return;
    }
    addToast('Scoring weights saved to database.', 'success');
    load();
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(148,163,184,0.1)' } },
      y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(148,163,184,0.1)' } },
    },
  };

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16, marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', marginBottom: 4 }}>Admin Analytics</h1>
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>
            Campus-wide participation, selection funnel, facility utilization, and audit logs.
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={handleExport} disabled={!data}>
          <Download size={16} aria-hidden="true" />
          Export CSV
        </button>
      </div>

      <div className="card" style={{ marginBottom: 20, display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <label htmlFor="an-range" style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 4 }}>
            Date Range
          </label>
          <select id="an-range" className="select" value={range} onChange={(e) => setRange(e.target.value)}>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="semester">Full Semester</option>
          </select>
        </div>
        <div>
          <label htmlFor="an-dept" style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 4 }}>
            Department
          </label>
          <select id="an-dept" className="select" value={department} onChange={(e) => setDepartment(e.target.value)}>
            <option value="all">All Departments</option>
            <option value="Computer Science">Computer Science</option>
            <option value="Mechanical">Mechanical</option>
            <option value="Electronics">Electronics</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="card"><LoadingSkeleton rows={6} /></div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
          <div className="grid grid-4" style={{ marginBottom: 24 }}>
            <div className="card">
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Participation</div>
              <div style={{ fontSize: '1.9rem', fontWeight: 700 }}>{data.kpis.participation}</div>
            </div>
            <div className="card">
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Registrations</div>
              <div style={{ fontSize: '1.9rem', fontWeight: 700 }}>{data.kpis.registrations}</div>
            </div>
            <div className="card">
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Selections</div>
              <div style={{ fontSize: '1.9rem', fontWeight: 700 }}>{data.kpis.selections}</div>
            </div>
            <div className="card">
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Facility Utilization</div>
              <div style={{ fontSize: '1.9rem', fontWeight: 700 }}>{data.kpis.utilization}%</div>
            </div>
          </div>

          <div className="grid grid-3" style={{ marginBottom: 24 }}>
            <section className="card">
              <h2 style={{ fontSize: '1.05rem', marginBottom: 14 }}>Participation by Sport</h2>
              <div style={{ height: 220 }}>
                <Bar
                  options={chartOptions}
                  data={{
                    labels: data.bySport.map((s) => s.sport),
                    datasets: [{ label: 'Athletes', data: data.bySport.map((s) => s.count), backgroundColor: '#2f7bff' }],
                  }}
                />
              </div>
            </section>

            <section className="card">
              <h2 style={{ fontSize: '1.05rem', marginBottom: 14 }}>Selection Funnel</h2>
              <div style={{ height: 220 }}>
                <Bar
                  options={chartOptions}
                  data={{
                    labels: data.funnel.map((f) => f.stage),
                    datasets: [{ label: 'Count', data: data.funnel.map((f) => f.count), backgroundColor: '#5a9bff' }],
                  }}
                />
              </div>
            </section>

            <section className="card">
              <h2 style={{ fontSize: '1.05rem', marginBottom: 14 }}>Facility Utilization (%)</h2>
              <div style={{ height: 220 }}>
                <Bar
                  options={chartOptions}
                  data={{
                    labels: data.facilityUtilization.map((f) => f.facility),
                    datasets: [{ label: '%', data: data.facilityUtilization.map((f) => f.percent), backgroundColor: '#22c55e' }],
                  }}
                />
              </div>
            </section>
          </div>

          <section className="card">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 14 }}>
              <h2 style={{ fontSize: '1.15rem', margin: 0 }}>Audit Log</h2>
              <div style={{ position: 'relative', minWidth: 240 }}>
                <label htmlFor="audit-search" className="sr-only">Search audit log</label>
                <Search
                  size={16}
                  color="#94a3b8"
                  aria-hidden="true"
                  style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  id="audit-search"
                  type="search"
                  className="input"
                  placeholder="Search actor or action..."
                  value={logSearch}
                  onChange={(e) => { setLogSearch(e.target.value); setPage(1); }}
                  style={{ paddingLeft: 38 }}
                />
              </div>
            </div>

            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Actor</th>
                    <th>Action</th>
                    <th>Target</th>
                    <th>Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedLogs.map((log) => (
                    <tr key={log.id}>
                      <td style={{ fontWeight: 600 }}>{log.actor}</td>
                      <td>{log.action}</td>
                      <td>{log.target}</td>
                      <td>{formatDateTime(log.timestamp)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Page {page} of {totalPages}
              </span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </section>

          <div className="grid grid-2" style={{ marginTop: 24 }}>
            <section className="card">
              <h2 style={{ fontSize: '1.15rem', marginBottom: 14 }}>User &amp; Role Management</h2>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Role</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.slice(0, 12).map((u) => (
                      <tr key={u.id}>
                        <td style={{ fontWeight: 600 }}>{u.name}</td>
                        <td style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{u.email}</td>
                        <td>
                          <select
                            aria-label={`Role for ${u.name}`}
                            className="select"
                            value={u.role}
                            onChange={(e) => handleRoleChange(u.id, e.target.value)}
                            style={{ padding: '4px 8px', minHeight: 36 }}
                          >
                            <option value="student">Student</option>
                            <option value="coach">Coach</option>
                            <option value="coordinator">Coordinator</option>
                            <option value="admin">Admin</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {weights && (
              <section className="card">
                <h2 style={{ fontSize: '1.15rem', marginBottom: 4 }}>Cricket Evaluation Weights</h2>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 14 }}>
                  Configurable weights must sum to 100 (current sum: <strong>{weightsSum}</strong>).
                </p>
                <form onSubmit={handleSaveWeights}>
                  <div className="grid grid-2" style={{ gap: 10 }}>
                    {Object.entries(weights).map(([key, val]) => (
                      <div key={key} className="field" style={{ marginBottom: 8 }}>
                        <label htmlFor={`w-${key}`} style={{ textTransform: 'capitalize' }}>{key}</label>
                        <input
                          id={`w-${key}`}
                          type="number"
                          min={0}
                          max={100}
                          className="input"
                          value={val}
                          onChange={(e) => setWeights({ ...weights, [key]: Number(e.target.value) })}
                        />
                      </div>
                    ))}
                  </div>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={savingWeights || weightsSum !== 100}
                  >
                    <Save size={15} aria-hidden="true" />
                    {savingWeights ? 'Saving...' : 'Save Weights'}
                  </button>
                </form>
              </section>
            )}
          </div>
        </>
      )}
    </div>
  );
}
