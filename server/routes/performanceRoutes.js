import express from 'express';
import { z } from 'zod';
import { authenticate, optionalAuth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import { Fixture } from '../models/Fixture.js';
import { DisciplineRecord, FitnessTest, MatchStat } from '../models/Performance.js';
import { Sport } from '../models/Sport.js';
import { Tournament } from '../models/Tournament.js';
import { User } from '../models/User.js';
import { logAudit } from '../services/auditService.js';
import { computePlayerOfTournament, PLAYER_OF_TOURNAMENT_FORMULA } from '../services/cricketScoringService.js';
import { buildPlayerAggregates } from '../services/statsAggregationService.js';
import { AppError, ok } from '../utils/response.js';

const router = express.Router();

router.post(
  '/matches/:fixtureId/stats',
  authenticate,
  requireRole('coach', 'coordinator', 'admin'),
  validate(
    z.object({
      userId: z.string().min(1),
      teamId: z.string().min(1),
      runs: z.coerce.number().int().min(0).default(0),
      ballsFaced: z.coerce.number().int().min(0).default(0),
      fours: z.coerce.number().int().min(0).default(0),
      sixes: z.coerce.number().int().min(0).default(0),
      isOut: z.boolean().optional().default(false),
      ballsBowled: z.coerce.number().int().min(0).default(0),
      runsConceded: z.coerce.number().int().min(0).default(0),
      wickets: z.coerce.number().int().min(0).max(10).default(0),
      catches: z.coerce.number().int().min(0).default(0),
      runOuts: z.coerce.number().int().min(0).default(0),
      stumpings: z.coerce.number().int().min(0).default(0),
      maidens: z.coerce.number().int().min(0).default(0),
    })
  ),
  asyncHandler(async (req, res) => {
    const fixture = await Fixture.findById(req.params.fixtureId);
    if (!fixture) throw new AppError('NOT_FOUND', 'Fixture not found.', 404);

    const tournament = await Tournament.findById(fixture.tournamentId);
    if (!tournament) throw new AppError('NOT_FOUND', 'Tournament not found.', 404);

    const maxBalls = (tournament.oversPerMatch || 20) * 6;
    if (req.body.ballsBowled > maxBalls) {
      throw new AppError('INVALID_STATS', `Balls bowled (${req.body.ballsBowled}) cannot exceed ${maxBalls}.`, 400);
    }

    const stat = await MatchStat.findOneAndUpdate(
      { fixtureId: fixture._id, userId: req.body.userId },
      {
        $set: {
          ...req.body,
          fixtureId: fixture._id,
          tournamentId: tournament._id,
          sportId: tournament.sportId,
        },
      },
      { upsert: true, new: true }
    );

    await logAudit({
      actor: req.user,
      action: 'RECORDED_MATCH_STATS',
      entity: 'MatchStat',
      entityId: stat._id,
      target: `Fixture ${fixture._id} / Player ${req.body.userId}`,
      after: req.body,
    });

    return ok(res, stat.toJSON(), 201);
  })
);

router.post(
  '/fitness-tests',
  authenticate,
  requireRole('coach', 'coordinator', 'admin'),
  validate(
    z.object({
      userId: z.string().min(1),
      testType: z.string().trim().min(2),
      value: z.coerce.number(),
      score: z.coerce.number().min(0).max(100),
      date: z.string().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.body.userId);
    if (!user) throw new AppError('NOT_FOUND', 'Player not found.', 404);

    const test = await FitnessTest.create({
      userId: user._id,
      testType: req.body.testType,
      value: req.body.value,
      score: req.body.score,
      recordedBy: req.user._id,
      date: req.body.date ? new Date(req.body.date) : new Date(),
    });

    await logAudit({
      actor: req.user,
      action: 'RECORDED_FITNESS_TEST',
      entity: 'FitnessTest',
      entityId: test._id,
      target: `${user.name} (${test.testType}: ${test.score})`,
    });

    return ok(res, test.toJSON(), 201);
  })
);

router.post(
  '/discipline-records',
  authenticate,
  requireRole('coach', 'coordinator', 'admin'),
  validate(
    z.object({
      userId: z.string().min(1),
      type: z.enum(['warning', 'late_arrival', 'foul', 'card', 'commendation']),
      notes: z.string().trim().min(2),
      pointsPenalty: z.coerce.number().min(0).max(100).default(0),
    })
  ),
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.body.userId);
    if (!user) throw new AppError('NOT_FOUND', 'Player not found.', 404);

    const record = await DisciplineRecord.create({
      userId: user._id,
      type: req.body.type,
      notes: req.body.notes,
      pointsPenalty: req.body.pointsPenalty,
      recordedBy: req.user._id,
    });

    await logAudit({
      actor: req.user,
      action: 'RECORDED_DISCIPLINE_ENTRY',
      entity: 'DisciplineRecord',
      entityId: record._id,
      target: `${user.name} (${record.type})`,
      after: req.body,
    });

    return ok(res, record.toJSON(), 201);
  })
);

async function handleLeaderboard(req, res) {
  const scope = String(req.query.scope || 'all-time').toLowerCase();
  const sportQuery = String(req.query.sport || 'all').trim();
  const tournamentId = req.query.tournamentId || null;

  let sportId = null;
  if (scope === 'sport' && sportQuery && sportQuery.toLowerCase() !== 'all') {
    const sp = await Sport.findOne({ name: new RegExp(`^${sportQuery}$`, 'i') }).lean();
    if (sp) sportId = sp._id;
  }

  let activeTournamentId = tournamentId;
  if (scope === 'tournament' && !activeTournamentId) {
    const currentT = await Tournament.findOne({ status: { $in: ['live', 'upcoming', 'completed'] } })
      .sort({ startDate: -1 })
      .lean();
    if (currentT) activeTournamentId = currentT._id;
  }

  const players = await buildPlayerAggregates({
    sportId,
    tournamentId: activeTournamentId,
  });

  const potRanked = computePlayerOfTournament(
    players.map((p) => ({
      ...p,
      matchWinningPerformances: Math.floor((p.runs || 0) / 120) + Math.floor((p.wickets || 0) / 4),
    }))
  );
  const potMap = new Map(potRanked.map((p) => [p.id, p.potScore]));

  const rows = players
    .map((p) => ({
      id: p.id,
      name: p.name,
      role: p.role,
      sport: p.sport,
      matches: p.matches,
      runs: p.runs,
      wickets: p.wickets,
      batting: p.batting,
      bowling: p.bowling,
      fielding: p.fielding,
      overall: p.overall,
      potScore: potMap.get(p.id) || 0,
      provisional: p.provisional,
    }))
    .sort((a, b) => b.overall - a.overall);

  if (req.query.includeMeta === 'true') {
    return ok(res, {
      rows,
      playerOfTournament: potRanked[0] || null,
      formula: PLAYER_OF_TOURNAMENT_FORMULA,
    });
  }

  return ok(res, rows);
}

router.get('/leaderboard', optionalAuth, asyncHandler(handleLeaderboard));
router.get('/leaderboards', optionalAuth, asyncHandler(handleLeaderboard));

export default router;
