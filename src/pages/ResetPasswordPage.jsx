import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { resetPassword } from '../api/client';
import { useToast } from '../store/toast';

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [token, setToken] = useState(params.get('token') || '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    const res = await resetPassword({ token, password });
    setSubmitting(false);
    if (!res.success) {
      setError(res.error?.message || 'Unable to reset password.');
      return;
    }
    addToast('Password updated. Please sign in.', 'success');
    navigate('/login');
  };

  return (
    <div className="container" style={{ padding: '48px 20px', maxWidth: 460 }}>
      <div className="card">
        <h1 style={{ fontSize: '1.6rem', marginBottom: 6 }}>Choose a new password</h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>
          Enter your reset token and a strong new password.
        </p>

        {error && (
          <div className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>
            <AlertCircle size={18} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="rp-token">Reset Token</label>
            <input
              id="rp-token"
              className="input"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste token from email"
            />
          </div>
          <div className="field">
            <label htmlFor="rp-pass">New Password</label>
            <input
              id="rp-pass"
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="rp-confirm">Confirm Password</label>
            <input
              id="rp-confirm"
              type="password"
              className="input"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
            {submitting ? <span className="spinner" aria-hidden="true" /> : null}
            {submitting ? 'Updating...' : 'Update Password'}
          </button>
        </form>

        <p style={{ marginTop: 20, marginBottom: 0, textAlign: 'center', fontSize: '0.9rem' }}>
          <Link to="/login">Back to Sign In</Link>
        </p>
      </div>
    </div>
  );
}
