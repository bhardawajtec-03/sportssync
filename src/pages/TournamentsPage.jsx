import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MapPin, Plus, Search, Users } from 'lucide-react';
import { createTournament, getTournaments } from '../api/client';
import { Modal } from '../components/Modal';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/StateViews';
import { useAuth } from '../store/auth';
import { useToast } from '../store/toast';

const STATUS_CHIPS = [
  { key: 'all', label: 'All' },
  { key: 'live', label: 'Live' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'completed', label: 'Completed' },
];

export function TournamentsPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const isCoordinator = user?.role === 'coordinator' || user?.role === 'admin';

  const [tournaments, setTournaments] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [newForm, setNewForm] = useState({
    name: '',
    sport: 'Cricket',
    startDate: '2026-12-20',
    endDate: '2026-12-30',
    venue: 'Main Oval Ground',
    teamsCount: 6,
  });
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const res = await getTournaments({ status: statusFilter, q: search.trim() });
    if (res.success) {
      setTournaments(res.data || []);
    } else {
      setError(res.error?.message || 'Unable to load tournaments.');
    }
    setLoading(false);
  }, [statusFilter, search]);

  useEffect(() => {
    const timer = setTimeout(load, 150);
    return () => clearTimeout(timer);
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newForm.name.trim()) return;
    setCreating(true);
    const res = await createTournament(newForm);
    setCreating(false);
    if (!res.success) {
      addToast(res.error?.message || 'Failed to create tournament.', 'error');
      return;
    }
    setTournaments((prev) => [res.data, ...prev]);
    addToast(`Created "${res.data.name}"`, 'success');
    setCreateOpen(false);
    setNewForm({ name: '', sport: 'Cricket', startDate: '2026-12-20', endDate: '2026-12-30', venue: 'Main Oval Ground', teamsCount: 6 });
  };

  return (
    <div className="container" style={{ padding: '24px 20px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16, marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: '1.85rem', marginBottom: 4 }}>Tournaments &amp; Fixtures</h1>
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>
            Follow live scores, schedules, points tables, and tournament rules.
          </p>
        </div>
        {isCoordinator && (
          <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            <Plus size={18} aria-hidden="true" />
            Create Tournament
          </button>
        )}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, marginBottom: 24 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }} role="group" aria-label="Filter by status">
          {STATUS_CHIPS.map((c) => (
            <button
              key={c.key}
              type="button"
              className={`chip${statusFilter === c.key ? ' active' : ''}`}
              aria-pressed={statusFilter === c.key}
              onClick={() => setStatusFilter(c.key)}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div style={{ position: 'relative', minWidth: 260 }}>
          <label htmlFor="tourn-search" className="sr-only">Search tournaments</label>
          <Search
            size={16}
            color="#94a3b8"
            aria-hidden="true"
            style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
          />
          <input
            id="tourn-search"
            type="search"
            className="input"
            placeholder="Search tournaments..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ paddingLeft: 38 }}
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="card"><LoadingSkeleton rows={4} /></div>
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : tournaments.length === 0 ? (
        <div className="card">
          <EmptyState
            title="No tournaments match your filter"
            message="Try clearing your search or switching the status filter."
            actionLabel="Show All Tournaments"
            onAction={() => { setStatusFilter('all'); setSearch(''); }}
          />
        </div>
      ) : (
        <div className="grid grid-3">
          {tournaments.map((t) => (
            <article key={t.id} className="card card-interactive" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <span className="badge badge-neutral">{t.sport}</span>
                  <span
                    className={`badge ${
                      t.status === 'live'
                        ? 'badge-success'
                        : t.status === 'upcoming'
                          ? 'badge-info'
                          : 'badge-neutral'
                    }`}
                    style={{ textTransform: 'capitalize' }}
                  >
                    {t.status}
                  </span>
                </div>
                <h2 style={{ fontSize: '1.2rem', marginBottom: 10 }}>{t.name}</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: 18 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Calendar size={15} aria-hidden="true" /> {t.startDate} to {t.endDate}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <MapPin size={15} aria-hidden="true" /> {t.venue}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Users size={15} aria-hidden="true" /> {t.teamsCount} teams
                  </span>
                </div>
              </div>
              <Link to={`/tournaments/${t.id}`} className="btn btn-secondary" style={{ width: '100%' }}>
                Open Tournament
              </Link>
            </article>
          ))}
        </div>
      )}

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Create Tournament">
        <form onSubmit={handleCreate}>
          <div className="field">
            <label htmlFor="t-name">Tournament Name</label>
            <input
              id="t-name"
              className="input"
              value={newForm.name}
              onChange={(e) => setNewForm({ ...newForm, name: e.target.value })}
              required
              placeholder="Spring Inter-Hostel Cup"
            />
          </div>
          <div className="grid grid-2" style={{ gap: 12 }}>
            <div className="field">
              <label htmlFor="t-sport">Sport</label>
              <select
                id="t-sport"
                className="select"
                value={newForm.sport}
                onChange={(e) => setNewForm({ ...newForm, sport: e.target.value })}
              >
                <option value="Cricket">Cricket</option>
                <option value="Football">Football</option>
                <option value="Basketball">Basketball</option>
                <option value="Badminton">Badminton</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="t-teams">Teams Count</label>
              <input
                id="t-teams"
                type="number"
                min={2}
                max={32}
                className="input"
                value={newForm.teamsCount}
                onChange={(e) => setNewForm({ ...newForm, teamsCount: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-2" style={{ gap: 12 }}>
            <div className="field">
              <label htmlFor="t-start">Start Date</label>
              <input
                id="t-start"
                type="date"
                className="input"
                value={newForm.startDate}
                onChange={(e) => setNewForm({ ...newForm, startDate: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="t-end">End Date</label>
              <input
                id="t-end"
                type="date"
                className="input"
                value={newForm.endDate}
                onChange={(e) => setNewForm({ ...newForm, endDate: e.target.value })}
              />
            </div>
          </div>
          <div className="field">
            <label htmlFor="t-venue">Primary Venue</label>
            <input
              id="t-venue"
              className="input"
              value={newForm.venue}
              onChange={(e) => setNewForm({ ...newForm, venue: e.target.value })}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={creating}>
              {creating ? <span className="spinner" aria-hidden="true" /> : null}
              Create
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
