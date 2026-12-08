import React, { useState } from 'react';
import { changePassword, updatePreferences } from '../api/client';
import { useAuth } from '../store/auth';
import { useToast } from '../store/toast';

export function SettingsPage() {
  const { user, updateUserLocal } = useAuth();
  const { addToast } = useToast();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  const [emailNotifs, setEmailNotifs] = useState(user?.emailNotifications ?? true);
  const [savingPref, setSavingPref] = useState(false);

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      addToast('New password must be at least 8 characters.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      addToast('New passwords do not match.', 'error');
      return;
    }
    setSavingPw(true);
    const res = await changePassword({ currentPassword, newPassword });
    setSavingPw(false);
    if (!res.success) {
      addToast(res.error?.message || 'Unable to change password.', 'error');
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    addToast('Password changed successfully.', 'success');
  };

  const handleToggleEmail = async () => {
    const next = !emailNotifs;
    setEmailNotifs(next);
    setSavingPref(true);
    const res = await updatePreferences({ emailNotifications: next });
    setSavingPref(false);
    if (!res.success) {
      setEmailNotifs(!next);
      addToast(res.error?.message || 'Failed to update preference.', 'error');
      return;
    }
    if (user) updateUserLocal({ ...user, emailNotifications: next });
    addToast('Notification preferences updated.', 'success');
  };

  return (
    <div>
      <h1 style={{ fontSize: '1.75rem', marginBottom: 20 }}>Settings</h1>

      <div className="grid grid-2">
        <section className="card">
          <h2 style={{ fontSize: '1.15rem', marginBottom: 14 }}>Change Password</h2>
          <form onSubmit={handlePasswordSubmit}>
            <div className="field">
              <label htmlFor="set-cur-pw">Current Password</label>
              <input
                id="set-cur-pw"
                type="password"
                className="input"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="set-new-pw">New Password</label>
              <input
                id="set-new-pw"
                type="password"
                className="input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="set-conf-pw">Confirm New Password</label>
              <input
                id="set-conf-pw"
                type="password"
                className="input"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={savingPw}>
              {savingPw ? <span className="spinner" aria-hidden="true" /> : null}
              Update Password
            </button>
          </form>
        </section>

        <section className="card">
          <h2 style={{ fontSize: '1.15rem', marginBottom: 14 }}>Notification Preferences</h2>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
              padding: 14,
              borderRadius: 12,
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div>
              <div style={{ fontWeight: 600 }}>Email Notifications</div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Receive trial schedules, match reminders, and booking updates via email.
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={emailNotifs}
              className={`btn btn-sm ${emailNotifs ? 'btn-primary' : 'btn-secondary'}`}
              onClick={handleToggleEmail}
              disabled={savingPref}
            >
              {emailNotifs ? 'On' : 'Off'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
