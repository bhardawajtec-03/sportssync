import React, { useEffect, useState } from 'react';
import {
  CategoryScale,
  Chart as ChartJS,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { getProfile, updateProfile } from '../api/client';
import { ErrorState, LoadingSkeleton } from '../components/StateViews';
import { useAuth } from '../store/auth';
import { useToast } from '../store/toast';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip);

export function ProfilePage() {
  const { user, updateUserLocal } = useAuth();
  const { addToast } = useToast();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    const res = await getProfile();
    if (res.success) {
      setProfile(res.data);
    } else {
      setError(res.error?.message || 'Unable to load profile.');
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    const res = await updateProfile({
      name: profile.name,
      department: profile.department,
      year: profile.year,
    });
    setSaving(false);
    if (!res.success) {
      addToast(res.error?.message || 'Failed to update profile.', 'error');
      return;
    }
    updateUserLocal(res.data);
    addToast('Profile updated.', 'success');
  };

  if (loading) return <div className="card"><LoadingSkeleton rows={5} /></div>;
  if (error || !profile) return <ErrorState message={error || 'Profile unavailable.'} onRetry={load} />;

  const isStudent = user?.role === 'student';

  return (
    <div>
      <h1 style={{ fontSize: '1.75rem', marginBottom: 20 }}>Profile</h1>

      <div className="grid grid-2">
        <section className="card">
          <h2 style={{ fontSize: '1.15rem', marginBottom: 14 }}>Personal Information</h2>
          <form onSubmit={handleSave}>
            <div className="field">
              <label htmlFor="prof-name">Full Name</label>
              <input
                id="prof-name"
                className="input"
                value={profile.name || ''}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="prof-email">Email</label>
              <input id="prof-email" className="input" value={profile.email || ''} disabled />
            </div>
            <div className="grid grid-2" style={{ gap: 12 }}>
              <div className="field">
                <label htmlFor="prof-dept">Department</label>
                <input
                  id="prof-dept"
                  className="input"
                  value={profile.department || ''}
                  onChange={(e) => setProfile({ ...profile, department: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="prof-year">Year / Designation</label>
                <input
                  id="prof-year"
                  className="input"
                  value={profile.year || ''}
                  onChange={(e) => setProfile({ ...profile, year: e.target.value })}
                />
              </div>
            </div>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? <span className="spinner" aria-hidden="true" /> : null}
              Save Changes
            </button>
          </form>
        </section>

        {isStudent && profile.stats && (
          <section className="card">
            <h2 style={{ fontSize: '1.15rem', marginBottom: 14 }}>Athlete Statistics</h2>
            <div className="grid grid-3" style={{ gap: 10, marginBottom: 16 }}>
              <div style={{ padding: 12, borderRadius: 10, background: 'rgba(5,7,13,0.45)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Matches</div>
                <div style={{ fontSize: '1.4rem', fontWeight: 700 }}>{profile.stats.matches}</div>
              </div>
              <div style={{ padding: 12, borderRadius: 10, background: 'rgba(5,7,13,0.45)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Runs</div>
                <div style={{ fontSize: '1.4rem', fontWeight: 700 }}>{profile.stats.runs}</div>
              </div>
              <div style={{ padding: 12, borderRadius: 10, background: 'rgba(5,7,13,0.45)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Wickets</div>
                <div style={{ fontSize: '1.4rem', fontWeight: 700 }}>{profile.stats.wickets}</div>
              </div>
            </div>

            <div style={{ marginBottom: 16 }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Discipline Record: </span>
              <span className="badge badge-success">{profile.stats.discipline || 'Clear'}</span>
            </div>

            {profile.stats.fitnessHistory?.length > 0 && (
              <div>
                <h3 style={{ fontSize: '0.95rem', marginBottom: 8 }}>Fitness History</h3>
                <div style={{ height: 180 }}>
                  <Line
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: { legend: { display: false } },
                      scales: {
                        x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(148,163,184,0.1)' } },
                        y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(148,163,184,0.1)' } },
                      },
                    }}
                    data={{
                      labels: profile.stats.fitnessHistory.map((h) => h.month),
                      datasets: [
                        {
                          label: 'Fitness Score',
                          data: profile.stats.fitnessHistory.map((h) => h.score),
                          borderColor: '#2f7bff',
                          backgroundColor: 'rgba(47,123,255,0.2)',
                          tension: 0.3,
                        },
                      ],
                    }}
                  />
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
