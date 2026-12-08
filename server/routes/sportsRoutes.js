import express from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import { Registration } from '../models/Registration.js';
import { Sport } from '../models/Sport.js';
import { logAudit } from '../services/auditService.js';
import { validateWeights } from '../services/cricketScoringService.js';
import { sendNotifications } from '../services/notificationService.js';
import { AppError, ok } from '../utils/response.js';

const router = express.Router();

router.get(
  '/sports',
  asyncHandler(async (_req, res) => {
    const [sports, counts] = await Promise.all([
      Sport.find().sort({ name: 1 }).lean(),
      Registration.aggregate([{ $group: { _id: '$sportId', count: { $sum: 1 } } }]),
    ]);

    const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
    const data = sports.map((s) => ({
      id: String(s._id),
      name: s.name,
      category: s.category,
      status: s.status,
      deadline: s.deadline,
      positions: s.rolesAllowed,
      rolesAllowed: s.rolesAllowed,
      scoringWeights: s.scoringWeights,
      registeredCount: countMap.get(String(s._id)) || 0,
    }));

    return ok(res, data);
  })
);

router.patch(
  '/sports/:id/weights',
  authenticate,
  requireRole('admin'),
  validate(
    z.object({
      batting: z.number().min(0),
      bowling: z.number().min(0),
      fielding: z.number().min(0),
      fitness: z.number().min(0),
      consistency: z.number().min(0),
      discipline: z.number().min(0),
      experience: z.number().min(0),
    })
  ),
  asyncHandler(async (req, res) => {
    const check = validateWeights(req.body);
    if (!check.valid) {
      throw new AppError('INVALID_WEIGHTS', check.message, 400);
    }
    const sport = await Sport.findById(req.params.id);
    if (!sport) throw new AppError('NOT_FOUND', 'Sport not found.', 404);

    const before = { ...sport.scoringWeights };
    sport.scoringWeights = req.body;
    await sport.save();

    await logAudit({
      actor: req.user,
      action: 'UPDATED_SCORING_WEIGHTS',
      entity: 'Sport',
      entityId: sport._id,
      target: sport.name,
      before,
      after: req.body,
    });

    return ok(res, sport.toJSON());
  })
);

router.get(
  '/registrations/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const regs = await Registration.find({ userId: req.user._id })
      .populate('sportId', 'name')
      .sort({ createdAt: -1 })
      .lean();

    return ok(
      res,
      regs.map((r) => ({
        id: String(r._id),
        userId: String(r.userId),
        sportId: String(r.sportId?._id || r.sportId),
        sportName: r.sportId?.name || 'Sport',
        position: r.position,
        season: r.season,
        status: r.status,
        createdAt: r.registeredAt || r.createdAt,
      }))
    );
  })
);

router.get(
  '/registrations',
  authenticate,
  requireRole('coordinator', 'admin', 'coach'),
  asyncHandler(async (_req, res) => {
    const regs = await Registration.find()
      .populate('userId', 'name email collegeId department year')
      .populate('sportId', 'name')
      .sort({ createdAt: -1 })
      .lean();

    return ok(
      res,
      regs.map((r) => ({
        id: String(r._id),
        userId: String(r.userId?._id || r.userId),
        playerName: r.userId?.name || 'Athlete',
        email: r.userId?.email || '',
        collegeId: r.userId?.collegeId || '',
        department: r.userId?.department || '',
        sportId: String(r.sportId?._id || r.sportId),
        sportName: r.sportId?.name || 'Sport',
        position: r.position,
        season: r.season,
        status: r.status,
        createdAt: r.registeredAt || r.createdAt,
      }))
    );
  })
);

router.post(
  '/registrations',
  authenticate,
  requireRole('student', 'admin'),
  validate(
    z.object({
      sportId: z.string().min(1),
      position: z.string().trim().min(1),
      season: z.string().trim().optional().default('2026-27'),
    })
  ),
  asyncHandler(async (req, res) => {
    const { sportId, position, season } = req.body;
    const sport = await Sport.findById(sportId);
    if (!sport) {
      throw new AppError('NOT_FOUND', 'Sport not found.', 404);
    }

    if (sport.status !== 'open' || new Date() > new Date(sport.deadline)) {
      throw new AppError(
        'REGISTRATION_CLOSED',
        `Registration window for ${sport.name} is closed (deadline ${new Date(sport.deadline).toISOString().slice(0, 10)}).`,
        400
      );
    }

    if (sport.rolesAllowed?.length && !sport.rolesAllowed.includes(position)) {
      throw new AppError('INVALID_POSITION', `Position "${position}" is not valid for ${sport.name}.`, 400);
    }

    const existing = await Registration.findOne({ userId: req.user._id, sportId: sport._id, season });
    if (existing) {
      throw new AppError('ALREADY_REGISTERED', `You already have a registration for ${sport.name} in ${season}.`, 409);
    }

    const reg = await Registration.create({
      userId: req.user._id,
      sportId: sport._id,
      position,
      season,
      status: 'pending',
    });

    if (!req.user.sports.includes(sport.name)) {
      req.user.sports.push(sport.name);
      await req.user.save();
    }

    await logAudit({
      actor: req.user,
      action: 'SUBMITTED_SPORT_REGISTRATION',
      entity: 'Registration',
      entityId: reg._id,
      target: `${req.user.name} -> ${sport.name} (${position})`,
    });

    return ok(
      res,
      {
        id: String(reg._id),
        userId: String(reg.userId),
        sportId: String(sport._id),
        sportName: sport.name,
        position: reg.position,
        season: reg.season,
        status: reg.status,
        createdAt: reg.registeredAt || reg.createdAt,
      },
      201
    );
  })
);

router.patch(
  '/registrations/:id',
  authenticate,
  requireRole('coordinator', 'admin'),
  validate(z.object({ status: z.enum(['pending', 'approved', 'rejected']) })),
  asyncHandler(async (req, res) => {
    const reg = await Registration.findById(req.params.id).populate('sportId', 'name').populate('userId', 'name');
    if (!reg) throw new AppError('NOT_FOUND', 'Registration not found.', 404);

    const before = { status: reg.status };
    reg.status = req.body.status;
    reg.reviewedBy = req.user._id;
    await reg.save();

    await logAudit({
      actor: req.user,
      action: `REGISTRATION_${req.body.status.toUpperCase()}`,
      entity: 'Registration',
      entityId: reg._id,
      target: `${reg.userId?.name || 'Student'} - ${reg.sportId?.name || 'Sport'}`,
      before,
      after: { status: reg.status },
    });

    await sendNotifications({
      recipientIds: [reg.userId._id],
      type: 'registration',
      title: `Registration ${req.body.status}`,
      body: `Your ${reg.sportId?.name || ''} registration (${reg.position}) was ${req.body.status} by ${req.user.name}.`,
      eventId: `reg:${reg._id}:${req.body.status}:${Date.now()}`,
    });

    return ok(res, {
      id: String(reg._id),
      status: reg.status,
      sportName: reg.sportId?.name,
      position: reg.position,
    });
  })
);

export default router;
