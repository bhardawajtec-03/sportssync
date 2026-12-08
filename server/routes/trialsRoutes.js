import express from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import { DisciplineRecord, FitnessTest, MatchStat } from '../models/Performance.js';
import { Registration } from '../models/Registration.js';
import { Selection } from '../models/Team.js';
import { DEFAULT_CRICKET_WEIGHTS, Sport } from '../models/Sport.js';
import { Trial, TrialApplication, TrialScore } from '../models/Trial.js';
import { User } from '../models/User.js';
import { logAudit } from '../services/auditService.js';
import { evaluatePlayer } from '../services/cricketScoringService.js';
import { sendNotifications } from '../services/notificationService.js';
import { AppError, ok } from '../utils/response.js';

const router = express.Router();

const DEFAULT_TRIAL_CRITERIA = [
  { key: 'batting', label: 'Batting Technique & Timing', max: 25 },
  { key: 'bowling', label: 'Bowling Accuracy & Pace/Spin', max: 25 },
  { key: 'fielding', label: 'Fielding & Agility', max: 25 },
  { key: 'fitness', label: 'Fitness & Endurance', max: 25 },
];

router.get(
  '/trials',
  authenticate,
  asyncHandler(async (req, res) => {
    const [trials, myApps] = await Promise.all([
      Trial.find().populate('sportId', 'name').sort({ date: 1 }).lean(),
      TrialApplication.find({ userId: req.user._id }).lean(),
    ]);

    const mySet = new Set(myApps.map((a) => String(a.trialId)));
    return ok(
      res,
      trials.map((t) => ({
        id: String(t._id),
        title: t.title,
        sportId: String(t.sportId?._id || t.sportId),
        sport: t.sportId?.name || 'Cricket',
        date: t.date,
        venue: t.venue,
        capacity: t.capacity,
        slotsTotal: t.capacity,
        appliedCount: t.appliedCount,
        slotsLeft: Math.max(0, t.capacity - t.appliedCount),
        applied: mySet.has(String(t._id)),
        criteria: DEFAULT_TRIAL_CRITERIA,
      }))
    );
  })
);

router.post(
  '/trials',
  authenticate,
  requireRole('coordinator', 'admin'),
  validate(
    z.object({
      sportId: z.string().min(1),
      title: z.string().trim().min(3),
      date: z.string().min(4),
      venue: z.string().trim().min(2),
      capacity: z.coerce.number().int().min(1).max(500),
    })
  ),
  asyncHandler(async (req, res) => {
    const sport = await Sport.findById(req.body.sportId);
    if (!sport) throw new AppError('NOT_FOUND', 'Sport not found.', 404);

    const trial = await Trial.create({
      sportId: sport._id,
      title: req.body.title,
      date: new Date(req.body.date),
      venue: req.body.venue,
      capacity: req.body.capacity,
      createdBy: req.user._id,
    });

    await logAudit({
      actor: req.user,
      action: 'CREATED_TRIAL',
      entity: 'Trial',
      entityId: trial._id,
      target: `${trial.title} (${sport.name})`,
    });

    return ok(
      res,
      {
        id: String(trial._id),
        title: trial.title,
        sportId: String(sport._id),
        sport: sport.name,
        date: trial.date,
        venue: trial.venue,
        capacity: trial.capacity,
        appliedCount: 0,
        slotsLeft: trial.capacity,
        applied: false,
      },
      201
    );
  })
);

/**
 * Atomic capacity check + application creation prevents overbooking under concurrent requests.
 */
router.post(
  '/trials/:id/apply',
  authenticate,
  requireRole('student', 'admin'),
  asyncHandler(async (req, res) => {
    const trial = await Trial.findById(req.params.id).populate('sportId', 'name');
    if (!trial) throw new AppError('NOT_FOUND', 'Trial not found.', 404);

    const already = await TrialApplication.findOne({ trialId: trial._id, userId: req.user._id });
    if (already) {
      throw new AppError('ALREADY_APPLIED', 'You have already applied for this trial.', 409);
    }

    const reserved = await Trial.findOneAndUpdate(
      { _id: trial._id, $expr: { $lt: ['$appliedCount', '$capacity'] } },
      { $inc: { appliedCount: 1 } },
      { new: true }
    ).populate('sportId', 'name');

    if (!reserved) {
      throw new AppError('TRIAL_FULL', 'This trial slot is already at full capacity.', 409);
    }

    try {
      await TrialApplication.create({
        trialId: trial._id,
        userId: req.user._id,
        status: 'applied',
      });
    } catch (err) {
      // Roll back slot increment on duplicate-key race
      await Trial.updateOne({ _id: trial._id }, { $inc: { appliedCount: -1 } });
      throw err;
    }

    return ok(res, {
      id: String(reserved._id),
      title: reserved.title,
      sportId: String(reserved.sportId?._id || reserved.sportId),
      sport: reserved.sportId?.name || 'Cricket',
      date: reserved.date,
      venue: reserved.venue,
      capacity: reserved.capacity,
      appliedCount: reserved.appliedCount,
      slotsLeft: Math.max(0, reserved.capacity - reserved.appliedCount),
      applied: true,
    });
  })
);

