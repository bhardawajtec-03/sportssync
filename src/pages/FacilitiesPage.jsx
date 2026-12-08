import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Check, X } from 'lucide-react';
import {
  cancelFacilityBooking,
  createFacilityBooking,
  getFacilities,
  getFacilityBookings,
  reviewFacilityBooking,
} from '../api/client';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Modal } from '../components/Modal';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/StateViews';
import { useAuth } from '../store/auth';
import { useToast } from '../store/toast';

const SLOTS = ['08:00 - 10:00', '10:00 - 12:00', '14:00 - 16:00', '16:00 - 18:00'];

export function FacilitiesPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const isAdmin = user?.role === 'admin' || user?.role === 'coordinator';

  const [date, setDate] = useState('2026-12-07');
  const [facilities, setFacilities] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [bookingModal, setBookingModal] = useState(null); // { facility, slot }
  const [purpose, setPurpose] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [conflictInfo, setConflictInfo] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const [fRes, bRes] = await Promise.all([getFacilities(), getFacilityBookings(date)]);
    if (!fRes.success) {
      setError(fRes.error?.message || 'Unable to load facilities.');
      setLoading(false);
      return;
    }
    setFacilities(fRes.data || []);
    if (bRes.success) setBookings(bRes.data || []);
    setLoading(false);
  }, [date]);

  useEffect(() => {
    load();
  }, [load]);

  const findBooking = (facilityId, slot) =>
    bookings.find((b) => b.facilityId === facilityId && b.slot === slot && b.status !== 'rejected');

  const handleSlotClick = (facility, slot) => {
    const existing = findBooking(facility.id, slot);
    if (existing) {
      setConflictInfo(existing);
    } else {
      setPurpose('');
      setBookingModal({ facility, slot });
    }
  };

  const handleCreateBooking = async (e) => {
    e.preventDefault();
    if (!bookingModal) return;
    setSubmitting(true);
    const res = await createFacilityBooking({
      facilityId: bookingModal.facility.id,
      date,
      slot: bookingModal.slot,
      purpose: purpose.trim(),
    });
    setSubmitting(false);
    if (!res.success) {
      addToast(res.error?.message || 'Booking failed.', 'error');
      return;
    }
    setBookings((prev) => [res.data, ...prev]);
    addToast('Booking submitted for approval.', 'success');
    setBookingModal(null);
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    const res = await cancelFacilityBooking(cancelTarget.id);
    setCancelling(false);
    if (!res.success) {
      addToast(res.error?.message || 'Unable to cancel booking.', 'error');
      return;
    }
    setBookings((prev) => prev.filter((b) => b.id !== cancelTarget.id));
    addToast('Booking cancelled.', 'success');
    setCancelTarget(null);
  };

  const handleReview = async (bookingId, decision) => {
    const res = await reviewFacilityBooking(bookingId, decision);
    if (!res.success) {
      addToast(res.error?.message || 'Failed to update booking.', 'error');
      return;
    }
    setBookings((prev) => prev.map((b) => (b.id === bookingId ? res.data : b)));
    addToast(`Booking ${decision}.`, 'success');
  };

  const myBookings = bookings.filter((b) => b.userId === user?.id);
  const pendingBookings = bookings.filter((b) => b.status === 'pending');

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16, marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', marginBottom: 4 }}>Facility Booking</h1>
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>
            Click an available slot to book a ground or equipment, or inspect occupied slots.
          </p>
        </div>
        <div>
          <label htmlFor="fac-date" className="sr-only">Booking Date</label>
          <input
            id="fac-date"
            type="date"
            className="input"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <div className="card"><LoadingSkeleton rows={5} /></div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
          <section className="card" style={{ marginBottom: 24 }}>
            <h2 style={{ fontSize: '1.15rem', marginBottom: 14 }}>Availability Grid ({date})</h2>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Facility</th>
                    {SLOTS.map((slot) => (
                      <th key={slot}>{slot}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {facilities.map((fac) => (
                    <tr key={fac.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{fac.name}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{fac.type}</div>
                      </td>
                      {SLOTS.map((slot) => {
                        const existing = findBooking(fac.id, slot);
                        return (
                          <td key={slot}>
                            <button
                              type="button"
                              className={`btn btn-sm ${
                                existing
                                  ? existing.status === 'approved'
                                    ? 'btn-danger'
                                    : 'btn-secondary'
                                  : 'btn-primary'
                              }`}
                              onClick={() => handleSlotClick(fac, slot)}
                              style={{ width: '100%' }}
                            >
                              {existing ? `${existing.status === 'approved' ? 'Booked' : 'Pending'}` : 'Available'}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid grid-2">
            <section className="card">
              <h2 style={{ fontSize: '1.15rem', marginBottom: 14 }}>My Bookings</h2>
              {myBookings.length === 0 ? (
                <EmptyState title="No bookings for this date" message="Select any available slot above to request a booking." />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {myBookings.map((b) => (
                    <div
                      key={b.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 10,
                        padding: 12,
                        borderRadius: 10,
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600 }}>{b.facilityName}</div>
                        <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                          {b.slot} · {b.purpose}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span className={`badge ${b.status === 'approved' ? 'badge-success' : 'badge-warning'}`}>
                          {b.status}
                        </span>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => setCancelTarget(b)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {isAdmin && (
              <section className="card">
                <h2 style={{ fontSize: '1.15rem', marginBottom: 14 }}>Pending Approvals</h2>
                {pendingBookings.length === 0 ? (
                  <EmptyState title="No pending requests" message="All facility booking requests have been reviewed." />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {pendingBookings.map((b) => (
                      <div
                        key={b.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 10,
                          padding: 12,
                          borderRadius: 10,
                          border: '1px solid var(--border-subtle)',
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600 }}>{b.facilityName} ({b.slot})</div>
                          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                            {b.userName} · {b.purpose}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            aria-label={`Approve ${b.facilityName}`}
                            onClick={() => handleReview(b.id, 'approved')}
                          >
                            <Check size={15} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            aria-label={`Reject ${b.facilityName}`}
                            onClick={() => handleReview(b.id, 'rejected')}
                          >
                            <X size={15} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        </>
      )}

      <Modal
        isOpen={Boolean(bookingModal)}
        onClose={() => setBookingModal(null)}
        title={`Book ${bookingModal?.facility?.name || ''}`}
      >
        <form onSubmit={handleCreateBooking}>
          <p style={{ color: 'var(--text-muted)' }}>
            Date: <strong>{date}</strong> · Slot: <strong>{bookingModal?.slot}</strong>
          </p>
          <div className="field">
            <label htmlFor="bk-purpose">Purpose</label>
            <input
              id="bk-purpose"
              className="input"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="e.g. Varsity Net Practice"
              required
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setBookingModal(null)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? <span className="spinner" aria-hidden="true" /> : null}
              Submit Request
            </button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={Boolean(conflictInfo)} onClose={() => setConflictInfo(null)} title="Slot Conflict">
        {conflictInfo && (
          <div>
            <div className="alert alert-warning" style={{ marginBottom: 16 }}>
              <AlertTriangle size={18} aria-hidden="true" />
              <span>
                This slot is already reserved ({conflictInfo.status}) by <strong>{conflictInfo.userName}</strong> for{' '}
                <strong>{conflictInfo.purpose}</strong>.
              </span>
            </div>
            <button type="button" className="btn btn-secondary" onClick={() => setConflictInfo(null)}>
              Close
            </button>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
        title="Cancel Booking"
        message={`Are you sure you want to cancel your booking for ${cancelTarget?.facilityName} (${cancelTarget?.slot})?`}
        confirmLabel="Yes, Cancel Booking"
        loading={cancelling}
      />
    </div>
  );
}
