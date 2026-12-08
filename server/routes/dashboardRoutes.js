import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import { FacilityBooking, Ground } from '../models/Facility.js';
import { Fixture } from '../models/Fixture.js';
import { AuditLog, Notification } from '../models/Notification.js';
import { DisciplineRecord, FitnessTest, MatchStat } from '../models/Performance.js';
import { Registration } from '../models/Registration.js';
import { Sport } from '../models/Sport.js';
import { Selection, Team } from '../models/Team.js';
import { Tournament } from '../models/Tournament.js';
import { Trial, TrialApplication, TrialScore } from '../models/Trial.js';
import { User } from '../models/User.js';
import { AppError, ok } from '../utils/response.js';

const router = express.Router();

router.get(
  '/public/stats',
  asyncHandler(async (_req, res) => {
    const [matchesPlayed, playersRegistered, teams, venues] = await Promise.all([
      Fixture.countDocuments({ status: 'completed' }),
      User.countDocuments({ role: 'student', isActive: true }),
      Team.countDocuments(),
      Ground.countDocuments({ isActive: true }),
    ]);

    return ok(res, {
      matchesPlayed,
      playersRegistered,
      teams,
      venues,
    });
  })
);

async function buildDashboardPayload(user, requestedRole) {
  const role = requestedRole || user.role;

  if (role === 'student') {
    const [trials, registrations, nextFixture, matchStats, announcements] = await Promise.all([
      Trial.find({ date: { $gte: new Date() } }).populate('sportId', 'name').sort({ date: 1 }).limit(5).lean(),
      Registration.find({ userId: user._id }).populate('sportId', 'name').sort({ createdAt: -1 }).lean(),
      user.teamId
        ? Fixture.findOne({
            $or: [{ teamAId: user.teamId }, { teamBId: user.teamId }],
            status: { $in: ['scheduled', 'live'] },
          })
            .populate('teamAId teamBId groundId')
            .sort({ startsAt: 1 })
            .lean()
        : Promise.resolve(null),
      MatchStat.find({ userId: user._id }).lean(),
      Notification.find({ recipientId: user._id, readAt: null }).sort({ createdAt: -1 }).limit(5).lean(),
    ]);

    const runs = matchStats.reduce((s, m) => s + (m.runs || 0), 0);
    const wickets = matchStats.reduce((s, m) => s + (m.wickets || 0), 0);

    return {
      upcomingTrials: trials.map((t) => ({
        id: String(t._id),
        title: t.title,
        sport: t.sportId?.name || 'Cricket',
        venue: t.venue,
        date: t.date,
      })),
      registeredSports: registrations.map((r) => ({
        id: String(r._id),
        sportId: String(r.sportId?._id || r.sportId),
        sportName: r.sportId?.name || 'Cricket',
        position: r.position,
        status: r.status,
      })),
      nextMatch: nextFixture
        ? {
            id: String(nextFixture._id),
            title: `${nextFixture.teamAId?.name || 'Team A'} vs ${nextFixture.teamBId?.name || 'Team B'}`,
            venue: nextFixture.groundId?.name || 'Main Ground',
            kickoffIso: nextFixture.startsAt,
          }
        : null,
      personalStats: {
        matches: matchStats.length,
        runs,
        wickets,
      },
      announcements: announcements.map((a) => ({
        id: String(a._id),
        title: a.title,
        body: a.body,
      })),
    };
  }

  if (role === 'coach') {
    const [applications, scores, shortlistCount, upcomingFixtures] = await Promise.all([
      TrialApplication.find({ status: 'applied' }).populate('userId', 'name department').limit(10).lean(),
      TrialScore.find().select('trialId userId').lean(),
      Selection.countDocuments({ status: { $in: ['xi', 'shortlisted'] } }),
      Fixture.find({ status: { $in: ['scheduled', 'live'] } })
        .populate('teamAId teamBId groundId')
        .sort({ startsAt: 1 })
        .limit(5)
        .lean(),
    ]);

    const scoredKeys = new Set(scores.map((s) => `${s.trialId}:${s.userId}`));
    const pendingEvaluations = applications
      .filter((a) => a.userId && !scoredKeys.has(`${a.trialId}:${a.userId._id}`))
      .slice(0, 6)
      .map((a) => ({
        id: String(a.userId._id),
        name: a.userId.name,
        department: a.userId.department,
        position: 'Candidate',
      }));

    return {
      pendingEvaluations,
      shortlistCount,
      upcomingMatches: upcomingFixtures.map((f) => ({
        id: String(f._id),
        teamA: f.teamAId?.name || 'TBD',
        teamB: f.teamBId?.name || 'TBD',
        date: new Date(f.startsAt).toISOString().slice(0, 10),
        time: new Date(f.startsAt).toISOString().slice(11, 16),
        ground: f.groundId?.name || 'Main Oval',
      })),
    };
  }

  if (role === 'coordinator') {
    const todayStr = new Date().toISOString().slice(0, 10);
    const [tournaments, registrationCount, bookings, fixtures] = await Promise.all([
      Tournament.find({ status: { $in: ['live', 'upcoming'] } }).populate('sportId', 'name').lean(),
      Registration.countDocuments(),
      FacilityBooking.find({ date: todayStr }).populate('resourceId bookedBy').lean(),
      Fixture.find({ status: { $in: ['scheduled', 'live'] } }).populate('groundId').lean(),
    ]);

    // Check for any overlapping fixtures across tournaments
    const conflicts = [];
    for (let i = 0; i < fixtures.length; i += 1) {
      for (let j = i + 1; j < fixtures.length; j += 1) {
        const a = fixtures[i];
        const b = fixtures[j];
        if (
          String(a.groundId?._id) === String(b.groundId?._id) &&
          a.startsAt < b.endsAt &&
          b.startsAt < a.endsAt
        ) {
          conflicts.push({
            id: `${a._id}-${b._id}`,
            message: `Ground conflict on ${a.groundId?.name} at ${new Date(a.startsAt).toISOString().slice(0, 16)}`,
          });
        }
      }
    }

    return {
      activeTournaments: tournaments.map((t) => ({
        id: String(t._id),
        name: t.name,
        sport: t.sportId?.name || 'Cricket',
        teamsCount: t.teamsCount,
      })),
      registrationCount,
      scheduleConflicts: conflicts,
      todaysBookings: bookings.map((b) => ({
        id: String(b._id),
        facilityName: b.resourceId?.name || 'Facility',
        slot: b.slot,
        userName: b.bookedBy?.name || 'User',
        status: b.status,
      })),
    };
  }

  // Admin
  const [totalStudents, totalRegistrations, totalSelected, totalBookings, approvedBookings, pendingApprovals, recentLogs] =
    await Promise.all([
      User.countDocuments({ role: 'student', isActive: true }),
      Registration.countDocuments(),
      Selection.countDocuments({ status: { $in: ['xi', 'substitute'] } }),
      FacilityBooking.countDocuments(),
      FacilityBooking.countDocuments({ status: 'approved' }),
      FacilityBooking.find({ status: 'pending' }).populate('resourceId bookedBy').limit(6).lean(),
      AuditLog.find().sort({ createdAt: -1 }).limit(6).lean(),
    ]);

  const participationRate = totalStudents > 0 ? `${Math.min(100, Math.round((totalRegistrations / Math.max(1, totalStudents)) * 100))}%` : '0%';
  const selectionRatio = totalRegistrations > 0 ? `${Math.min(100, Math.round((totalSelected / totalRegistrations) * 100))}%` : '0%';
  const facilityUtilization = totalBookings > 0 ? `${Math.round((approvedBookings / totalBookings) * 100)}%` : '0%';

  return {
    kpis: {
      participationRate,
      totalRegistrations,
      selectionRatio,
      facilityUtilization,
    },
    pendingApprovals: pendingApprovals.map((b) => ({
      id: String(b._id),
      facilityName: b.resourceId?.name || 'Facility',
      date: b.date,
      slot: b.slot,
      userName: b.bookedBy?.name || 'Member',
    })),
    recentActivity: recentLogs.map((l) => ({
      id: String(l._id),
      action: l.action,
      actor: l.actorName,
      target: l.target,
    })),
  };
}

