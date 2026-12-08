import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, Check, CheckCircle2, Lock, X } from 'lucide-react';
import {
  getAllRegistrations,
  getMyRegistrations,
  getSports,
  registerForSport,
  reviewRegistration,
} from '../api/client';
import { Modal } from '../components/Modal';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/StateViews';
import { useAuth } from '../store/auth';
import { useToast } from '../store/toast';
import { formatDate } from '../utils/formatters';

export function SportsPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const isStaff = user?.role === 'coordinator' || user?.role === 'admin';

  const [sports, setSports] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [allRegistrations, setAllRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedSport, setSelectedSport] = useState(null);
  const [position, setPosition] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    const [spRes, regRes, allRes] = await Promise.all([
      getSports(),
      getMyRegistrations(),
      isStaff ? getAllRegistrations() : Promise.resolve({ success: true, data: [] }),
    ]);
    if (!spRes.success) {
      setError(spRes.error?.message || 'Unable to load sports.');
      setLoading(false);
      return;
    }
    setSports(spRes.data || []);
    if (regRes.success) setRegistrations(regRes.data || []);
    if (allRes.success) setAllRegistrations(allRes.data || []);
    setLoading(false);
  }, [isStaff]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openModal = (sport) => {
    setSelectedSport(sport);
    setPosition(sport.positions?.[0] || '');
  };

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (!selectedSport) return;
    setSubmitting(true);
    const res = await registerForSport({ sportId: selectedSport.id, position });
    setSubmitting(false);

    if (!res.success) {
      addToast(res.error?.message || 'Registration failed.', 'error');
      return;
    }

    setRegistrations((prev) => [res.data, ...prev]);
    addToast(`Registered for ${selectedSport.name} (${position})`, 'success');
    setSelectedSport(null);
    loadData();
  };

  const handleReview = async (id, status) => {
    const res = await reviewRegistration(id, status);
    if (!res.success) {
      addToast(res.error?.message || 'Unable to update registration.', 'error');
      return;
    }
    setAllRegistrations((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    addToast(`Registration ${status}.`, 'success');
  };

  const registeredIds = new Set(registrations.map((r) => r.sportId));

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: '1.75rem', marginBottom: 4 }}>
          {isStaff ? 'Sport Windows & Registration Approvals' : 'Sport Registration'}
        </h1>
        <p style={{ color: 'var(--text-muted)', margin: 0 }}>
          {isStaff
            ? 'Review student sport applications and monitor active registration deadlines.'
            : 'Choose your sport and preferred playing position for the upcoming season.'}
        </p>
      </div>

      {loading ? (
        <div className="grid grid-2">
          <div className="card"><LoadingSkeleton rows={4} /></div>
          <div className="card"><LoadingSkeleton rows={4} /></div>
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : (
        <>
          <div className="grid grid-2" style={{ marginBottom: 32 }}>
            {sports.map((sport) => {
              const isRegistered = registeredIds.has(sport.id);
              const isClosed = sport.status !== 'open' || new Date() > new Date(sport.deadline);
              return (
                <article key={sport.id} className="card card-interactive">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                    <div>
                      <span className="badge badge-neutral" style={{ marginBottom: 8 }}>{sport.category}</span>
                      <h2 style={{ fontSize: '1.25rem', margin: 0 }}>{sport.name}</h2>
                    </div>
                    <span className={`badge ${isClosed ? 'badge-danger' : 'badge-success'}`}>
                      {isClosed ? 'Closed' : 'Open'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: '0.875rem', margin: '12px 0 18px' }}>
                    <Calendar size={16} aria-hidden="true" />
                    <span>Deadline: {formatDate(sport.deadline)}</span>
                    <span>·</span>
                    <span>{sport.registeredCount} registered</span>
                  </div>

                  {!isStaff && (
                    isRegistered ? (
                      <button type="button" className="btn btn-secondary" disabled>
                        <CheckCircle2 size={16} color="#22c55e" aria-hidden="true" />
                        Registered
                      </button>
                    ) : isClosed ? (
                      <button type="button" className="btn btn-secondary" disabled>
                        <Lock size={16} aria-hidden="true" />
                        Registration Closed
                      </button>
                    ) : (
                      <button type="button" className="btn btn-primary" onClick={() => openModal(sport)}>
                        Register for {sport.name}
                      </button>
                    )
                  )}
                </article>
              );
            })}
          </div>

          {isStaff ? (
            <section className="card">
              <h2 style={{ fontSize: '1.2rem', marginBottom: 14 }}>Student Registrations</h2>
              {allRegistrations.length === 0 ? (
                <EmptyState title="No registrations found" message="Student submissions will appear here." />
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Department</th>
                        <th>Sport</th>
                        <th>Position</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allRegistrations.map((reg) => (
                        <tr key={reg.id}>
                          <td style={{ fontWeight: 600 }}>{reg.playerName}</td>
                          <td>{reg.department}</td>
                          <td>{reg.sportName}</td>
                          <td>{reg.position}</td>
                          <td>
                            <span
                              className={`badge ${
                                reg.status === 'approved'
                                  ? 'badge-success'
                                  : reg.status === 'rejected'
                                    ? 'badge-danger'
                                    : 'badge-warning'
                              }`}
                              style={{ textTransform: 'capitalize' }}
                            >
                              {reg.status}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 8 }}>
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                disabled={reg.status === 'approved'}
                                onClick={() => handleReview(reg.id, 'approved')}
                              >
                                <Check size={14} aria-hidden="true" /> Approve
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                disabled={reg.status === 'rejected'}
                                onClick={() => handleReview(reg.id, 'rejected')}
                              >
                                <X size={14} aria-hidden="true" /> Reject
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ) : (
            <section className="card">
              <h2 style={{ fontSize: '1.2rem', marginBottom: 14 }}>My Registrations</h2>
              {registrations.length === 0 ? (
                <EmptyState
                  title="No registrations yet"
                  message="Select an open sport above to submit your registration."
                />
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Sport</th>
                        <th>Position / Role</th>
                        <th>Submitted</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {registrations.map((reg) => (
                        <tr key={reg.id}>
                          <td style={{ fontWeight: 600 }}>{reg.sportName}</td>
                          <td>{reg.position}</td>
                          <td>{formatDate(reg.createdAt)}</td>
                          <td>
                            <span
                              className={`badge ${
                                reg.status === 'approved'
                                  ? 'badge-success'
                                  : reg.status === 'rejected'
                                    ? 'badge-danger'
                                    : 'badge-warning'
                              }`}
                              style={{ textTransform: 'capitalize' }}
                            >
                              {reg.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </>
      )}

      <Modal
        isOpen={Boolean(selectedSport)}
        onClose={() => setSelectedSport(null)}
        title={selectedSport ? `Register for ${selectedSport.name}` : 'Register'}
      >
        <form onSubmit={handleConfirm}>
          <div className="field">
            <label htmlFor="pos-select">Preferred Position / Role</label>
            <select
              id="pos-select"
              className="select"
              value={position}
              onChange={(e) => setPosition(e.target.value)}
            >
              {(selectedSport?.positions || []).map((pos) => (
                <option key={pos} value={pos}>
                  {pos}
                </option>
              ))}
            </select>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setSelectedSport(null)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? <span className="spinner" aria-hidden="true" /> : null}
              {submitting ? 'Submitting...' : 'Confirm Registration'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
