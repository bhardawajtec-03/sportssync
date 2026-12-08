import express from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import { Registration } from '../models/Registration.js';
import { Sport } from '../models/Sport.js';
import { Selection, Team, TeamPlayer } from '../models/Team.js';
import { User } from '../models/User.js';
import { logAudit } from '../services/auditService.js';
import { sendNotifications } from '../services/notificationService.js';
import { selectOptimalPlayingXI, validateSquadSubmission } from '../services/selectionService.js';
import { buildPlayerAggregates } from '../services/statsAggregationService.js';
import { AppError, ok } from '../utils/response.js';

const router = express.Router();

router.get(
  '/teams',
  authenticate,
  asyncHandler(async (_req, res) => {
    const [teams, teamPlayers, selections] = await Promise.all([
      Team.find().populate('sportId', 'name').populate('tournamentId', 'name').sort({ createdAt: 1 }).lean(),
      TeamPlayer.find().lean(),
      Selection.find().populate('userId', 'name').populate('decidedBy', 'name').sort({ createdAt: -1 }).limit(100).lean(),
    ]);

    const playersByTeam = new Map();
    for (const tp of teamPlayers) {
      const tid = String(tp.teamId);
      if (!playersByTeam.has(tid)) playersByTeam.set(tid, { xiIds: [], subIds: [] });
      if (tp.isSubstitute) playersByTeam.get(tid).subIds.push(String(tp.userId));
      else playersByTeam.get(tid).xiIds.push(String(tp.userId));
    }

    const historyByTeam = new Map();
    for (const sel of selections) {
      const tid = String(sel.teamId);
      if (!historyByTeam.has(tid)) historyByTeam.set(tid, []);
      historyByTeam.get(tid).push({
        id: String(sel._id),
        version: sel.version,
        playerName: sel.userId?.name || 'Player',
        status: sel.status,
        role: sel.role,
        decidedBy: sel.decidedBy?.name || 'Coach',
        reason: sel.reason,
        createdAt: sel.createdAt,
      });
    }

    return ok(
      res,
      teams.map((t) => {
        const tid = String(t._id);
        const squad = playersByTeam.get(tid) || { xiIds: [], subIds: [] };
        return {
          id: tid,
          name: t.name,
          tournamentId: String(t.tournamentId?._id || t.tournamentId),
          tournamentName: t.tournamentId?.name || '',
          sport: t.sportId?.name || 'Cricket',
          groupName: t.groupName,
          captainId: t.captainId ? String(t.captainId) : '',
          viceCaptainId: t.viceCaptainId ? String(t.viceCaptainId) : '',
          xiIds: squad.xiIds,
          subIds: squad.subIds,
          selectionVersion: t.selectionVersion || 1,
          selectionHistory: (historyByTeam.get(tid) || []).slice(0, 15),
        };
      })
    );
  })
);

router.get(
  '/players',
  authenticate,
  asyncHandler(async (req, res) => {
    const sportName = String(req.query.sport || '').trim();
    let sportId = null;
    if (sportName && sportName.toLowerCase() !== 'all') {
      const sp = await Sport.findOne({ name: new RegExp(`^${sportName}$`, 'i') }).lean();
      if (sp) sportId = sp._id;
    }

    const players = await buildPlayerAggregates({ sportId });
    return ok(
      res,
      players.map((p) => ({
        id: p.id,
        name: p.name,
        role: p.role,
        sport: p.sport,
        department: p.department,
        year: p.year,
        score: p.score,
        provisional: p.provisional,
        provisionalReasons: p.provisionalReasons,
        factors: p.factors,
        tieMetrics: p.tieMetrics,
        stats: {
          matches: p.matches,
          runs: p.runs,
          wickets: p.wickets,
          strikeRate: p.strikeRate,
          economy: p.economy,
        },
      }))
    );
  })
);

router.post(
  '/teams/:id/auto-select',
  authenticate,
  requireRole('coach', 'coordinator', 'admin'),
  asyncHandler(async (req, res) => {
    const team = await Team.findById(req.params.id).populate('sportId', 'name');
    if (!team) throw new AppError('NOT_FOUND', 'Team not found.', 404);

    if (req.user.role === 'coach' && team.sportId?.name && !req.user.sports.includes(team.sportId.name)) {
      throw new AppError('FORBIDDEN', `Coach cannot select squads outside ${req.user.sports.join(', ')}.`, 403);
    }

    const players = await buildPlayerAggregates({ sportId: team.sportId?._id || team.sportId });
    const result = selectOptimalPlayingXI(players, {
      confirmKeeperFallback: Boolean(req.body?.confirmKeeperFallback),
    });

    if (!result.success) {
      return ok(res, result);
    }

    return ok(res, {
      success: true,
      xiIds: result.xi.map((p) => p.id),
      subIds: result.substitutes.map((p) => p.id),
      captainId: result.captainId,
      viceCaptainId: result.viceCaptainId,
      totalScore: result.totalScore,
      keeperFallbackUsed: result.keeperFallbackUsed,
      tieBreakLogs: result.tieBreakLogs,
      algorithm: result.algorithm,
    });
  })
);