router.get(
  '/dashboard',
  authenticate,
  asyncHandler(async (req, res) => {
    const data = await buildDashboardPayload(req.user, req.user.role);
    return ok(res, data);
  })
);

router.get(
  '/dashboard/:role',
  authenticate,
  asyncHandler(async (req, res) => {
    if (req.params.role !== req.user.role && req.user.role !== 'admin') {
      throw new AppError('FORBIDDEN', 'You can only view your own role dashboard.', 403);
    }
    const data = await buildDashboardPayload(req.user, req.params.role);
    return ok(res, data);
  })
);

router.get(
  '/search',
  authenticate,
  asyncHandler(async (req, res) => {
    const q = String(req.query.q || '').trim();
    if (!q) return ok(res, { tournaments: [], sports: [], players: [] });

    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const [tournaments, sports, players] = await Promise.all([
      Tournament.find({ name: regex }).populate('sportId', 'name').limit(5).lean(),
      Sport.find({ name: regex }).limit(5).lean(),
      User.find({ name: regex, role: 'student' }).limit(5).lean(),
    ]);

    return ok(res, {
      tournaments: tournaments.map((t) => ({
        id: String(t._id),
        name: t.name,
        sport: t.sportId?.name || 'Cricket',
      })),
      sports: sports.map((s) => ({
        id: String(s._id),
        name: s.name,
      })),
      players: players.map((p) => ({
        id: String(p._id),
        name: p.name,
        role: p.department,
      })),
    });
  })
);

