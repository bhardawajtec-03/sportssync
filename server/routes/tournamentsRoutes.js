import express from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { authenticate, optionalAuth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import { Ground } from '../models/Facility.js';
import { Fixture, PointsTable } from '../models/Fixture.js';
import { MatchStat } from '../models/Performance.js';
import { Sport } from '../models/Sport.js';
import { Team, TeamPlayer } from '../models/Team.js';
import { Tournament } from '../models/Tournament.js';
import { User } from '../models/User.js';
import { logAudit } from '../services/auditService.js';
import { sendNotifications, scheduleDebouncedNotification } from '../services/notificationService.js';
import { calculatePointsAndNRR, oversToBalls } from '../services/nrrService.js';
import { generateTournamentSchedule } from '../services/schedulerService.js';
import { AppError, ok } from '../utils/response.js';

const router = express.Router();

function serializeFixture(fx) {
  const start = new Date(fx.startsAt);
  return {
    id: String(fx._id),
    tournamentId: String(fx.tournamentId),
    teamAId: String(fx.teamAId?._id || fx.teamAId),
    teamBId: String(fx.teamBId?._id || fx.teamBId),
    teamA: fx.teamAId?.name || 'Team A',
    teamB: fx.teamBId?.name || 'Team B',
    group: fx.groupName,
    groundId: String(fx.groundId?._id || fx.groundId),
    ground: fx.groundId?.name || 'Main Ground',
    date: start.toISOString().slice(0, 10),
    time: start.toISOString().slice(11, 16),
    startsAt: fx.startsAt,
    endsAt: fx.endsAt,
    status: fx.status,
    scorecard: fx.scorecard?.summary ? fx.scorecard : null,
  };
}

async function buildTournamentDetail(tournamentId) {
  const t = await Tournament.findById(tournamentId).populate('sportId', 'name').lean();
  if (!t) return null;

  const [fixtures, pointsRows, teams] = await Promise.all([
    Fixture.find({ tournamentId: t._id })
      .populate('teamAId', 'name')
      .populate('teamBId', 'name')
      .populate('groundId', 'name')
      .sort({ startsAt: 1 })
      .lean(),
    PointsTable.find({ tournamentId: t._id }).populate('teamId', 'name').sort({ points: -1, nrr: -1 }).lean(),
    Team.find({ tournamentId: t._id }).lean(),
  ]);

  const pointsTable =
    pointsRows.length > 0
      ? pointsRows.map((row) => ({
          teamId: String(row.teamId?._id || row.teamId),
          team: row.teamId?.name || 'Team',
          played: row.played,
          won: row.won,
          lost: row.lost,
          tied: row.tied,
          noResult: row.noResult,
          points: row.points,
          nrr: row.nrr,
        }))
      : teams.map((tm) => ({
          teamId: String(tm._id),
          team: tm.name,
          played: 0,
          won: 0,
          lost: 0,
          tied: 0,
          noResult: 0,
          points: 0,
          nrr: 0,
        }));

  return {
    id: String(t._id),
    name: t.name,
    sport: t.sportId?.name || 'Cricket',
    sportId: String(t.sportId?._id || t.sportId),
    format: t.format,
    startDate: t.startDate,
    endDate: t.endDate,
    venue: t.venue,
    teamsCount: teams.length || t.teamsCount,
    oversPerMatch: t.oversPerMatch,
    status: t.status,
    rules: t.rules?.length
      ? t.rules
      : [
          `${t.oversPerMatch} overs per innings; official ICC NRR rules (all-out innings counts as full ${t.oversPerMatch} overs).`,
          'Points: Win = 2, Tie / No Result = 1, Loss = 0.',
          'Squad rules: 11 Playing XI + up to 4 substitutes, 1 Captain & 1 Vice-Captain.',
        ],
    fixtures: fixtures.map(serializeFixture),
    pointsTable,
  };
}

router.get(
  '/tournaments',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const filter = {};
    const status = String(req.query.status || '').trim().toLowerCase();
    if (status && status !== 'all') {
      filter.status = status;
    } else if (!req.user || req.user.role === 'student') {
      filter.status = { $ne: 'draft' };
    }

    const q = String(req.query.q || '').trim();
    if (q) {
      filter.name = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    }

    const list = await Tournament.find(filter).populate('sportId', 'name').sort({ startDate: 1 }).lean();
    return ok(
      res,
      list.map((t) => ({
        id: String(t._id),
        name: t.name,
        sport: t.sportId?.name || 'Cricket',
        format: t.format,
        startDate: t.startDate,
        endDate: t.endDate,
        venue: t.venue,
        teamsCount: t.teamsCount,
        oversPerMatch: t.oversPerMatch,
        status: t.status,
      }))
    );
  })
);

