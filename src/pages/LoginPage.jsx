import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, AlertCircle } from 'lucide-react';
import { useAuth } from '../store/auth';
import { useToast } from '../store/toast';

export function LoginPage() {
  const { login } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const next = {};
    if (!email.trim()) {
      next.email = 'Email is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      next.email = 'Enter a valid college email address.';
    }
    if (!password) {
      next.password = 'Password is required.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;

    setSubmitting(true);
    const res = await login({ email: email.trim(), password }, remember);
    setSubmitting(false);

    if (!res.success) {
      setServerError(res.error?.message || 'Unable to sign in.');
      return;
    }

    addToast(`Welcome back, ${res.data.user.name}!`, 'success');
    navigate(from, { replace: true });
  };

  const fillDemo = (demoEmail) => {
    setEmail(demoEmail);
    setPassword('Password123!');
    setErrors({});
    setServerError('');
  };

  return (
    <div className="container" style={{ padding: '48px 20px', maxWidth: 460 }}>
      <div className="card">
        <h1 style={{ fontSize: '1.75rem', marginBottom: 6 }}>Sign in to SportSync</h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>
          Access your trials, tournaments, teams, and facility bookings.
        </p>

        {serverError && (
          <div className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>
            <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="login-email">College Email</label>
            <input
              id="login-email"
              type="email"
              className={`input${errors.email ? ' input-error' : ''}`}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="you@college.edu"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'login-email-err' : undefined}
            />
            {errors.email && (
              <span id="login-email-err" className="field-error">
                {errors.email}
              </span>
            )}
          </div>

          <div className="field">
            <label htmlFor="login-password">Password</label>
            <div style={{ position: 'relative' }}>
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                className={`input${errors.password ? ' input-error' : ''}`}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                style={{ paddingRight: 48 }}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? 'login-pass-err' : undefined}
              />
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                style={{ position: 'absolute', right: 2, top: '50%', transform: 'translateY(-50%)' }}
              >
                {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
            {errors.password && (
              <span id="login-pass-err" className="field-error">
                {errors.password}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.875rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                style={{ width: 18, height: 18, accentColor: 'var(--accent-primary)' }}
              />
              Remember me
            </label>
            <Link to="/forgot-password" style={{ fontSize: '0.875rem' }}>
              Forgot password?
            </Link>
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
            {submitting ? <span className="spinner" aria-hidden="true" /> : null}
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        {import.meta.env.DEV && (
          <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--border-subtle)' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 8 }}>
              Seeded Campus Demo Accounts (Password: Password123!)
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {[
                { label: 'Student', email: 'student@college.edu' },
                { label: 'Coach', email: 'coach@college.edu' },
                { label: 'Coordinator', email: 'coordinator@college.edu' },
                { label: 'Admin', email: 'admin@college.edu' },
              ].map((d) => (
                <button
                  key={d.label}
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => fillDemo(d.email)}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <p style={{ marginTop: 20, marginBottom: 0, textAlign: 'center', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
          New to SportSync? <Link to="/register">Create an account</Link>
        </p>
      </div>
    </div>
  );
}
