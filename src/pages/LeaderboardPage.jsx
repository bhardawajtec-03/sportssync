import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowUpDown, Download, Search } from 'lucide-react';
import { getLeaderboard } from '../api/client';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/StateViews';
import { useAuth } from '../store/auth';
import { useToast } from '../store/toast';
import { exportToCsv } from '../utils/formatters';

const METRICS = [
  { key: 'overall', label: 'Overall' },
  { key: 'batting', label: 'Batting' },
  { key: 'bowling', label: 'Bowling' },
  { key: 'fielding', label: 'Fielding' },
];

export function LeaderboardPage() {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [scope, setScope] = useState('all-time');
  const [sport, setSport] = useState('all');
  const [metric, setMetric] = useState('overall');
  const [search, setSearch] = useState('');
  const [sortDir, setSortDir] = useState('desc');
  const [rows, setRows] = useState([]);
  const [potMeta, setPotMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const res = await getLeaderboard({ scope, sport, includeMeta: 'true' });
    if (res.success) {
      if (Array.isArray(res.data)) {
        setRows(res.data);
        setPotMeta(null);
      } else {
        setRows(res.data?.rows || []);
        setPotMeta(res.data || null);
      }
    } else {
      setError(res.error?.message || 'Unable to load leaderboard.');
    }
    setLoading(false);
  }, [scope, sport]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q ? rows.filter((r) => r.name.toLowerCase().includes(q)) : [...rows];
    list.sort((a, b) => {
      const av = a[metric] ?? 0;
      const bv = b[metric] ?? 0;
      return sortDir === 'asc' ? av - bv : bv - av;
    });
    return list;
  }, [rows, search, metric, sortDir]);

  const handleExport = () => {
    exportToCsv(
      `sportsync-leaderboard-${scope}-${metric}.csv`,
      ['Rank', 'Player', 'Role', 'Sport', 'Matches', metric.toUpperCase()],
      filteredAndSorted.map((r, i) => [i + 1, r.name, r.role, r.sport, r.matches, r[metric]])
    );
    addToast('Leaderboard CSV exported.', 'success');
  };

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16, marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', marginBottom: 4 }}>Leaderboard</h1>
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>
            Compare athlete performance across tournaments, sports, and all-time records.
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={handleExport} disabled={filteredAndSorted.length === 0}>
          <Download size={16} aria-hidden="true" />
          Export CSV
        </button>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <label htmlFor="lb-scope" className="sr-only">Scope</label>
              <select
                id="lb-scope"
                className="select"
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                style={{ minWidth: 160 }}
              >
                <option value="all-time">All-Time</option>
                <option value="tournament">Current Tournament</option>
                <option value="sport">By Sport</option>
              </select>
            </div>
            {scope === 'sport' && (
              <div>
                <label htmlFor="lb-sport" className="sr-only">Sport</label>
                <select
                  id="lb-sport"
                  className="select"
                  value={sport}
                  onChange={(e) => setSport(e.target.value)}
                  style={{ minWidth: 150 }}
                >
                  <option value="all">All Sports</option>
                  <option value="Cricket">Cricket</option>
                  <option value="Basketball">Basketball</option>
                </select>
              </div>
            )}
          </div>

          <div style={{ position: 'relative', minWidth: 240 }}>
            <label htmlFor="lb-search" className="sr-only">Search player by name</label>
            <Search
              size={16}
              color="#94a3b8"
              aria-hidden="true"
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              id="lb-search"
              type="search"
              className="input"
              placeholder="Search player..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ paddingLeft: 38 }}
            />
          </div>
        </div>

        <div className="tabs" role="tablist" aria-label="Leaderboard metrics" style={{ marginBottom: 0 }}>
          {METRICS.map((m) => (
            <button
              key={m.key}
              type="button"
              role="tab"
              aria-selected={metric === m.key}
              className={`tab-btn${metric === m.key ? ' active' : ''}`}
              onClick={() => setMetric(m.key)}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {potMeta?.playerOfTournament && (
        <div className="card" style={{ marginBottom: 20, borderColor: 'rgba(47,123,255,0.4)', background: 'var(--accent-soft)' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <div>
              <span className="badge badge-info" style={{ marginBottom: 6 }}>Player of the Tournament Leader</span>
              <h2 style={{ fontSize: '1.2rem', margin: '4px 0' }}>
                {potMeta.playerOfTournament.name} · POT Index {potMeta.playerOfTournament.potScore}
              </h2>
              <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                {potMeta.formula}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="card">
        {loading ? (
          <LoadingSkeleton rows={6} />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : filteredAndSorted.length === 0 ? (
          <EmptyState
            title="No players found"
            message="Adjust your search query or scope filter."
            actionLabel="Reset Filters"
            onAction={() => { setSearch(''); setScope('all-time'); setSport('all'); }}
          />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Player</th>
                  <th>Role</th>
                  <th>Matches</th>
                  <th>
                    <button type="button" onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}>
                      {metric.toUpperCase()} SCORE
                      <ArrowUpDown size={14} aria-hidden="true" />
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredAndSorted.map((row, idx) => {
                  const isMe = user?.id === row.id;
                  return (
                    <tr key={row.id} className={isMe ? 'row-highlight' : undefined}>
                      <td style={{ fontWeight: 700 }}>#{idx + 1}</td>
                      <td style={{ fontWeight: 600 }}>
                        {row.name} {isMe && <span className="badge badge-info">You</span>}
                      </td>
                      <td>{row.role}</td>
                      <td>{row.matches}</td>
                      <td style={{ fontWeight: 700 }}>{row[metric]}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