router.get(
  '/tournaments/:id',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const detail = await buildTournamentDetail(req.params.id);
    if (!detail) throw new AppError('NOT_FOUND', 'Tournament not found.', 404);
    return ok(res, detail);
  })
);

router.post(
  '/tournaments',
  authenticate,
  requireRole('coordinator', 'admin'),
  validate(
    z.object({
      name: z.string().trim().min(3),
      sport: z.string().trim().optional().default('Cricket'),
      format: z.enum(['round-robin', 'group-knockout']).optional().default('group-knockout'),
      startDate: z.string().min(8),
      endDate: z.string().min(8),
      venue: z.string().trim().optional().default('Main Oval Ground'),
      teamsCount: z.coerce.number().int().min(2).max(32).optional().default(4),
      oversPerMatch: z.coerce.number().int().min(1).max(50).optional().default(20),
      matchDurationMinutes: z.coerce.number().int().min(15).max(480).optional().default(180),
      minRestMinutes: z.coerce.number().int().min(0).max(1440).optional().default(120),
      blackoutDates: z.array(z.string()).optional().default([]),
      status: z.enum(['draft', 'upcoming', 'live']).optional().default('upcoming'),
    })
  ),
  asyncHandler(async (req, res) => {
    const sport = await Sport.findOne({ name: new RegExp(`^${req.body.sport}$`, 'i') });
    if (!sport) throw new AppError('NOT_FOUND', `Sport "${req.body.sport}" not found.`, 404);

    if (req.body.endDate < req.body.startDate) {
      throw new AppError('INVALID_DATES', 'End date must be on or after start date.', 400);
    }

    const tournament = await Tournament.create({
      sportId: sport._id,
      name: req.body.name,
      format: req.body.format,
      startDate: req.body.startDate,
      endDate: req.body.endDate,
      venue: req.body.venue,
      teamsCount: req.body.teamsCount,
      oversPerMatch: req.body.oversPerMatch,
      matchDurationMinutes: req.body.matchDurationMinutes,
      minRestMinutes: req.body.minRestMinutes,
      blackoutDates: req.body.blackoutDates,
      status: req.body.status,
      createdBy: req.user._id,
    });

    await logAudit({
      actor: req.user,
      action: 'CREATED_TOURNAMENT',
      entity: 'Tournament',
      entityId: tournament._id,
      target: tournament.name,
    });

    return ok(
      res,
      {
        id: String(tournament._id),
        name: tournament.name,
        sport: sport.name,
        format: tournament.format,
        startDate: tournament.startDate,
        endDate: tournament.endDate,
        venue: tournament.venue,
        teamsCount: tournament.teamsCount,
        oversPerMatch: tournament.oversPerMatch,
        status: tournament.status,
      },
      201
    );
  })
);

