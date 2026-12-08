import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Crown, Minus, Plus, Shield, Sparkles } from 'lucide-react';
import { autoSelectTeamXI, getAvailablePlayers, getTeams, saveTeamSquad } from '../api/client';
import { ErrorState, LoadingSkeleton } from '../components/StateViews';
import { useToast } from '../store/toast';

export function TeamsPage() {
  const { addToast } = useToast();
  const [teams, setTeams] = useState([]);
  const [players, setPlayers] = useState([]);
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [autoSelecting, setAutoSelecting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const [tRes, pRes] = await Promise.all([getTeams(), getAvailablePlayers('Cricket')]);
    if (!tRes.success) {
      setError(tRes.error?.message || 'Unable to load teams.');
      setLoading(false);
      return;
    }
    const list = tRes.data || [];
    setTeams(list);
    setSelectedTeamId((prev) => prev || list[0]?.id || '');
    if (pRes.success) setPlayers(pRes.data || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const activeTeam = teams.find((t) => t.id === selectedTeamId);
  const playerMap = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);

  const updateActiveTeam = (updater) => {
    setTeams((prev) => prev.map((t) => (t.id === selectedTeamId ? updater(t) : t)));
  };

  const addToXI = (playerId) => {
    if (!activeTeam || activeTeam.xiIds.length >= 11) return;
    updateActiveTeam((t) => ({
      ...t,
      xiIds: [...t.xiIds, playerId],
      subIds: t.subIds.filter((id) => id !== playerId),
    }));
  };

  const addToSubs = (playerId) => {
    if (!activeTeam || activeTeam.subIds.length >= 4) return;
    updateActiveTeam((t) => ({
      ...t,
      subIds: [...t.subIds, playerId],
      xiIds: t.xiIds.filter((id) => id !== playerId),
    }));
  };

  const removePlayer = (playerId) => {
    if (!activeTeam) return;
    updateActiveTeam((t) => ({
      ...t,
      xiIds: t.xiIds.filter((id) => id !== playerId),
      subIds: t.subIds.filter((id) => id !== playerId),
      captainId: t.captainId === playerId ? '' : t.captainId,
      viceCaptainId: t.viceCaptainId === playerId ? '' : t.viceCaptainId,
    }));
  };

  const validationErrors = useMemo(() => {
    if (!activeTeam) return [];
    const errs = [];
    if (activeTeam.xiIds.length !== 11) {
      errs.push(`Playing XI must have exactly 11 players (currently ${activeTeam.xiIds.length}/11).`);
    }
    if (activeTeam.subIds.length > 4) {
      errs.push(`Maximum 4 substitutes allowed (currently ${activeTeam.subIds.length}/4).`);
    }
    const xiPlayers = activeTeam.xiIds.map((id) => playerMap.get(id)).filter(Boolean);
    const batsmenCount = xiPlayers.filter((p) => p.role === 'Batsman').length;
    const bowlingOptsCount = xiPlayers.filter((p) => p.role === 'Bowler' || p.role === 'All-Rounder').length;
    const keepersCount = xiPlayers.filter((p) => p.role === 'Wicketkeeper').length;
    if (batsmenCount < 5) {
      errs.push(`At least 5 specialist Batsmen required (currently ${batsmenCount}/5).`);
    }
    if (bowlingOptsCount < 4) {
      errs.push(`At least 4 bowling options (Bowler/All-Rounder) required (currently ${bowlingOptsCount}/4).`);
    }
    if (keepersCount !== 1) {
      errs.push(`Exactly 1 Wicketkeeper required in Playing XI (currently ${keepersCount}).`);
    }
    if (!activeTeam.captainId || !activeTeam.xiIds.includes(activeTeam.captainId)) {
      errs.push('Assign a Captain from the Playing XI.');
    }
    if (!activeTeam.viceCaptainId || !activeTeam.xiIds.includes(activeTeam.viceCaptainId)) {
      errs.push('Assign a Vice-Captain from the Playing XI.');
    }
    if (activeTeam.captainId && activeTeam.viceCaptainId && activeTeam.captainId === activeTeam.viceCaptainId) {
      errs.push('Captain and Vice-Captain must be different players.');
    }
    return errs;
  }, [activeTeam, playerMap]);

  const handleSave = async () => {
    if (!activeTeam || validationErrors.length > 0) return;
    setSaving(true);
    const res = await saveTeamSquad(activeTeam.id, {
      xiIds: activeTeam.xiIds,
      subIds: activeTeam.subIds,
      captainId: activeTeam.captainId,
      viceCaptainId: activeTeam.viceCaptainId,
    });
    setSaving(false);
    if (!res.success) {
      addToast(res.error?.message || 'Failed to save squad.', 'error');
      return;
    }
    addToast(`${activeTeam.name} squad saved (v${res.data?.selectionVersion || activeTeam.selectionVersion + 1})!`, 'success');
    load();
  };

  const handleAutoSelect = async (confirmKeeperFallback = false) => {
    if (!activeTeam) return;
    setAutoSelecting(true);
    const res = await autoSelectTeamXI(activeTeam.id, confirmKeeperFallback);
    setAutoSelecting(false);
    if (!res.success) {
      addToast(res.error?.message || 'Auto-selection failed.', 'error');
      return;
    }
    if (res.data?.requiresConfirmation) {
      const okConfirm = window.confirm(
        `${res.data.message}\nSuggested emergency keeper: ${res.data.suggestion?.name || 'Best fielder'}. Proceed?`
      );
      if (okConfirm) handleAutoSelect(true);
      return;
    }
    if (!res.data?.success) {
      addToast(res.data?.message || 'Constraints cannot be met with current pool.', 'error');
      return;
    }
    updateActiveTeam((t) => ({
      ...t,
      xiIds: res.data.xiIds,
      subIds: res.data.subIds,
      captainId: res.data.captainId,
      viceCaptainId: res.data.viceCaptainId,
    }));
    addToast(`Optimal XI selected (Score ${res.data.totalScore}). Review and click Save Squad.`, 'success');
  };

  const assignedSet = new Set([...(activeTeam?.xiIds || []), ...(activeTeam?.subIds || [])]);
  const poolPlayers = players.filter((p) => !assignedSet.has(p.id));

  if (loading) return <div className="card"><LoadingSkeleton rows={6} /></div>;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: '1.75rem', marginBottom: 4 }}>Teams &amp; Squad Builder</h1>
        <p style={{ color: 'var(--text-muted)', margin: 0 }}>
          Assemble your Playing XI, substitutes, and team leadership.
        </p>
      </div>

      {/* Team Cards */}
      <div className="grid grid-2" style={{ marginBottom: 24 }}>
        {teams.map((team) => {
          const isSelected = team.id === selectedTeamId;
          const cap = playerMap.get(team.captainId);
          const vc = playerMap.get(team.viceCaptainId);
          return (
            <button
              key={team.id}
              type="button"
              onClick={() => setSelectedTeamId(team.id)}
              className="card card-interactive"
              style={{
                textAlign: 'left',
                cursor: 'pointer',
                borderColor: isSelected ? 'var(--accent-primary)' : undefined,
                boxShadow: isSelected ? 'var(--accent-glow)' : undefined,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <h2 style={{ fontSize: '1.2rem', margin: 0 }}>{team.name}</h2>
                <span className="badge badge-info">
                  XI: {team.xiIds.length}/11 · Subs: {team.subIds.length}/4
                </span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <span className="badge badge-neutral">
                  <Crown size={13} aria-hidden="true" /> C: {cap?.name || 'Unassigned'}
                </span>
                <span className="badge badge-neutral">
                  <Shield size={13} aria-hidden="true" /> VC: {vc?.name || 'Unassigned'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {activeTeam && (
        <>
          {/* Validation Panel */}
          <section className="card" style={{ marginBottom: 24 }} aria-label="Squad validation">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <div>
                <h3 style={{ fontSize: '1.05rem', marginBottom: 4 }}>
                  Squad Rules ({activeTeam.xiIds.length}/11 XI · {activeTeam.subIds.length}/4 Subs)
                </h3>
                {validationErrors.length === 0 ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#86efac', fontSize: '0.9rem' }}>
                    <CheckCircle2 size={16} aria-hidden="true" />
                    All squad rules satisfied. Ready to save.
                  </div>
                ) : (
                  <ul style={{ margin: '6px 0 0', paddingLeft: 18, color: '#fca5a5', fontSize: '0.9rem' }}>
                    {validationErrors.map((err, idx) => (
                      <li key={idx}>
                        <AlertCircle size={14} aria-hidden="true" style={{ verticalAlign: 'middle', marginRight: 6 }} />
                        {err}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={autoSelecting}
                  onClick={() => handleAutoSelect(false)}
                >
                  <Sparkles size={16} aria-hidden="true" />
                  {autoSelecting ? 'Optimizing...' : 'Auto-Pick Optimal XI'}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={validationErrors.length > 0 || saving}
                  onClick={handleSave}
                >
                  {saving ? <span className="spinner" aria-hidden="true" /> : null}
                  Save Squad
                </button>
              </div>
            </div>
          </section>

          <div className="grid grid-2">
            {/* Playing XI & Subs */}
            <section className="card">
              <h3 style={{ fontSize: '1.1rem', marginBottom: 12 }}>Playing XI ({activeTeam.xiIds.length}/11)</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 20 }}>
                {activeTeam.xiIds.map((pid) => {
                  const p = playerMap.get(pid);
                  if (!p) return null;
                  return (
                    <div
                      key={pid}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        padding: '8px 12px',
                        borderRadius: 10,
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600 }}>{p.name}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{p.role}</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <button
                          type="button"
                          className={`btn btn-sm ${activeTeam.captainId === pid ? 'btn-primary' : 'btn-ghost'}`}
                          onClick={() => updateActiveTeam((t) => ({ ...t, captainId: pid }))}
                          title="Set Captain"
                        >
                          C
                        </button>
                        <button
                          type="button"
                          className={`btn btn-sm ${activeTeam.viceCaptainId === pid ? 'btn-primary' : 'btn-ghost'}`}
                          onClick={() => updateActiveTeam((t) => ({ ...t, viceCaptainId: pid }))}
                          title="Set Vice-Captain"
                        >
                          VC
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          aria-label={`Remove ${p.name} from Playing XI`}
                          onClick={() => removePlayer(pid)}
                        >
                          <Minus size={16} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <h3 style={{ fontSize: '1.1rem', marginBottom: 12 }}>Substitutes ({activeTeam.subIds.length}/4)</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {activeTeam.subIds.map((pid) => {
                  const p = playerMap.get(pid);
                  if (!p) return null;
                  return (
                    <div
                      key={pid}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '8px 12px',
                        borderRadius: 10,
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600 }}>{p.name}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{p.role}</div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        aria-label={`Remove ${p.name} from Substitutes`}
                        onClick={() => removePlayer(pid)}
                      >
                        <Minus size={16} aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Available Pool */}
            <section className="card">
              <h3 style={{ fontSize: '1.1rem', marginBottom: 12 }}>Available Player Pool ({poolPlayers.length})</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {poolPlayers.map((p) => (
                  <div
                    key={p.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      padding: '8px 12px',
                      borderRadius: 10,
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600 }}>{p.name}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {p.role} · {p.department}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={activeTeam.xiIds.length >= 11}
                        onClick={() => addToXI(p.id)}
                      >
                        <Plus size={14} aria-hidden="true" /> XI
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={activeTeam.subIds.length >= 4}
                        onClick={() => addToSubs(p.id)}
                      >
                        <Plus size={14} aria-hidden="true" /> Sub
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {activeTeam.selectionHistory?.length > 0 && (
            <section className="card" style={{ marginTop: 24 }}>
              <h3 style={{ fontSize: '1.1rem', marginBottom: 12 }}>
                Versioned Selection History (Current: v{activeTeam.selectionVersion})
              </h3>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Version</th>
                      <th>Player</th>
                      <th>Role</th>
                      <th>Status</th>
                      <th>Decided By</th>
                      <th>Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeTeam.selectionHistory.map((h) => (
                      <tr key={h.id}>
                        <td>v{h.version}</td>
                        <td style={{ fontWeight: 600 }}>{h.playerName}</td>
                        <td>{h.role}</td>
                        <td style={{ textTransform: 'capitalize' }}>{h.status}</td>
                        <td>{h.decidedBy}</td>
                        <td style={{ color: 'var(--text-muted)' }}>{h.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