router.get(
  '/trials/feedback/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const scores = await TrialScore.find({ userId: req.user._id })
      .populate('trialId', 'title')
      .populate('sportId', 'name')
      .populate('coachId', 'name')
      .sort({ createdAt: -1 })
      .lean();

    return ok(
      res,
      scores.map((s) => ({
        id: String(s._id),
        trialTitle: s.trialId?.title || 'Trial Evaluation',
        sport: s.sportId?.name || 'Cricket',
        coachName: s.coachId?.name || 'Coach',
        scores: s.criteria,
        criteria: DEFAULT_TRIAL_CRITERIA,
        totalScore: s.score,
        cutoff: 75,
        status: s.shortlisted ? 'selected' : 'not selected',
        feedback: s.feedback,
        shortlisted: s.shortlisted,
        evaluatedAt: s.createdAt,
      }))
    );
  })
);

router.get(
  '/trials/:id/candidates',
  authenticate,
  requireRole('coach', 'coordinator', 'admin'),
  asyncHandler(async (req, res) => {
    const trial = await Trial.findById(req.params.id).populate('sportId', 'name');
    if (!trial) throw new AppError('NOT_FOUND', 'Trial not found.', 404);

    if (req.user.role === 'coach' && trial.sportId?.name && !req.user.sports.includes(trial.sportId.name)) {
      throw new AppError('FORBIDDEN', `Coach is not assigned to ${trial.sportId.name}.`, 403);
    }

    const [apps, scores, regs] = await Promise.all([
      TrialApplication.find({ trialId: trial._id }).populate('userId', 'name department year').lean(),
      TrialScore.find({ trialId: trial._id }).lean(),
      Registration.find({ sportId: trial.sportId._id }).lean(),
    ]);

    const regPosByUser = new Map(regs.map((r) => [String(r.userId), r.position]));
    const scoreByUser = new Map(scores.map((s) => [String(s.userId), s]));

    return ok(
      res,
      apps
        .filter((a) => a.userId)
        .map((a) => {
          const uid = String(a.userId._id);
          const sc = scoreByUser.get(uid);
          return {
            id: uid,
            name: a.userId.name,
            department: a.userId.department,
            position: regPosByUser.get(uid) || 'All-Rounder',
            status: a.status,
            evaluated: Boolean(sc),
            latestScore: sc?.score ?? null,
          };
        })
    );
  })
);

const evalSchema = z.object({
  scores: z.object({
    batting: z.coerce.number().min(0).max(25),
    bowling: z.coerce.number().min(0).max(25),
    fielding: z.coerce.number().min(0).max(25),
    fitness: z.coerce.number().min(0).max(25),
  }),
  feedback: z.string().trim().min(2, 'Written feedback is required.'),
  shortlisted: z.boolean().optional().default(false),
});

async function handleRecordEvaluation(req, res) {
  const trialId = req.params.id;
  const candidateId = req.params.candidateId || req.body.userId;

  const trial = await Trial.findById(trialId).populate('sportId', 'name');
  if (!trial) throw new AppError('NOT_FOUND', 'Trial not found.', 404);

  if (req.user.role === 'coach' && trial.sportId?.name && !req.user.sports.includes(trial.sportId.name)) {
    throw new AppError('FORBIDDEN', `You can only evaluate trials for your assigned sport(s).`, 403);
  }

  const candidate = await User.findById(candidateId);
  if (!candidate) throw new AppError('NOT_FOUND', 'Candidate not found.', 404);

  const { scores, feedback, shortlisted } = req.body;
  const totalScore = scores.batting + scores.bowling + scores.fielding + scores.fitness;

  const record = await TrialScore.create({
    userId: candidate._id,
    trialId: trial._id,
    sportId: trial.sportId._id,
    criteria: scores,
    score: totalScore,
    coachId: req.user._id,
    feedback,
    shortlisted: shortlisted || totalScore >= 75,
  });

  await TrialApplication.findOneAndUpdate(
    { trialId: trial._id, userId: candidate._id },
    { status: record.shortlisted ? 'shortlisted' : 'applied' },
    { upsert: true }
  );

  await logAudit({
    actor: req.user,
    action: 'RECORDED_TRIAL_SCORE',
    entity: 'TrialScore',
    entityId: record._id,
    target: `${candidate.name} (${totalScore}/100) in ${trial.title}`,
    after: { criteria: scores, score: totalScore, shortlisted: record.shortlisted },
  });

  await sendNotifications({
    recipientIds: [candidate._id],
    type: 'trial',
    title: 'Trial Evaluation Published',
    body: `${req.user.name} scored your ${trial.title} performance: ${totalScore}/100. ${feedback}`,
    eventId: `trial:${trial._id}:score:${record._id}`,
  });

  return ok(
    res,
    {
      id: String(record._id),
      trialTitle: trial.title,
      coachName: req.user.name,
      scores: record.criteria,
      totalScore: record.score,
      feedback: record.feedback,
      shortlisted: record.shortlisted,
      evaluatedAt: record.createdAt,
    },
    201
  );
}