const squadSchema = z.object({
  xiIds: z.array(z.string().min(1)).length(11, 'Playing XI must contain exactly 11 players.'),
  subIds: z.array(z.string().min(1)).max(4, 'Maximum 4 substitutes allowed.').default([]),
  captainId: z.string().min(1, 'Captain is required.'),
  viceCaptainId: z.string().min(1, 'Vice-Captain is required.'),
  reason: z.string().trim().optional().default('Coach squad selection update'),
});

async function handleSaveSquad(req, res) {
  const team = await Team.findById(req.params.id).populate('sportId', 'name');
  if (!team) throw new AppError('NOT_FOUND', 'Team not found.', 404);

  // RBAC ownership/scope check: coach must belong to the team's sport
  if (req.user.role === 'coach' && team.sportId?.name && !req.user.sports.includes(team.sportId.name)) {
    throw new AppError('FORBIDDEN', `You can only manage squads for ${req.user.sports.join(', ')}.`, 403);
  }

  const { xiIds, subIds, captainId, viceCaptainId, reason } = req.body;
  const allIds = [...xiIds, ...subIds];

  const [users, regs] = await Promise.all([
    User.find({ _id: { $in: allIds } }).lean(),
    Registration.find({ userId: { $in: allIds }, sportId: team.sportId._id || team.sportId }).lean(),
  ]);

  const userMap = new Map(users.map((u) => [String(u._id), u]));
  const roleMap = new Map(regs.map((r) => [String(r.userId), r.position]));

  const xiPlayers = xiIds.map((id) => ({
    id,
    name: userMap.get(id)?.name || 'Unknown',
    role: roleMap.get(id) || 'Batsman',
  }));
  const subPlayers = subIds.map((id) => ({
    id,
    name: userMap.get(id)?.name || 'Unknown',
    role: roleMap.get(id) || 'Batsman',
  }));

  const validationErrors = validateSquadSubmission({ xiPlayers, subPlayers, captainId, viceCaptainId });
  if (validationErrors.length > 0) {
    throw new AppError('INVALID_SQUAD', validationErrors[0], 400, validationErrors);
  }

  const beforeState = {
    captainId: team.captainId ? String(team.captainId) : null,
    viceCaptainId: team.viceCaptainId ? String(team.viceCaptainId) : null,
    version: team.selectionVersion || 1,
  };

  const nextVersion = (team.selectionVersion || 0) + 1;
  team.captainId = captainId;
  team.viceCaptainId = viceCaptainId;
  team.selectionVersion = nextVersion;
  await team.save();

  await TeamPlayer.deleteMany({ teamId: team._id });
  await TeamPlayer.insertMany([
    ...xiPlayers.map((p) => ({ teamId: team._id, userId: p.id, role: p.role, isSubstitute: false })),
    ...subPlayers.map((p) => ({ teamId: team._id, userId: p.id, role: p.role, isSubstitute: true })),
  ]);

  await User.updateMany({ _id: { $in: allIds } }, { $set: { teamId: team._id } });

  // Append-only versioned Selection records (never overwrite history)
  await Selection.insertMany([
    ...xiPlayers.map((p) => ({
      teamId: team._id,
      userId: p.id,
      version: nextVersion,
      status: 'xi',
      role: p.role,
      isSubstitute: false,
      decidedBy: req.user._id,
      reason,
    })),
    ...subPlayers.map((p) => ({
      teamId: team._id,
      userId: p.id,
      version: nextVersion,
      status: 'substitute',
      role: p.role,
      isSubstitute: true,
      decidedBy: req.user._id,
      reason,
    })),
  ]);

  await logAudit({
    actor: req.user,
    action: 'UPDATED_TEAM_SELECTION',
    entity: 'Team',
    entityId: team._id,
    target: `${team.name} (v${nextVersion})`,
    before: beforeState,
    after: { xiIds, subIds, captainId, viceCaptainId, version: nextVersion },
  });

  await sendNotifications({
    recipientIds: allIds,
    type: 'selection',
    title: `Squad Selection v${nextVersion}: ${team.name}`,
    body: `You have been named in the ${team.name} squad (v${nextVersion}) by ${req.user.name}.`,
    eventId: `team:${team._id}:selection:v${nextVersion}`,
    tournamentId: String(team.tournamentId),
  });

  return ok(res, {
    id: String(team._id),
    name: team.name,
    xiIds,
    subIds,
    captainId,
    viceCaptainId,
    selectionVersion: nextVersion,
  });
}

router.put('/teams/:id/squad', authenticate, requireRole('coach', 'coordinator', 'admin'), validate(squadSchema), asyncHandler(handleSaveSquad));
router.post('/teams/:id/selection', authenticate, requireRole('coach', 'coordinator', 'admin'), validate(squadSchema), asyncHandler(handleSaveSquad));

export default router;
