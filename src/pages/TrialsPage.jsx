import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, CheckCircle2, MapPin, Plus } from 'lucide-react';
import {
  applyForTrial,
  createTrial,
  getMyTrialFeedback,
  getPlayerEvaluation,
  getSports,
  getTrialCandidates,
  getTrials,
  recordDisciplineRecord,
  recordFitnessTest,
  submitTrialEvaluation,
} from '../api/client';
import { Modal } from '../components/Modal';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/StateViews';
import { useAuth } from '../store/auth';
import { useToast } from '../store/toast';
import { formatDateTime } from '../utils/formatters';

const DEFAULT_CRITERIA = [
  { key: 'batting', label: 'Batting Technique & Timing', max: 25 },
  { key: 'bowling', label: 'Bowling Accuracy & Pace/Spin', max: 25 },
  { key: 'fielding', label: 'Fielding & Agility', max: 25 },
  { key: 'fitness', label: 'Fitness & Endurance', max: 25 },
];

export function TrialsPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const isCoach = user?.role === 'coach';
  const isCoordinator = user?.role === 'coordinator' || user?.role === 'admin';

  const [tab, setTab] = useState(isCoach ? 'evaluate' : 'upcoming');
  const [trials, setTrials] = useState([]);
  const [sports, setSports] = useState([]);
  const [feedbackList, setFeedbackList] = useState([]);
  const [myEval, setMyEval] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [applyingId, setApplyingId] = useState(null);

  // Coach evaluation state
  const [selectedTrialId, setSelectedTrialId] = useState('');
  const [candidates, setCandidates] = useState([]);
  const [selectedCandidateId, setSelectedCandidateId] = useState('');
  const [scores, setScores] = useState({ batting: 20, bowling: 18, fielding: 19, fitness: 20 });
  const [writtenFeedback, setWrittenFeedback] = useState('');
  const [savingEval, setSavingEval] = useState(false);

  // Coordinator create trial
  const [createOpen, setCreateOpen] = useState(false);
  const [trialForm, setTrialForm] = useState({
    sportId: '',
    title: '',
    date: '2026-12-22T09:00',
    venue: 'Main Oval Ground',
    capacity: 25,
  });
  const [creatingTrial, setCreatingTrial] = useState(false);

  // Coach fitness & discipline modals
  const [fitnessOpen, setFitnessOpen] = useState(false);
  const [fitnessForm, setFitnessForm] = useState({ testType: 'Beep Test', value: 11.5, score: 86 });
  const [disciplineOpen, setDisciplineOpen] = useState(false);
  const [disciplineForm, setDisciplineForm] = useState({ type: 'commendation', notes: '', pointsPenalty: 0 });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    const [tRes, spRes] = await Promise.all([getTrials(), getSports()]);
    if (!tRes.success) {
      setError(tRes.error?.message || 'Unable to load trials.');
      setLoading(false);
      return;
    }
    const trialList = tRes.data || [];
    setTrials(trialList);
    if (spRes.success) {
      const spList = spRes.data || [];
      setSports(spList);
      if (spList[0]) {
        setTrialForm((prev) => ({ ...prev, sportId: prev.sportId || spList[0].id }));
      }
    }

    if ((isCoach || isCoordinator) && trialList.length > 0) {
      const firstId = trialList[0].id;
      setSelectedTrialId(firstId);
      const cRes = await getTrialCandidates(firstId);
      if (cRes.success) {
        setCandidates(cRes.data || []);
        if (cRes.data?.length) setSelectedCandidateId(cRes.data[0].id);
      }
    }
    if (!isCoach && !isCoordinator) {
      const [fRes, evalRes] = await Promise.all([getMyTrialFeedback(), getPlayerEvaluation('me')]);
      if (fRes.success) setFeedbackList(fRes.data || []);
      if (evalRes.success) setMyEval(evalRes.data);
    }
    setLoading(false);
  }, [isCoach, isCoordinator]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleTrialChange = async (trialId) => {
    setSelectedTrialId(trialId);
    const cRes = await getTrialCandidates(trialId);
    if (cRes.success) {
      setCandidates(cRes.data || []);
      setSelectedCandidateId(cRes.data?.[0]?.id || '');
    }
  };

  const handleApply = async (trialId) => {
    setApplyingId(trialId);
    const res = await applyForTrial(trialId);
    setApplyingId(null);
    if (!res.success) {
      addToast(res.error?.message || 'Could not apply for trial.', 'error');
      return;
    }
    setTrials((prev) => prev.map((t) => (t.id === trialId ? res.data : t)));
    addToast('Applied to trial successfully!', 'success');
  };

  const handleSaveEvaluation = async (e) => {
    e.preventDefault();
    if (!selectedTrialId || !selectedCandidateId) return;
    setSavingEval(true);
    const res = await submitTrialEvaluation(selectedTrialId, selectedCandidateId, {
      scores,
      feedback: writtenFeedback,
    });
    setSavingEval(false);
    if (!res.success) {
      addToast(res.error?.message || 'Failed to save evaluation.', 'error');
      return;
    }
    setCandidates((prev) =>
      prev.map((c) => (c.id === selectedCandidateId ? { ...c, evaluated: true } : c))
    );
    setWrittenFeedback('');
    addToast('Evaluation saved and published to candidate.', 'success');
  };

  const handleCreateTrial = async (e) => {
    e.preventDefault();
    setCreatingTrial(true);
    const res = await createTrial(trialForm);
    setCreatingTrial(false);
    if (!res.success) {
      addToast(res.error?.message || 'Failed to create trial.', 'error');
      return;
    }
    setTrials((prev) => [...prev, res.data]);
    addToast(`Trial "${res.data.title}" created.`, 'success');
    setCreateOpen(false);
    setTrialForm((prev) => ({ ...prev, title: '' }));
  };

  const handleRecordFitness = async (e) => {
    e.preventDefault();
    if (!selectedCandidateId) return;
    const res = await recordFitnessTest({ userId: selectedCandidateId, ...fitnessForm });
    if (!res.success) {
      addToast(res.error?.message || 'Failed to save fitness test.', 'error');
      return;
    }
    addToast('Fitness test recorded.', 'success');
    setFitnessOpen(false);
  };

  const handleRecordDiscipline = async (e) => {
    e.preventDefault();
    if (!selectedCandidateId) return;
    const res = await recordDisciplineRecord({ userId: selectedCandidateId, ...disciplineForm });
    if (!res.success) {
      addToast(res.error?.message || 'Failed to save discipline record.', 'error');
      return;
    }
    addToast('Discipline record logged.', 'success');
    setDisciplineOpen(false);
    setDisciplineForm({ type: 'commendation', notes: '', pointsPenalty: 0 });
  };

  const selectedTrial = trials.find((t) => t.id === selectedTrialId);
  const criteriaList = selectedTrial?.criteria?.length ? selectedTrial.criteria : DEFAULT_CRITERIA;

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16, marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', marginBottom: 4 }}>Trials &amp; Evaluations</h1>
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>
            {isCoach
              ? 'Score trial candidates against standardized criteria and publish feedback.'
              : isCoordinator
                ? 'Schedule campus trials, monitor slot capacity, and audit candidate scoring.'
                : 'Apply to upcoming selection trials and inspect your personal evaluation breakdown.'}
          </p>
        </div>
        {isCoordinator && (
          <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            <Plus size={16} aria-hidden="true" /> Create Trial
          </button>
        )}
      </div>

      {!isCoach && (
        <div className="tabs" role="tablist" aria-label="Trials views">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'upcoming'}
            className={`tab-btn${tab === 'upcoming' ? ' active' : ''}`}
            onClick={() => setTab('upcoming')}
          >
            Upcoming Trials
          </button>
          {!isCoordinator && (
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'feedback'}
              className={`tab-btn${tab === 'feedback' ? ' active' : ''}`}
              onClick={() => setTab('feedback')}
            >
              My Feedback &amp; Score ({feedbackList.length})
            </button>
          )}
        </div>
      )}

      {loading ? (
        <div className="card"><LoadingSkeleton rows={5} /></div>
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : !isCoach && tab === 'upcoming' ? (
        trials.length === 0 ? (
          <div className="card">
            <EmptyState title="No upcoming trials" message="New selection trials will appear here once scheduled." />
          </div>
        ) : (
          <div className="grid grid-2">
            {trials.map((trial) => {
              const isFull = trial.slotsLeft <= 0;
              return (
                <article key={trial.id} className="card card-interactive">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <span className="badge badge-info">{trial.sport}</span>
                    <span className={`badge ${isFull ? 'badge-danger' : 'badge-success'}`}>
                      {isFull ? 'Full (0 slots left)' : `${trial.slotsLeft} / ${trial.slotsTotal ?? trial.capacity} slots left`}
                    </span>
                  </div>
                  <h2 style={{ fontSize: '1.2rem', marginBottom: 8 }}>{trial.title}</h2>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: 16 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Calendar size={15} aria-hidden="true" /> {formatDateTime(trial.date)}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <MapPin size={15} aria-hidden="true" /> {trial.venue}
                    </span>
                  </div>
                  {!isCoordinator && (
                    trial.applied ? (
                      <button type="button" className="btn btn-secondary" disabled>
                        <CheckCircle2 size={16} color="#22c55e" aria-hidden="true" />
                        Applied
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={isFull || applyingId === trial.id}
                        onClick={() => handleApply(trial.id)}
                      >
                        {applyingId === trial.id ? <span className="spinner" aria-hidden="true" /> : null}
                        {isFull ? 'Slots Full — Waitlist Closed' : 'Apply for Trial'}
                      </button>
                    )
                  )}
                </article>
              );
            })}
          </div>
        )
      ) : !isCoach && tab === 'feedback' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {myEval?.evaluation && (
            <section className="card">
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
                <div>
                  <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Weighted Player Evaluation Breakdown</h2>
                  <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    Normalized across active sport weights (total 100 pts)
                  </p>
                </div>
                <span className="badge badge-info">
                  Overall: {myEval.evaluation.score} / 100 {myEval.evaluation.provisional ? '(Provisional)' : ''}
                </span>
              </div>
              {myEval.evaluation.provisional && (
                <div className="alert alert-warning" style={{ marginBottom: 12 }}>
                  <span>Provisional score: {myEval.evaluation.provisionalReasons?.join(', ')}</span>
                </div>
              )}
              <div className="grid grid-4" style={{ gap: 10 }}>
                {Object.entries(myEval.evaluation.factors || {}).map(([k, val]) => (
                  <div key={k} style={{ padding: 10, borderRadius: 10, background: 'rgba(5,7,13,0.45)' }}>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'capitalize' }}>
                      {k} (w={myEval.weights?.[k] ?? 0}%)
                    </div>
                    <div style={{ fontSize: '1.2rem', fontWeight: 700 }}>{val}%</div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {feedbackList.length === 0 ? (
            <div className="card">
              <EmptyState
                title="No trial feedback yet"
                message="Once a coach evaluates your trial, your score breakdown will appear here."
                actionLabel="Browse Upcoming Trials"
                onAction={() => setTab('upcoming')}
              />
            </div>
          ) : (
            feedbackList.map((fb) => {
              const selected = fb.status === 'selected' || fb.shortlisted;
              return (
                <article key={fb.id} className="card">
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
                    <div>
                      <span className="badge badge-neutral" style={{ marginBottom: 6 }}>{fb.sport || 'Cricket'}</span>
                      <h2 style={{ fontSize: '1.2rem', margin: 0 }}>{fb.trialTitle}</h2>
                    </div>
                    <span className={`badge ${selected ? 'badge-success' : 'badge-danger'}`}>
                      {selected ? 'Shortlisted / Selected' : 'Not Selected'} · {fb.totalScore}/100
                    </span>
                  </div>

                  <div className={`alert ${selected ? 'alert-success' : 'alert-warning'}`} style={{ marginBottom: 16 }}>
                    <div>
                      <strong>Selection Transparency</strong>
                      <div style={{ marginTop: 4 }}>
                        Cutoff: <strong>{fb.cutoff ?? 75}/100</strong>. Your score: <strong>{fb.totalScore}/100</strong>.{' '}
                        {selected
                          ? 'You exceeded the selection threshold across evaluation criteria.'
                          : `You were ${(fb.cutoff ?? 75) - fb.totalScore} points below the selection cutoff.`}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-4" style={{ gap: 12, marginBottom: 16 }}>
                    {(fb.criteria || DEFAULT_CRITERIA).map((c) => (
                      <div key={c.key} style={{ padding: 12, borderRadius: 10, background: 'rgba(5,7,13,0.45)' }}>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{c.label}</div>
                        <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                          {fb.scores?.[c.key] ?? 0} <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>/ {c.max}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div style={{ padding: 12, borderRadius: 10, border: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 4 }}>Coach Feedback ({fb.coachName})</div>
                    <p style={{ margin: 0 }}>{fb.feedback}</p>
                  </div>
                </article>
              );
            })
          )}
        </div>
      ) : (
        /* Coach evaluation view */
        <div className="grid grid-2">
          <section className="card">
            <h2 style={{ fontSize: '1.15rem', marginBottom: 14 }}>1. Select Trial &amp; Candidate</h2>
            <div className="field">
              <label htmlFor="coach-trial-select">Trial Session</label>
              <select
                id="coach-trial-select"
                className="select"
                value={selectedTrialId}
                onChange={(e) => handleTrialChange(e.target.value)}
              >
                {trials.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({t.sport})
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {candidates.map((cand) => (
                <button
                  key={cand.id}
                  type="button"
                  onClick={() => setSelectedCandidateId(cand.id)}
                  className="btn btn-secondary"
                  style={{
                    justifyContent: 'space-between',
                    borderColor: selectedCandidateId === cand.id ? 'var(--accent-primary)' : undefined,
                    background: selectedCandidateId === cand.id ? 'var(--accent-soft)' : undefined,
                  }}
                >
                  <span>
                    {cand.name} · <span style={{ color: 'var(--text-muted)' }}>{cand.position}</span>
                  </span>
                  <span className={`badge ${cand.evaluated ? 'badge-success' : 'badge-warning'}`}>
                    {cand.evaluated ? `Scored (${cand.latestScore ?? ''})` : 'Pending'}
                  </span>
                </button>
              ))}
            </div>

            {selectedCandidateId && (
              <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setFitnessOpen(true)}>
                  Record Fitness Test
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDisciplineOpen(true)}>
                  Record Discipline
                </button>
              </div>
            )}
          </section>

          <section className="card">
            <h2 style={{ fontSize: '1.15rem', marginBottom: 14 }}>2. Evaluation Rubric</h2>
            <form onSubmit={handleSaveEvaluation}>
              {criteriaList.map((crit) => (
                <div key={crit.key} className="field">
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <label htmlFor={`score-${crit.key}`}>{crit.label}</label>
                    <span style={{ fontWeight: 700 }}>{scores[crit.key] ?? 0} / {crit.max}</span>
                  </div>
                  <input
                    id={`score-${crit.key}`}
                    type="range"
                    min={0}
                    max={crit.max}
                    value={scores[crit.key] ?? 0}
                    onChange={(e) => setScores((prev) => ({ ...prev, [crit.key]: Number(e.target.value) }))}
                    style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
                  />
                </div>
              ))}

              <div className="field">
                <label htmlFor="coach-feedback">Written Feedback</label>
                <textarea
                  id="coach-feedback"
                  className="textarea"
                  value={writtenFeedback}
                  onChange={(e) => setWrittenFeedback(e.target.value)}
                  placeholder="Share actionable strengths and areas to improve..."
                  required
                />
              </div>

              <button type="submit" className="btn btn-primary" disabled={savingEval || !selectedCandidateId}>
                {savingEval ? <span className="spinner" aria-hidden="true" /> : null}
                Save Evaluation
              </button>
            </form>
          </section>
        </div>
      )}

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Create Trial Event">
        <form onSubmit={handleCreateTrial}>
          <div className="field">
            <label htmlFor="tr-sport">Sport</label>
            <select
              id="tr-sport"
              className="select"
              value={trialForm.sportId}
              onChange={(e) => setTrialForm({ ...trialForm, sportId: e.target.value })}
            >
              {sports.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="tr-title">Trial Title</label>
            <input
              id="tr-title"
              className="input"
              value={trialForm.title}
              onChange={(e) => setTrialForm({ ...trialForm, title: e.target.value })}
              placeholder="Cricket Fast Bowlers Selection"
              required
            />
          </div>
          <div className="grid grid-2" style={{ gap: 12 }}>
            <div className="field">
              <label htmlFor="tr-date">Date & Time</label>
              <input
                id="tr-date"
                type="datetime-local"
                className="input"
                value={trialForm.date}
                onChange={(e) => setTrialForm({ ...trialForm, date: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="tr-cap">Slot Capacity</label>
              <input
                id="tr-cap"
                type="number"
                min={1}
                max={200}
                className="input"
                value={trialForm.capacity}
                onChange={(e) => setTrialForm({ ...trialForm, capacity: Number(e.target.value) })}
                required
              />
            </div>
          </div>
          <div className="field">
            <label htmlFor="tr-venue">Venue</label>
            <input
              id="tr-venue"
              className="input"
              value={trialForm.venue}
              onChange={(e) => setTrialForm({ ...trialForm, venue: e.target.value })}
              required
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setCreateOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={creatingTrial}>
              {creatingTrial ? 'Creating...' : 'Create Trial'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={fitnessOpen} onClose={() => setFitnessOpen(false)} title="Record Fitness Test">
        <form onSubmit={handleRecordFitness}>
          <div className="field">
            <label htmlFor="ft-type">Test Type</label>
            <input
              id="ft-type"
              className="input"
              value={fitnessForm.testType}
              onChange={(e) => setFitnessForm({ ...fitnessForm, testType: e.target.value })}
              required
            />
          </div>
          <div className="grid grid-2" style={{ gap: 12 }}>
            <div className="field">
              <label htmlFor="ft-val">Measured Value</label>
              <input
                id="ft-val"
                type="number"
                step="0.1"
                className="input"
                value={fitnessForm.value}
                onChange={(e) => setFitnessForm({ ...fitnessForm, value: Number(e.target.value) })}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="ft-score">Normalized Score (0-100)</label>
              <input
                id="ft-score"
                type="number"
                min={0}
                max={100}
                className="input"
                value={fitnessForm.score}
                onChange={(e) => setFitnessForm({ ...fitnessForm, score: Number(e.target.value) })}
                required
              />
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setFitnessOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Fitness Test</button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={disciplineOpen} onClose={() => setDisciplineOpen(false)} title="Record Discipline Note">
        <form onSubmit={handleRecordDiscipline}>
          <div className="field">
            <label htmlFor="dr-type">Record Type</label>
            <select
              id="dr-type"
              className="select"
              value={disciplineForm.type}
              onChange={(e) => setDisciplineForm({ ...disciplineForm, type: e.target.value })}
            >
              <option value="commendation">Commendation</option>
              <option value="late_arrival">Late Arrival</option>
              <option value="warning">Warning</option>
              <option value="foul">Foul</option>
              <option value="card">Card</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="dr-pen">Points Penalty (0-100)</label>
            <input
              id="dr-pen"
              type="number"
              min={0}
              max={100}
              className="input"
              value={disciplineForm.pointsPenalty}
              onChange={(e) => setDisciplineForm({ ...disciplineForm, pointsPenalty: Number(e.target.value) })}
            />
          </div>
          <div className="field">
            <label htmlFor="dr-notes">Notes</label>
            <textarea
              id="dr-notes"
              className="textarea"
              value={disciplineForm.notes}
              onChange={(e) => setDisciplineForm({ ...disciplineForm, notes: e.target.value })}
              required
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setDisciplineOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Record</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