router.post(
  '/trials/:id/evaluations/:candidateId',
  authenticate,
  requireRole('coach', 'admin'),
  validate(evalSchema),
  asyncHandler(handleRecordEvaluation)
);

router.post(
  '/trials/:id/scores',
  authenticate,
  requireRole('coach', 'admin'),
  validate(evalSchema.extend({ userId: z.string().min(1) })),
  asyncHandler(handleRecordEvaluation)
);

router.get(
  '/players/:id/evaluation',
  authenticate,
  asyncHandler(async (req, res) => {
    const targetId = req.params.id === 'me' ? String(req.user._id) : req.params.id;
    if (req.user.role === 'student' && String(req.user._id) !== targetId) {
      throw new AppError('FORBIDDEN', 'Students can only inspect their own evaluation breakdown.', 403);
    }

    const [player, matchStats, fitnessTests, disciplineRecords, trialScores, selections, reg, cricketSport] =
      await Promise.all([
        User.findById(targetId),
        MatchStat.find({ userId: targetId }).lean(),
        FitnessTest.find({ userId: targetId }).sort({ date: -1 }).lean(),
        DisciplineRecord.find({ userId: targetId }).sort({ date: -1 }).lean(),
        TrialScore.find({ userId: targetId }).populate('trialId', 'title').populate('coachId', 'name').sort({ createdAt: -1 }).lean(),
        Selection.find({ userId: targetId }).populate('teamId', 'name').populate('decidedBy', 'name').sort({ createdAt: -1 }).lean(),
        Registration.findOne({ userId: targetId }).sort({ createdAt: -1 }).lean(),
        Sport.findOne({ name: 'Cricket' }).lean(),
      ]);

    if (!player) throw new AppError('NOT_FOUND', 'Player not found.', 404);

    const agg = matchStats.reduce(
      (acc, m) => {
        acc.matches += 1;
        acc.runs += m.runs || 0;
        acc.ballsFaced += m.ballsFaced || 0;
        if (m.isOut) acc.dismissals += 1;
        acc.ballsBowled += m.ballsBowled || 0;
        acc.runsConceded += m.runsConceded || 0;
        acc.wickets += m.wickets || 0;
        acc.catches += m.catches || 0;
        acc.runOuts += m.runOuts || 0;
        acc.stumpings += m.stumpings || 0;
        acc.inningsRuns.push(m.runs || 0);
        return acc;
      },
      { matches: 0, runs: 0, ballsFaced: 0, dismissals: 0, ballsBowled: 0, runsConceded: 0, wickets: 0, catches: 0, runOuts: 0, stumpings: 0, inningsRuns: [] }
    );

    const fitnessScore = fitnessTests[0]?.score;
    const penalty = disciplineRecords.reduce((s, d) => s + (d.pointsPenalty || 0), 0);
    const weights = cricketSport?.scoringWeights || DEFAULT_CRICKET_WEIGHTS;

    const evaluation = evaluatePlayer(
      {
        id: String(player._id),
        name: player.name,
        role: reg?.position || 'Batsman',
        fitnessScore,
        registeredAt: reg?.registeredAt || player.createdAt,
        stats: matchStats.length > 0 ? { ...agg, fitnessScore, disciplinePenalty: penalty } : { fitnessScore, disciplinePenalty: penalty },
      },
      weights
    );

    return ok(res, {
      player: player.toJSON(),
      weights,
      evaluation,
      trialScores: trialScores.map((s) => ({
        id: String(s._id),
        trialTitle: s.trialId?.title || 'Trial',
        coachName: s.coachId?.name || 'Coach',
        criteria: s.criteria,
        score: s.score,
        feedback: s.feedback,
        shortlisted: s.shortlisted,
        createdAt: s.createdAt,
      })),
      selectionHistory: selections.map((sel) => ({
        id: String(sel._id),
        teamName: sel.teamId?.name || 'Team',
        version: sel.version,
        status: sel.status,
        role: sel.role,
        decidedBy: sel.decidedBy?.name || 'Coach',
        reason: sel.reason,
        createdAt: sel.createdAt,
      })),
    });
  })
);

export default router;
