import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarCheck, ShieldCheck, Trophy, Users } from 'lucide-react';
import { getLandingStats } from '../api/client';
import { animateCounter, animateLandingSections } from '../animations/gsapHelpers';
import { useAuth } from '../store/auth';
import { CricketBall } from '../three/CricketBall';
import { ErrorState, LoadingSkeleton } from '../components/StateViews';

export function LandingPage() {
  const { isAuthenticated, user } = useAuth();
  const pageRef = useRef(null);
  const counterRefs = useRef([]);
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState('');
  const [animatedOnce, setAnimatedOnce] = useState(false);

  const loadStats = async () => {
    setStatsLoading(true);
    setStatsError('');
    const res = await getLandingStats();
    if (res.success && res.data) {
      setStats(res.data);
    } else {
      setStatsError(res.error?.message || 'Unable to load platform metrics.');
    }
    setStatsLoading(false);
  };

  useEffect(() => {
    loadStats();
  }, []);

  useEffect(() => {
    if (!pageRef.current) return undefined;
    return animateLandingSections(pageRef.current);
  }, []);

  useEffect(() => {
    if (!stats || animatedOnce) return undefined;
    const values = [stats.matchesPlayed, stats.playersRegistered, stats.teams, stats.venues];
    const statsSection = document.getElementById('landing-stats');
    if (!statsSection) return undefined;

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          counterRefs.current.forEach((el, idx) => {
            if (el) animateCounter(el, values[idx] ?? 0);
          });
          setAnimatedOnce(true);
          obs.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    obs.observe(statsSection);
    return () => obs.disconnect();
  }, [stats, animatedOnce]);

  const registerTarget = isAuthenticated && user?.role === 'student' ? '/sports' : '/register';

  const statItems = [
    { label: 'Matches Played', icon: Trophy },
    { label: 'Players Registered', icon: Users },
    { label: 'College Teams', icon: ShieldCheck },
    { label: 'Active Venues', icon: CalendarCheck },
  ];

  return (
    <div ref={pageRef}>
      {/* Full-viewport Stadium Hero */}
      <section
        style={{
          minHeight: 'calc(100vh - 68px)',
          display: 'flex',
          alignItems: 'center',
          position: 'relative',
          overflow: 'hidden',
          padding: '48px 0',
          background:
            'radial-gradient(ellipse 65% 45% at 75% 15%, rgba(47, 123, 255, 0.22), transparent 65%), radial-gradient(ellipse 50% 40% at 20% 80%, rgba(47, 123, 255, 0.12), transparent 65%), linear-gradient(180deg, #0a1224 0%, #05070d 100%)',
        }}
      >
        {/* Subtle pitch-line SVG pattern */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            opacity: 0.08,
            backgroundImage:
              'repeating-linear-gradient(90deg, transparent, transparent 79px, rgba(148,163,184,0.6) 79px, rgba(148,163,184,0.6) 80px)',
            pointerEvents: 'none',
          }}
        />

        <div className="container" style={{ position: 'relative', zIndex: 1 }}>
          <div className="grid grid-2" style={{ alignItems: 'center', gap: 40 }}>
            <div>
              <span className="badge badge-info" style={{ marginBottom: 16 }}>
                College Sports Management Platform
              </span>
              <h1 style={{ fontSize: 'clamp(2.25rem, 5vw, 3.6rem)', marginBottom: 18 }}>
                Every Trial, Fixture &amp; Squad in Sync.
              </h1>
              <p style={{ fontSize: '1.1rem', color: 'var(--text-secondary)', maxWidth: 540, marginBottom: 28 }}>
                SportSync unifies athlete registrations, transparent trial evaluations, tournament scheduling,
                facility bookings, and real-time analytics for your entire campus.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
                <Link to={registerTarget} className="btn btn-primary">
                  Register for Sports
                  <ArrowRight size={18} aria-hidden="true" />
                </Link>
                <Link to="/tournaments" className="btn btn-secondary">
                  View Tournaments
                </Link>
              </div>
            </div>

            <div>
              <CricketBall />
              <p style={{ textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 8 }}>
                Drag to spin the 3D match ball
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Animated Stats Section */}
      <section id="landing-stats" className="reveal-section" style={{ padding: '56px 0' }}>
        <div className="container">
          {statsLoading ? (
            <div className="grid grid-4">
              {statItems.map((item) => (
                <div key={item.label} className="card">
                  <LoadingSkeleton rows={2} height={24} />
                </div>
              ))}
            </div>
          ) : statsError ? (
            <ErrorState message={statsError} onRetry={loadStats} />
          ) : (
            <div className="grid grid-4">
              {statItems.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="card card-interactive">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>{item.label}</span>
                      <Icon size={20} color="#5a9bff" aria-hidden="true" />
                    </div>
                    <div
                      ref={(el) => {
                        counterRefs.current[idx] = el;
                      }}
                      style={{ fontFamily: 'var(--font-heading)', fontSize: '2.2rem', fontWeight: 700 }}
                    >
                      0
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Platform Highlights */}
      <section className="reveal-section" style={{ padding: '24px 0 72px' }}>
        <div className="container">
          <h2 style={{ fontSize: '1.85rem', marginBottom: 24 }}>Built for Every Role on Campus</h2>
          <div className="grid grid-3">
            <div className="card card-interactive">
              <h3 style={{ fontSize: '1.15rem' }}>Student Athletes</h3>
              <p style={{ color: 'var(--text-muted)', marginBottom: 0 }}>
                Register for sports, apply to open trials, inspect transparent scorecards, and track personal stats.
              </p>
            </div>
            <div className="card card-interactive">
              <h3 style={{ fontSize: '1.15rem' }}>Coaches &amp; Selectors</h3>
              <p style={{ color: 'var(--text-muted)', marginBottom: 0 }}>
                Score trial candidates against clear rubrics, build validated matchday squads, and monitor fixtures.
              </p>
            </div>
            <div className="card card-interactive">
              <h3 style={{ fontSize: '1.15rem' }}>Coordinators &amp; Admins</h3>
              <p style={{ color: 'var(--text-muted)', marginBottom: 0 }}>
                Generate conflict-free tournament schedules, approve facility bookings, and export analytics.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
