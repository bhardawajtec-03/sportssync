import React from 'react';
import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';

export function LoadingSkeleton({ rows = 3, height = 20 }) {
  return (
    <div aria-busy="true" aria-label="Loading content" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="skeleton"
          style={{ height, width: i === rows - 1 ? '70%' : '100%' }}
        />
      ))}
    </div>
  );
}

export function EmptyState({ title = 'Nothing here yet', message, actionLabel, onAction }) {
  return (
    <div
      style={{
        textAlign: 'center',
        padding: '32px 16px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 10,
      }}
    >
      <Inbox size={32} color="#94a3b8" aria-hidden="true" />
      <h3 style={{ fontSize: '1.05rem', margin: 0 }}>{title}</h3>
      {message && <p style={{ color: 'var(--text-muted)', maxWidth: 380, margin: 0 }}>{message}</p>}
      {actionLabel && onAction && (
        <button type="button" className="btn btn-primary btn-sm" onClick={onAction} style={{ marginTop: 6 }}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorState({ message = 'Something went wrong while loading data.', onRetry }) {
  return (
    <div className="alert alert-error" role="alert" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <AlertTriangle size={20} aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
          <RefreshCw size={16} aria-hidden="true" />
          Retry
        </button>
      )}
    </div>
  );
}