router.get(
  '/profile',
  authenticate,
  asyncHandler(async (req, res) => {
    const userJson = req.user.toJSON();
    if (req.user.role === 'student') {
      const [matchStats, fitnessTests, disciplineRecords] = await Promise.all([
        MatchStat.find({ userId: req.user._id }).lean(),
        FitnessTest.find({ userId: req.user._id }).sort({ date: 1 }).lean(),
        DisciplineRecord.find({ userId: req.user._id }).sort({ date: -1 }).lean(),
      ]);

      const runs = matchStats.reduce((s, m) => s + (m.runs || 0), 0);
      const wickets = matchStats.reduce((s, m) => s + (m.wickets || 0), 0);
      const penalties = disciplineRecords.filter((d) => d.type !== 'commendation');

      userJson.stats = {
        matches: matchStats.length,
        runs,
        wickets,
        discipline: penalties.length === 0 ? 'Exemplary (0 warnings)' : `${penalties.length} recorded note(s)`,
        fitnessHistory: fitnessTests.map((ft) => ({
          month: new Date(ft.date).toLocaleDateString('en-US', { month: 'short' }),
          score: ft.score,
          testType: ft.testType,
        })),
        matchHistory: matchStats,
        disciplineRecords,
      };
    }
    return ok(res, userJson);
  })
);

router.patch(
  '/profile',
  authenticate,
  validate(
    z.object({
      name: z.string().trim().min(2).optional(),
      department: z.string().trim().min(2).optional(),
      year: z.string().trim().min(1).optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const { name, department, year } = req.body;
    if (name !== undefined) req.user.name = name;
    if (department !== undefined) req.user.department = department;
    if (year !== undefined) req.user.year = year;
    await req.user.save();
    return ok(res, req.user.toJSON());
  })
);

router.post(
  '/profile/password',
  authenticate,
  validate(
    z.object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(8, 'New password must be at least 8 characters.'),
    })
  ),
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const valid = await bcrypt.compare(currentPassword, req.user.passwordHash);
    if (!valid) {
      throw new AppError('INVALID_PASSWORD', 'Current password is incorrect.', 400);
    }
    req.user.passwordHash = await bcrypt.hash(newPassword, 12);
    await req.user.save();
    return ok(res, { updated: true });
  })
);

router.patch(
  '/profile/preferences',
  authenticate,
  validate(z.object({ emailNotifications: z.boolean() })),
  asyncHandler(async (req, res) => {
    req.user.emailNotifications = req.body.emailNotifications;
    await req.user.save();
    return ok(res, req.user.toJSON());
  })
);

export default router;
