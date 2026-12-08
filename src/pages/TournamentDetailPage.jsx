import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, ArrowUpDown, Award, Edit3, Plus, Sparkles } from 'lucide-react';
import {
  createTournamentTeam,
  enterFixtureResult,
  generateTournamentSchedule,
  getTournamentDetail,
  updateFixture,
  updateTournament,
} from '../api/client';
import { Drawer } from '../components/Drawer';
import { Modal } from '../components/Modal';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/StateViews';
import { useAuth } from '../store/auth';
import { useToast } from '../store/toast';
import { formatNRR } from '../utils/formatters';

const TABS = ['Fixtures', 'Points Table', 'Teams', 'Leaderboard', 'Rules'];

export function TournamentDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { addToast } = useToast();
  const isCoordinator = user?.role === 'coordinator' || user?.role === 'admin';

  const [tournament, setTournament] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('Fixtures');
  const [groupFilter, setGroupFilter] = useState('All');

  const [selectedMatch, setSelectedMatch] = useState(null);
  const [generating, setGenerating] = useState(false);

  // Manual fixture edit
  const [editingFixture, setEditingFixture] = useState(null);
  const [savingFixture, setSavingFixture] = useState(false);

  // Match result entry
  const [resultFixture, setResultFixture] = useState(null);
  const [resultForm, setResultForm] = useState({
    status: 'completed',
    teamARuns: 165,
    teamAOversFaced: '20.0',
    teamAWicketsLost: 6,
    teamAAllOut: false,
    teamBRuns: 148,
    teamBOversFaced: '20.0',
    teamBWicketsLost: 8,
    teamBAllOut: false,
    allottedOvers: 20,
    summary: '',
  });
  const [savingResult, setSavingResult] = useState(false);

  // Add team modal
  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamGroup, setNewTeamGroup] = useState('Group A');

  // Points table sort
  const [sortKey, setSortKey] = useState('points');
  const [sortDir, setSortDir] = useState('desc');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const res = await getTournamentDetail(id);
    if (res.success) {
      setTournament(res.data);
    } else {
      setError(res.error?.message || 'Unable to load tournament.');
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const groups = useMemo(() => {
    const set = new Set((tournament?.fixtures || []).map((f) => f.group));
    return ['All', ...Array.from(set)];
  }, [tournament]);

  const filteredFixtures = useMemo(() => {
    const list = tournament?.fixtures || [];
    if (groupFilter === 'All') return list;
    return list.filter((f) => f.group === groupFilter);
  }, [tournament, groupFilter]);

  const sortedPoints = useMemo(() => {
    const rows = [...(tournament?.pointsTable || [])];
    rows.sort((a, b) => {
      const av = a[sortKey] ?? 0;
      const bv = b[sortKey] ?? 0;
      return sortDir === 'asc' ? av - bv : bv - av;
    });
    return rows;
  }, [tournament, sortKey, sortDir]);

  const toggleSort = (key) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const handleGenerateSchedule = async () => {
    setGenerating(true);
    const res = await generateTournamentSchedule(id);
    setGenerating(false);
    if (!res.success) {
      addToast(res.error?.message || 'Schedule generation failed.', 'error');
      return;
    }
    setTournament(res.data);
    addToast('Schedule generated and added to fixtures.', 'success');
  };

  const fixtureConflictWarning = useMemo(() => {
    if (!editingFixture || !tournament?.fixtures) return '';
    const conflict = tournament.fixtures.find(
      (f) =>
        f.id !== editingFixture.id &&
        f.date === editingFixture.date &&
        f.time === editingFixture.time &&
        f.ground.toLowerCase() === editingFixture.ground.toLowerCase()
    );
    return conflict
      ? `Warning: ${conflict.teamA} vs ${conflict.teamB} is already scheduled on ${conflict.ground} at ${conflict.time}.`
      : '';
  }, [editingFixture, tournament]);

  const handleSaveFixture = async (e) => {
    e.preventDefault();
    if (!editingFixture) return;
    setSavingFixture(true);
    const res = await updateFixture(id, editingFixture.id, editingFixture);
    setSavingFixture(false);
    if (!res.success) {
      addToast(res.error?.message || 'Failed to update fixture.', 'error');
      return;
    }
    setTournament((prev) => ({
      ...prev,
      fixtures: prev.fixtures.map((f) => (f.id === editingFixture.id ? res.data : f)),
    }));
    addToast('Fixture updated.', 'success');
    setEditingFixture(null);
  };

  const handleEnterResult = async (e) => {
    e.preventDefault();
    if (!resultFixture) return;
    setSavingResult(true);
    const res = await enterFixtureResult(id, resultFixture.id, resultForm);
    setSavingResult(false);
    if (!res.success) {
      addToast(res.error?.message || 'Unable to record result.', 'error');
      return;
    }
    setTournament(res.data);
    setResultFixture(null);
    addToast('Match result recorded and Points Table + NRR recalculated.', 'success');
  };

  const handleTournamentStatus = async (status) => {
    const res = await updateTournament(id, { status });
    if (!res.success) {
      addToast(res.error?.message || 'Unable to update tournament status.', 'error');
      return;
    }
    setTournament(res.data);
    addToast(`Tournament marked as ${status}.`, 'success');
  };

  const handleAddTeam = async (e) => {
    e.preventDefault();
    if (!newTeamName.trim()) return;
    const res = await createTournamentTeam(id, { name: newTeamName.trim(), groupName: newTeamGroup });
    if (!res.success) {
      addToast(res.error?.message || 'Unable to add team.', 'error');
      return;
    }
    setNewTeamName('');
    setTeamModalOpen(false);
    addToast(`Team "${res.data.name}" added.`, 'success');
    load();
  };

  const badgeForFixture = (status) => {
    if (status === 'live') return 'badge-success';
    if (status === 'scheduled') return 'badge-info';
    if (status === 'cancelled') return 'badge-danger';
    if (status === 'no result') return 'badge-warning';
    return 'badge-neutral';
  };

  if (loading) {
    return (
      <div className="container" style={{ padding: '24px 20px' }}>
        <div className="card"><LoadingSkeleton rows={6} /></div>
      </div>
    );
  }

  if (error || !tournament) {
    return (
      <div className="container" style={{ padding: '24px 20px' }}>
        <ErrorState message={error || 'Tournament not found.'} onRetry={load} />
      </div>
    );
  }

  return (
    <div className="container" style={{ padding: '24px 20px' }}>
      <Link to="/tournaments" className="btn btn-ghost btn-sm" style={{ marginBottom: 14 }}>
        <ArrowLeft size={16} aria-hidden="true" />
        Back to Tournaments
      </Link>

      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16, marginBottom: 20 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <span className="badge badge-info">{tournament.sport}</span>
            <span className="badge badge-neutral" style={{ textTransform: 'capitalize' }}>{tournament.status}</span>
          </div>
          <h1 style={{ fontSize: '1.85rem', margin: 0 }}>{tournament.name}</h1>
        </div>
        {isCoordinator && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {tournament.status === 'draft' && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleTournamentStatus('upcoming')}>
                Publish
              </button>
            )}
            {tournament.status !== 'cancelled' && (
              <button type="button" className="btn btn-danger btn-sm" onClick={() => handleTournamentStatus('cancelled')}>
                Cancel Tournament
              </button>
            )}
            <button type="button" className="btn btn-primary" onClick={handleGenerateSchedule} disabled={generating}>
              {generating ? <span className="spinner" aria-hidden="true" /> : <Sparkles size={16} aria-hidden="true" />}
              {generating ? 'Generating...' : 'Generate Schedule'}
            </button>
          </div>
        )}
      </div>

      <div className="tabs" role="tablist" aria-label="Tournament sections">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={activeTab === t}
            className={`tab-btn${activeTab === t ? ' active' : ''}`}
            onClick={() => setActiveTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      {activeTab === 'Fixtures' && (
        <div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
            {groups.map((g) => (
              <button
                key={g}
                type="button"
                className={`chip${groupFilter === g ? ' active' : ''}`}
                onClick={() => setGroupFilter(g)}
              >
                {g}
              </button>
            ))}
          </div>

          {filteredFixtures.length === 0 ? (
            <div className="card">
              <EmptyState title="No fixtures scheduled" message="Fixtures will appear once the schedule is published." />
            </div>
          ) : (
            <div className="grid grid-2">
              {filteredFixtures.map((fx) => (
                <article key={fx.id} className="card card-interactive">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {fx.group} · {fx.date} at {fx.time}
                    </span>
                    <span className={`badge ${badgeForFixture(fx.status)}`} style={{ textTransform: 'capitalize' }}>
                      {fx.status}
                    </span>
                  </div>
                  <h3 style={{ fontSize: '1.15rem', marginBottom: 6 }}>
                    {fx.teamA} vs {fx.teamB}
                  </h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: 14 }}>{fx.ground}</p>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedMatch(fx)}>
                      Match Details
                    </button>
                    {isCoordinator && (
                      <>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setEditingFixture({ ...fx })}
                        >
                          <Edit3 size={15} aria-hidden="true" />
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => {
                            setResultForm({
                              status: 'completed',
                              teamARuns: 165,
                              teamAOversFaced: String(tournament.oversPerMatch || 20),
                              teamAWicketsLost: 6,
                              teamAAllOut: false,
                              teamBRuns: 148,
                              teamBOversFaced: String(tournament.oversPerMatch || 20),
                              teamBWicketsLost: 8,
                              teamBAllOut: false,
                              allottedOvers: tournament.oversPerMatch || 20,
                              summary: '',
                            });
                            setResultFixture(fx);
                          }}
                        >
                          <Award size={15} aria-hidden="true" />
                          Enter Result
                        </button>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'Points Table' && (
        <div className="card">
          {sortedPoints.length === 0 ? (
            <EmptyState title="No standings yet" message="Points will update as matches are completed." />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Team</th>
                    {['played', 'won', 'lost', 'points', 'nrr'].map((col) => (
                      <th key={col}>
                        <button type="button" onClick={() => toggleSort(col)}>
                          {col.toUpperCase()}
                          <ArrowUpDown size={14} aria-hidden="true" />
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sortedPoints.map((row) => {
                    const isMine = user?.teamId && row.teamId === user.teamId;
                    return (
                      <tr key={row.teamId} className={isMine ? 'row-highlight' : undefined}>
                        <td style={{ fontWeight: 600 }}>
                          {row.team} {isMine && <span className="badge badge-info">Your Team</span>}
                        </td>
                        <td>{row.played}</td>
                        <td>{row.won}</td>
                        <td>{row.lost}</td>
                        <td style={{ fontWeight: 700 }}>{row.points}</td>
                        <td>{formatNRR(row.nrr)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'Teams' && (
        <div>
          {isCoordinator && (
            <div style={{ marginBottom: 14 }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setTeamModalOpen(true)}>
                <Plus size={15} aria-hidden="true" /> Add Team
              </button>
            </div>
          )}
          <div className="grid grid-3">
            {(tournament.pointsTable || []).map((row) => (
              <div key={row.teamId} className="card">
                <h3 style={{ fontSize: '1.1rem', marginBottom: 6 }}>{row.team}</h3>
                <p style={{ color: 'var(--text-muted)', margin: 0 }}>
                  Played: {row.played} · Points: {row.points} · NRR: {formatNRR(row.nrr)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'Leaderboard' && (
        <div className="card">
          <p style={{ marginBottom: 14 }}>View full tournament player statistics and export CSV on the Leaderboard page.</p>
          <Link to="/leaderboard" className="btn btn-primary btn-sm">
            Open Full Leaderboard
          </Link>
        </div>
      )}

      {activeTab === 'Rules' && (
        <div className="card">
          <h2 style={{ fontSize: '1.2rem', marginBottom: 12 }}>Tournament Rules</h2>
          <ul style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8, color: 'var(--text-secondary)' }}>
            {(tournament.rules || []).map((rule, i) => (
              <li key={i}>{rule}</li>
            ))}
          </ul>
        </div>
      )}

      <Drawer
        isOpen={Boolean(selectedMatch)}
        onClose={() => setSelectedMatch(null)}
        title={selectedMatch ? `${selectedMatch.teamA} vs ${selectedMatch.teamB}` : 'Match Details'}
      >
        {selectedMatch && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              {selectedMatch.group} · {selectedMatch.date} at {selectedMatch.time} · {selectedMatch.ground}
            </div>
            {selectedMatch.scorecard ? (
              <>
                <div className="alert alert-info">
                  <strong>{selectedMatch.scorecard.summary}</strong>
                </div>
                <div>
                  <h3 style={{ fontSize: '1rem' }}>Top Batters / Scorers</h3>
                  <ul>
                    {selectedMatch.scorecard.topBatters.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 style={{ fontSize: '1rem' }}>Top Bowlers / Defense</h3>
                  <ul>
                    {selectedMatch.scorecard.topBowlers.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </div>
              </>
            ) : (
              <EmptyState title="Match not started" message="Scorecard details will appear once play begins." />
            )}
          </div>
        )}
      </Drawer>

      <Modal
        isOpen={Boolean(editingFixture)}
        onClose={() => setEditingFixture(null)}
        title="Edit Fixture"
      >
        {editingFixture && (
          <form onSubmit={handleSaveFixture}>
            {fixtureConflictWarning && (
              <div className="alert alert-warning" role="alert" style={{ marginBottom: 14 }}>
                <AlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
                <span>{fixtureConflictWarning}</span>
              </div>
            )}
            <div className="grid grid-2" style={{ gap: 12 }}>
              <div className="field">
                <label htmlFor="fx-date">Date</label>
                <input
                  id="fx-date"
                  type="date"
                  className="input"
                  value={editingFixture.date}
                  onChange={(e) => setEditingFixture({ ...editingFixture, date: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="fx-time">Time</label>
                <input
                  id="fx-time"
                  type="time"
                  className="input"
                  value={editingFixture.time}
                  onChange={(e) => setEditingFixture({ ...editingFixture, time: e.target.value })}
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="fx-ground">Ground</label>
              <input
                id="fx-ground"
                className="input"
                value={editingFixture.ground}
                onChange={(e) => setEditingFixture({ ...editingFixture, ground: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="fx-status">Status</label>
              <select
                id="fx-status"
                className="select"
                value={editingFixture.status}
                onChange={(e) => setEditingFixture({ ...editingFixture, status: e.target.value })}
              >
                <option value="scheduled">Scheduled</option>
                <option value="live">Live</option>
                <option value="completed">Completed</option>
                <option value="no result">No Result</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setEditingFixture(null)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={savingFixture}>
                {savingFixture ? <span className="spinner" aria-hidden="true" /> : null}
                Save Fixture
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(resultFixture)}
        onClose={() => setResultFixture(null)}
        title={resultFixture ? `Match Result: ${resultFixture.teamA} vs ${resultFixture.teamB}` : 'Enter Result'}
      >
        {resultFixture && (
          <form onSubmit={handleEnterResult}>
            <div className="field">
              <label htmlFor="res-status">Match Outcome Status</label>
              <select
                id="res-status"
                className="select"
                value={resultForm.status}
                onChange={(e) => setResultForm({ ...resultForm, status: e.target.value })}
              >
                <option value="completed">Completed</option>
                <option value="rain-affected">Rain-Affected</option>
                <option value="no result">No Result (1 pt each)</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            {resultForm.status !== 'no result' && resultForm.status !== 'cancelled' && (
              <>
                <div className="grid grid-3" style={{ gap: 10 }}>
                  <div className="field">
                    <label htmlFor="res-a-runs">{resultFixture.teamA} Runs</label>
                    <input
                      id="res-a-runs"
                      type="number"
                      min={0}
                      className="input"
                      value={resultForm.teamARuns}
                      onChange={(e) => setResultForm({ ...resultForm, teamARuns: Number(e.target.value) })}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="res-a-overs">Overs</label>
                    <input
                      id="res-a-overs"
                      className="input"
                      value={resultForm.teamAOversFaced}
                      onChange={(e) => setResultForm({ ...resultForm, teamAOversFaced: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="res-a-wkts">Wickets</label>
                    <input
                      id="res-a-wkts"
                      type="number"
                      min={0}
                      max={10}
                      className="input"
                      value={resultForm.teamAWicketsLost}
                      onChange={(e) => setResultForm({ ...resultForm, teamAWicketsLost: Number(e.target.value) })}
                    />
                  </div>
                </div>
                <div className="grid grid-3" style={{ gap: 10 }}>
                  <div className="field">
                    <label htmlFor="res-b-runs">{resultFixture.teamB} Runs</label>
                    <input
                      id="res-b-runs"
                      type="number"
                      min={0}
                      className="input"
                      value={resultForm.teamBRuns}
                      onChange={(e) => setResultForm({ ...resultForm, teamBRuns: Number(e.target.value) })}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="res-b-overs">Overs</label>
                    <input
                      id="res-b-overs"
                      className="input"
                      value={resultForm.teamBOversFaced}
                      onChange={(e) => setResultForm({ ...resultForm, teamBOversFaced: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="res-b-wkts">Wickets</label>
                    <input
                      id="res-b-wkts"
                      type="number"
                      min={0}
                      max={10}
                      className="input"
                      value={resultForm.teamBWicketsLost}
                      onChange={(e) => setResultForm({ ...resultForm, teamBWicketsLost: Number(e.target.value) })}
                    />
                  </div>
                </div>
              </>
            )}
            <div className="field">
              <label htmlFor="res-summary">Summary (optional)</label>
              <input
                id="res-summary"
                className="input"
                value={resultForm.summary}
                onChange={(e) => setResultForm({ ...resultForm, summary: e.target.value })}
                placeholder="Auto-generated if left blank"
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setResultFixture(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={savingResult}>
                {savingResult ? 'Saving...' : 'Save Result & Update Table'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal isOpen={teamModalOpen} onClose={() => setTeamModalOpen(false)} title="Add Tournament Team">
        <form onSubmit={handleAddTeam}>
          <div className="field">
            <label htmlFor="new-tm-name">Team Name</label>
            <input
              id="new-tm-name"
              className="input"
              value={newTeamName}
              onChange={(e) => setNewTeamName(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="new-tm-grp">Group</label>
            <input
              id="new-tm-grp"
              className="input"
              value={newTeamGroup}
              onChange={(e) => setNewTeamGroup(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setTeamModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Add Team</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
