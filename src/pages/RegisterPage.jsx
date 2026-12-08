import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../store/auth';
import { useToast } from '../store/toast';
import { getPasswordStrength } from '../utils/formatters';

const AVAILABLE_SPORTS = ['Cricket', 'Football', 'Basketball', 'Badminton', 'Athletics'];

export function RegisterPage() {
  const { register } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'student',
    collegeId: '',
    department: 'Computer Science',
    year: '1st Year',
    sports: ['Cricket'],
  });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const strength = getPasswordStrength(form.password);
  const strengthColors = ['#ef4444', '#f97316', '#f59e0b', '#22c55e', '#10b981'];

  const toggleSport = (sport) => {
    setForm((prev) => ({
      ...prev,
      sports: prev.sports.includes(sport)
        ? prev.sports.filter((s) => s !== sport)
        : [...prev.sports, sport],
    }));
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Full name is required.';
    if (!form.email.trim()) {
      next.email = 'Email is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      next.email = 'Enter a valid email address.';
    }
    if (form.password.length < 8) {
      next.password = 'Password must be at least 8 characters.';
    }
    if (!form.collegeId.trim()) next.collegeId = 'College ID is required.';
    if (form.sports.length === 0) next.sports = 'Select at least one sport.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;

    setSubmitting(true);
    const res = await register(form);
    setSubmitting(false);

    if (!res.success) {
      setServerError(res.error?.message || 'Registration failed.');
      return;
    }

    addToast('Account created! Welcome to SportSync.', 'success');
    navigate('/dashboard', { replace: true });
  };

  return (
    <div className="container" style={{ padding: '40px 20px', maxWidth: 560 }}>
      <div className="card">
        <h1 style={{ fontSize: '1.75rem', marginBottom: 6 }}>Create your SportSync account</h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>
          Register as a student athlete or team coach.
        </p>

        {serverError && (
          <div className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>
            <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="grid grid-2" style={{ gap: 14 }}>
            <div className="field">
              <label htmlFor="reg-name">Full Name</label>
              <input
                id="reg-name"
                className={`input${errors.name ? ' input-error' : ''}`}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Aarav Sharma"
              />
              {errors.name && <span className="field-error">{errors.name}</span>}
            </div>

            <div className="field">
              <label htmlFor="reg-email">College Email</label>
              <input
                id="reg-email"
                type="email"
                className={`input${errors.email ? ' input-error' : ''}`}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="aarav@college.edu"
              />
              {errors.email && <span className="field-error">{errors.email}</span>}
            </div>
          </div>

          <div className="field">
            <label htmlFor="reg-password">Password</label>
            <div style={{ position: 'relative' }}>
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                className={`input${errors.password ? ' input-error' : ''}`}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                style={{ paddingRight: 48 }}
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
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
              <div style={{ flex: 1, height: 6, borderRadius: 999, background: 'var(--border-subtle)', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${(strength.score / 4) * 100}%`,
                    height: '100%',
                    background: strengthColors[strength.score],
                    transition: 'width 180ms ease',
                  }}
                />
              </div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{strength.label}</span>
            </div>
            {errors.password && <span className="field-error">{errors.password}</span>}
          </div>

          <div className="grid grid-2" style={{ gap: 14 }}>
            <div className="field">
              <label htmlFor="reg-role">Role</label>
              <select
                id="reg-role"
                className="select"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                <option value="student">Student Athlete</option>
                <option value="coach">Coach</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="reg-cid">College ID</label>
              <input
                id="reg-cid"
                className={`input${errors.collegeId ? ' input-error' : ''}`}
                value={form.collegeId}
                onChange={(e) => setForm({ ...form, collegeId: e.target.value })}
                placeholder="CS2026042"
              />
              {errors.collegeId && <span className="field-error">{errors.collegeId}</span>}
            </div>
          </div>

          <div className="grid grid-2" style={{ gap: 14 }}>
            <div className="field">
              <label htmlFor="reg-dept">Department</label>
              <select
                id="reg-dept"
                className="select"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
              >
                <option value="Computer Science">Computer Science</option>
                <option value="Mechanical">Mechanical</option>
                <option value="Electronics">Electronics</option>
                <option value="Civil">Civil</option>
                <option value="Physical Education">Physical Education</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="reg-year">Year</label>
              <select
                id="reg-year"
                className="select"
                value={form.year}
                onChange={(e) => setForm({ ...form, year: e.target.value })}
              >
                <option value="1st Year">1st Year</option>
                <option value="2nd Year">2nd Year</option>
                <option value="3rd Year">3rd Year</option>
                <option value="4th Year">4th Year</option>
                <option value="Staff">Faculty / Coach</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label>Sport(s)</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {AVAILABLE_SPORTS.map((sport) => {
                const active = form.sports.includes(sport);
                return (
                  <button
                    key={sport}
                    type="button"
                    className={`chip${active ? ' active' : ''}`}
                    onClick={() => toggleSport(sport)}
                    aria-pressed={active}
                  >
                    {sport}
                  </button>
                );
              })}
            </div>
            {errors.sports && <span className="field-error">{errors.sports}</span>}
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: 6 }} disabled={submitting}>
            {submitting ? <span className="spinner" aria-hidden="true" /> : null}
            {submitting ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p style={{ marginTop: 20, marginBottom: 0, textAlign: 'center', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
