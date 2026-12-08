import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { forgotPassword } from '../api/client';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [devToken, setDevToken] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Enter a valid email address.');
      return;
    }
    setSubmitting(true);
    const res = await forgotPassword(email.trim());
    setSubmitting(false);
    if (!res.success) {
      setError(res.error?.message || 'Unable to process request.');
      return;
    }
    if (res.data?.devResetToken) setDevToken(res.data.devResetToken);
    setSent(true);
  };

  return (
    <div className="container" style={{ padding: '48px 20px', maxWidth: 460 }}>
      <div className="card">
        <h1 style={{ fontSize: '1.6rem', marginBottom: 6 }}>Reset your password</h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>
          Enter your college email and we will send a password reset link.
        </p>

        {sent ? (
          <div className="alert alert-success" role="status">
            <CheckCircle2 size={18} aria-hidden="true" />
            <div>
              <div>If an account exists for {email}, reset instructions have been sent.</div>
              <div style={{ marginTop: 8 }}>
                <Link to={devToken ? `/reset-password?token=${encodeURIComponent(devToken)}` : '/reset-password'}>
                  Proceed to reset password
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            {error && (
              <div className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>
                <AlertCircle size={18} aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}
            <div className="field">
              <label htmlFor="fp-email">College Email</label>
              <input
                id="fp-email"
                type="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@college.edu"
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
              {submitting ? <span className="spinner" aria-hidden="true" /> : null}
              {submitting ? 'Sending...' : 'Send Reset Link'}
            </button>
          </form>
        )}

        <p style={{ marginTop: 20, marginBottom: 0, textAlign: 'center', fontSize: '0.9rem' }}>
          <Link to="/login">Back to Sign In</Link>
        </p>
      </div>
    </div>
  );
}
