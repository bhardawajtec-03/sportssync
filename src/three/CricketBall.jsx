import React, { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../animations/gsapHelpers';

function hasWebGLSupport() {
  if (import.meta.env.VITE_DISABLE_3D === 'true') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
  } catch {
    return false;
  }
}

function StaticBallFallback() {
  return (
    <div
      role="img"
      aria-label="Illustration of a red leather cricket ball"
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <svg viewBox="0 0 240 240" width="240" height="240" aria-hidden="true">
        <defs>
          <radialGradient id="ballGrad" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#d93842" />
            <stop offset="65%" stopColor="#8c161e" />
            <stop offset="100%" stopColor="#43090d" />
          </radialGradient>
        </defs>
        <circle cx="120" cy="120" r="98" fill="url(#ballGrad)" stroke="#2f7bff" strokeOpacity="0.4" strokeWidth="3" />
        <ellipse
          cx="120"
          cy="120"
          rx="34"
          ry="96"
          fill="none"
          stroke="#f8fafc"
          strokeWidth="4"
          strokeDasharray="6 6"
          transform="rotate(-22 120 120)"
        />
      </svg>
    </div>
  );
}

export function CricketBall() {
  const containerRef = useRef(null);
  const [fallback, setFallback] = useState(() => !hasWebGLSupport());

  useEffect(() => {
    if (fallback || !containerRef.current) return undefined;
    let cleanup = null;
    let cancelled = false;

    import('./cricketBallScene')
      .then(({ mountCricketBall }) => {
        if (cancelled || !containerRef.current) return;
        cleanup = mountCricketBall(containerRef.current, {
          reducedMotion: prefersReducedMotion(),
        });
      })
      .catch(() => {
        if (!cancelled) setFallback(true);
      });

    return () => {
      cancelled = true;
      if (cleanup) cleanup();
    };
  }, [fallback]);

  return (
    <div
      style={{
        width: '100%',
        maxWidth: 380,
        aspectRatio: '1 / 1',
        margin: '0 auto',
        position: 'relative',
        borderRadius: '50%',
        background: 'radial-gradient(circle at 50% 50%, rgba(47, 123, 255, 0.22), transparent 70%)',
      }}
    >
      {fallback ? (
        <StaticBallFallback />
      ) : (
        <div
          ref={containerRef}
          aria-label="Interactive 3D cricket ball. Drag to rotate."
          style={{ width: '100%', height: '100%', cursor: 'grab', touchAction: 'none' }}
        />
      )}
    </div>
  );
}