router.patch(
  '/tournaments/:id',
  authenticate,
  requireRole('coordinator', 'admin'),
  validate(
    z.object({
      name: z.string().trim().min(3).optional(),
      status: z.enum(['draft', 'upcoming', 'live', 'completed', 'cancelled']).optional(),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      venue: z.string().trim().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const tournament = await Tournament.findById(req.params.id);
    if (!tournament) throw new AppError('NOT_FOUND', 'Tournament not found.', 404);

    const before = { status: tournament.status, name: tournament.name };
    Object.assign(tournament, req.body);
    await tournament.save();

    await logAudit({
      actor: req.user,
      action: req.body.status === 'cancelled' ? 'CANCELLED_TOURNAMENT' : 'UPDATED_TOURNAMENT',
      entity: 'Tournament',
      entityId: tournament._id,
      target: tournament.name,
      before,
      after: req.body,
    });

    if (req.body.status === 'cancelled') {
      const teams = await Team.find({ tournamentId: tournament._id }).select('_id');
      const teamIds = teams.map((t) => t._id);
      const teamPlayers = await TeamPlayer.find({ teamId: { $in: teamIds } }).select('userId');
      const recipients = teamPlayers.map((tp) => tp.userId);
      await sendNotifications({
        recipientIds: recipients,
        type: 'tournament',
        title: `Tournament Cancelled: ${tournament.name}`,
        body: `${tournament.name} has been cancelled by ${req.user.name}.`,
        eventId: `tournament:${tournament._id}:cancelled`,
        tournamentId: String(tournament._id),
      });
    }

    const detail = await buildTournamentDetail(tournament._id);
    return ok(res, detail);
  })
);

router.post(
  '/tournaments/:id/teams',
  authenticate,
  requireRole('coordinator', 'admin'),
  validate(
    z.object({
      name: z.string().trim().min(2),
      groupName: z.string().trim().optional().default('Group A'),
      coachId: z.string().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const tournament = await Tournament.findById(req.params.id);
    if (!tournament) throw new AppError('NOT_FOUND', 'Tournament not found.', 404);

    const team = await Team.create({
      tournamentId: tournament._id,
      sportId: tournament.sportId,
      name: req.body.name,
      groupName: req.body.groupName,
      coachId: req.body.coachId || null,
    });

    await PointsTable.create({
      tournamentId: tournament._id,
      teamId: team._id,
    });

    return ok(res, team.toJSON(), 201);
  })
);

async function handleGenerateSchedule(req, res) {
  const tournament = await Tournament.findById(req.params.id);
  if (!tournament) throw new AppError('NOT_FOUND', 'Tournament not found.', 404);

  let teams = await Team.find({ tournamentId: tournament._id });
  // Auto-provision default teams up to teamsCount if tournament has fewer than 2 teams
  if (teams.length < 2) {
    const defaults = ['CSE Strikers', 'Mech Titans', 'ECE Mavericks', 'Civil Spartans', 'IT Royals', 'Bio Falcons'];
    const needed = Math.max(2, Math.min(tournament.teamsCount || 4, 6));
    for (let i = teams.length; i < needed; i += 1) {
      const groupName = tournament.format === 'round-robin' ? 'League Stage' : i % 2 === 0 ? 'Group A' : 'Group B';
      const created = await Team.create({
        tournamentId: tournament._id,
        sportId: tournament.sportId,
        name: defaults[i] || `${tournament.name.split(' ')[0]} Team ${i + 1}`,
        groupName,
      });
      await PointsTable.updateOne(
        { tournamentId: tournament._id, teamId: created._id },
        { $setOnInsert: { tournamentId: tournament._id, teamId: created._id } },
        { upsert: true }
      );
      teams.push(created);
    }
  }

  const grounds = await Ground.find({ isActive: true, type: { $in: ['Ground', 'Court'] } });
  const plan = generateTournamentSchedule({
    teams,
    grounds,
    format: tournament.format,
    startDate: req.body?.startDate || tournament.startDate,
    endDate: req.body?.endDate || tournament.endDate,
    dailyWindowStart: req.body?.dailyWindowStart || tournament.dailyWindowStart,
    dailyWindowEnd: req.body?.dailyWindowEnd || tournament.dailyWindowEnd,
    matchDurationMinutes: req.body?.matchDurationMinutes || tournament.matchDurationMinutes,
    minRestMinutes: req.body?.minRestMinutes ?? tournament.minRestMinutes,
    blackoutDates: req.body?.blackoutDates || tournament.blackoutDates,
  });

  if (!plan.success) {
    throw new AppError(plan.constraint || 'SCHEDULE_IMPOSSIBLE', plan.message, 400);
  }

  // Replace scheduled unplayed fixtures for this tournament cleanly
  await Fixture.deleteMany({ tournamentId: tournament._id, status: 'scheduled' });
  const existingPairs = new Set(
    (await Fixture.find({ tournamentId: tournament._id }).lean()).map(
      (f) => [String(f.teamAId), String(f.teamBId)].sort().join(':') + `:${f.groupName}`
    )
  );

  const docsToInsert = plan.fixtures
    .filter((f) => !existingPairs.has([f.teamAId, f.teamBId].sort().join(':') + `:${f.groupName}`))
    .map((f) => ({
      tournamentId: tournament._id,
      teamAId: f.teamAId,
      teamBId: f.teamBId,
      groupName: f.groupName,
      groundId: f.groundId,
      startsAt: f.startsAt,
      endsAt: f.endsAt,
      status: 'scheduled',
    }));

  if (docsToInsert.length > 0) {
    await Fixture.insertMany(docsToInsert);
  }

  await logAudit({
    actor: req.user,
    action: 'GENERATED_SCHEDULE',
    entity: 'Tournament',
    entityId: tournament._id,
    target: `${tournament.name} (${docsToInsert.length} fixtures)`,
  });

  const teamPlayers = await TeamPlayer.find({ teamId: { $in: teams.map((t) => t._id) } }).select('userId');
  await sendNotifications({
    recipientIds: teamPlayers.map((tp) => tp.userId),
    type: 'match',
    title: `Schedule Published: ${tournament.name}`,
    body: `${docsToInsert.length} conflict-free fixtures have been generated.`,
    eventId: `tournament:${tournament._id}:schedule:${Date.now()}`,
    tournamentId: String(tournament._id),
  });

  const detail = await buildTournamentDetail(tournament._id);
  return ok(res, detail);
}

router.post('/tournaments/:id/generate-schedule', authenticate, requireRole('coordinator', 'admin'), asyncHandler(handleGenerateSchedule));
router.post('/tournaments/:id/schedule/generate', authenticate, requireRole('coordinator', 'admin'), asyncHandler(handleGenerateSchedule));

async function handleUpdateFixture(req, res) {
  const fixtureId = req.params.fixtureId || req.params.id;
  const fixture = await Fixture.findById(fixtureId).populate('teamAId teamBId groundId');
  if (!fixture) throw new AppError('NOT_FOUND', 'Fixture not found.', 404);

  const before = {
    startsAt: fixture.startsAt,
    endsAt: fixture.endsAt,
    groundId: String(fixture.groundId?._id || fixture.groundId),
    status: fixture.status,
  };

  let nextGroundId = fixture.groundId?._id || fixture.groundId;
  if (req.body.ground) {
    const g = await Ground.findOne({ name: new RegExp(`^${req.body.ground}$`, 'i') });
    if (!g) throw new AppError('NOT_FOUND', `Ground "${req.body.ground}" not found.`, 404);
    nextGroundId = g._id;
  } else if (req.body.groundId) {
    nextGroundId = req.body.groundId;
  }

  let nextStart = new Date(fixture.startsAt);
  let nextEnd = new Date(fixture.endsAt);
  const durationMs = Math.max(30 * 60 * 1000, nextEnd.getTime() - nextStart.getTime());

  if (req.body.startsAt) {
    nextStart = new Date(req.body.startsAt);
    nextEnd = req.body.endsAt ? new Date(req.body.endsAt) : new Date(nextStart.getTime() + durationMs);
  } else if (req.body.date || req.body.time) {
    const dateStr = req.body.date || nextStart.toISOString().slice(0, 10);
    const timeStr = req.body.time || nextStart.toISOString().slice(11, 16);
    nextStart = new Date(`${dateStr}T${timeStr}:00.000Z`);
    nextEnd = new Date(nextStart.getTime() + durationMs);
  }

  // Server-side overlap validation (ground & team conflicts)
  const overlap = await Fixture.findOne({
    _id: { $ne: fixture._id },
    status: { $nin: ['cancelled'] },
    startsAt: { $lt: nextEnd },
    endsAt: { $gt: nextStart },
    $or: [
      { groundId: nextGroundId },
      { teamAId: { $in: [fixture.teamAId._id, fixture.teamBId._id] } },
      { teamBId: { $in: [fixture.teamAId._id, fixture.teamBId._id] } },
    ],
  }).populate('teamAId teamBId groundId');

  if (overlap) {
    throw new AppError(
      'FIXTURE_CONFLICT',
      `Schedule conflict with ${overlap.teamAId?.name} vs ${overlap.teamBId?.name} at ${overlap.groundId?.name}.`,
      409
    );
  }

  fixture.groundId = nextGroundId;
  fixture.startsAt = nextStart;
  fixture.endsAt = nextEnd;
  if (req.body.status) fixture.status = req.body.status;
  await fixture.save();

  const updated = await Fixture.findById(fixture._id).populate('teamAId teamBId groundId').lean();

  await logAudit({
    actor: req.user,
    action: 'UPDATED_FIXTURE',
    entity: 'Fixture',
    entityId: fixture._id,
    target: `${updated.teamAId?.name} vs ${updated.teamBId?.name}`,
    before,
    after: { startsAt: updated.startsAt, ground: updated.groundId?.name, status: updated.status },
  });

  // Debounced 5s schedule-edit notification
  const versionStamp = Date.now();
  scheduleDebouncedNotification(
    `fixture:${fixture._id}`,
    async () => {
      const players = await TeamPlayer.find({
        teamId: { $in: [fixture.teamAId._id, fixture.teamBId._id] },
      }).select('userId');
      const admins = await User.find({ role: { $in: ['coordinator', 'admin'] } }).select('_id');
      return {
        recipientIds: [...players.map((p) => p.userId), ...admins.map((a) => a._id)],
        type: 'match',
        title: `Match Updated: ${updated.teamAId?.name} vs ${updated.teamBId?.name}`,
        body: `Status: ${updated.status} · ${new Date(updated.startsAt).toISOString().slice(0, 10)} at ${updated.groundId?.name}`,
        eventId: `match:${fixture._id}:updated:${versionStamp}`,
        tournamentId: String(fixture.tournamentId),
      };
    },
    process.env.NODE_ENV === 'test' ? 50 : 5000
  );

  return ok(res, serializeFixture(updated));
}

router.patch('/tournaments/:tournamentId/fixtures/:fixtureId', authenticate, requireRole('coordinator', 'admin'), asyncHandler(handleUpdateFixture));
router.patch('/fixtures/:id', authenticate, requireRole('coordinator', 'admin'), asyncHandler(handleUpdateFixture));

const resultSchema = z.object({
  status: z.enum(['completed', 'no result', 'rain-affected', 'cancelled']).optional().default('completed'),
  teamARuns: z.coerce.number().int().min(0).default(0),
  teamAOversFaced: z.union([z.number(), z.string()]).default('20.0'),
  teamAWicketsLost: z.coerce.number().int().min(0).max(10).default(0),
  teamAAllOut: z.boolean().optional().default(false),
  teamBRuns: z.coerce.number().int().min(0).default(0),
  teamBOversFaced: z.union([z.number(), z.string()]).default('20.0'),
  teamBWicketsLost: z.coerce.number().int().min(0).max(10).default(0),
  teamBAllOut: z.boolean().optional().default(false),
  allottedOvers: z.coerce.number().int().min(1).max(50).optional().default(20),
  isTie: z.boolean().optional().default(false),
  summary: z.string().trim().optional(),
  playerStats: z
    .array(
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
    )
    .optional()
    .default([]),
});

async function handleEnterResult(req, res) {
  const fixtureId = req.params.fixtureId || req.params.id;
  const fixture = await Fixture.findById(fixtureId).populate('teamAId teamBId');
  if (!fixture) throw new AppError('NOT_FOUND', 'Fixture not found.', 404);

  const tournament = await Tournament.findById(fixture.tournamentId);
  if (!tournament) throw new AppError('NOT_FOUND', 'Tournament not found.', 404);

  const payload = req.body;
  if (payload.status === 'completed' && new Date() < new Date(fixture.endsAt)) {
    throw new AppError(
      'MATCH_NOT_FINISHED',
      `Match result cannot be entered before the scheduled match end time (${new Date(fixture.endsAt).toISOString()}).`,
      400
    );
  }

  const teamABallsFaced = oversToBalls(payload.teamAOversFaced);
  const teamBBallsFaced = oversToBalls(payload.teamBOversFaced);
  const maxBalls = (payload.allottedOvers || tournament.oversPerMatch || 20) * 6;
  if (teamABallsFaced > maxBalls || teamBBallsFaced > maxBalls) {
    throw new AppError('INVALID_OVERS', `Overs faced cannot exceed ${payload.allottedOvers} allotted overs.`, 400);
  }

  let winnerTeamId = null;
  let isTie = payload.isTie;
  const isNoResult = payload.status === 'no result' || payload.status === 'cancelled';

  if (!isNoResult && !isTie) {
    if (payload.teamARuns > payload.teamBRuns) winnerTeamId = fixture.teamAId._id;
    else if (payload.teamBRuns > payload.teamARuns) winnerTeamId = fixture.teamBId._id;
    else isTie = true;
  }

  const autoSummary = isNoResult
    ? `${fixture.teamAId.name} vs ${fixture.teamBId.name} — Match ${payload.status}. Points shared.`
    : isTie
      ? `Match tied (${payload.teamARuns} - ${payload.teamBRuns}).`
      : winnerTeamId && String(winnerTeamId) === String(fixture.teamAId._id)
        ? `${fixture.teamAId.name} won by ${payload.teamARuns - payload.teamBRuns} runs`
        : `${fixture.teamBId.name} won (${payload.teamBRuns} vs ${payload.teamARuns})`;

  const beforeScorecard = fixture.scorecard;

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      fixture.status = payload.status;
      fixture.scorecard = {
        summary: payload.summary || autoSummary,
        topBatters: [],
        topBowlers: [],
        teamARuns: payload.teamARuns,
        teamABallsFaced,
        teamAWicketsLost: payload.teamAWicketsLost,
        teamAAllOut: payload.teamAAllOut || payload.teamAWicketsLost >= 10,
        teamBRuns: payload.teamBRuns,
        teamBBallsFaced,
        teamBWicketsLost: payload.teamBWicketsLost,
        teamBAllOut: payload.teamBAllOut || payload.teamBWicketsLost >= 10,
        allottedOvers: payload.allottedOvers || tournament.oversPerMatch || 20,
        winnerTeamId,
        isTie,
        isNoResult,
      };
      await fixture.save({ session });

      if (payload.playerStats.length > 0) {
        for (const ps of payload.playerStats) {
          await MatchStat.findOneAndUpdate(
            { fixtureId: fixture._id, userId: ps.userId },
            {
              $set: {
                ...ps,
                fixtureId: fixture._id,
                tournamentId: tournament._id,
                sportId: tournament.sportId,
              },
            },
            { upsert: true, session }
          );
        }
      }

      const [teams, allFixtures] = await Promise.all([
        Team.find({ tournamentId: tournament._id }).session(session).lean(),
        Fixture.find({ tournamentId: tournament._id }).session(session).lean(),
      ]);

      const updatedRows = calculatePointsAndNRR(teams, allFixtures, tournament.oversPerMatch);
      for (const row of updatedRows) {
        await PointsTable.findOneAndUpdate(
          { tournamentId: tournament._id, teamId: row.teamId },
          { $set: row },
          { upsert: true, session }
        );
      }

      await logAudit(
        {
          actor: req.user,
          action: beforeScorecard?.summary ? 'EDITED_MATCH_RESULT' : 'ENTERED_MATCH_RESULT',
          entity: 'Fixture',
          entityId: fixture._id,
          target: `${fixture.teamAId.name} vs ${fixture.teamBId.name}`,
          before: beforeScorecard,
          after: fixture.scorecard,
        },
        session
      );
    });
  } finally {
    await session.endSession();
  }

  const players = await TeamPlayer.find({
    teamId: { $in: [fixture.teamAId._id, fixture.teamBId._id] },
  }).select('userId');
  await sendNotifications({
    recipientIds: players.map((p) => p.userId),
    type: 'match',
    title: `Match Result: ${fixture.teamAId.name} vs ${fixture.teamBId.name}`,
    body: fixture.scorecard.summary,
    eventId: `match:${fixture._id}:result:${Date.now()}`,
    tournamentId: String(tournament._id),
  });

  const detail = await buildTournamentDetail(tournament._id);
  return ok(res, detail);
}

router.post(
  '/fixtures/:id/result',
  authenticate,
  requireRole('coordinator', 'admin'),
  validate(resultSchema),
  asyncHandler(handleEnterResult)
);
router.post(
  '/tournaments/:tournamentId/fixtures/:fixtureId/result',
  authenticate,
  requireRole('coordinator', 'admin'),
  validate(resultSchema),
  asyncHandler(handleEnterResult)
);

router.get(
  '/tournaments/:id/points-table',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const detail = await buildTournamentDetail(req.params.id);
    if (!detail) throw new AppError('NOT_FOUND', 'Tournament not found.', 404);
    return ok(res, detail.pointsTable);
  })
);

export default router;
