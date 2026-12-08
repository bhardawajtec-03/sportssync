import express from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import { FacilityBooking, Ground } from '../models/Facility.js';
import { logAudit } from '../services/auditService.js';
import { sendNotifications } from '../services/notificationService.js';
import { AppError, ok } from '../utils/response.js';

const router = express.Router();

function parseSlotTimes(dateStr, slot) {
  const match = String(slot).match(/^(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})$/);
  if (!match) {
    throw new AppError('INVALID_SLOT', 'Slot must be formatted as "HH:MM - HH:MM".', 400);
  }
  const startsAt = new Date(`${dateStr}T${match[1]}:00.000Z`);
  const endsAt = new Date(`${dateStr}T${match[2]}:00.000Z`);
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) || endsAt <= startsAt) {
    throw new AppError('INVALID_TIME_RANGE', 'Booking end time must be after start time.', 400);
  }
  return { startsAt, endsAt, startHour: Number(match[1].slice(0, 2)), endHour: Number(match[2].slice(0, 2)) };
}

router.get(
  '/facilities',
  authenticate,
  asyncHandler(async (_req, res) => {
    const grounds = await Ground.find({ isActive: true }).sort({ name: 1 }).lean();
    return ok(
      res,
      grounds.map((g) => ({
        id: String(g._id),
        name: g.name,
        type: g.type,
        capacity: g.capacity,
        openHour: g.openHour,
        closeHour: g.closeHour,
      }))
    );
  })
);

router.get(
  '/facilities/bookings',
  authenticate,
  asyncHandler(async (req, res) => {
    const filter = { status: { $ne: 'cancelled' } };
    if (req.query.date) {
      filter.date = String(req.query.date);
    }
    const bookings = await FacilityBooking.find(filter)
      .populate('resourceId', 'name')
      .populate('bookedBy', 'name')
      .sort({ startsAt: 1 })
      .lean();

    return ok(
      res,
      bookings.map((b) => ({
        id: String(b._id),
        facilityId: String(b.resourceId?._id || b.resourceId),
        facilityName: b.resourceId?.name || 'Facility',
        userId: String(b.bookedBy?._id || b.bookedBy),
        userName: b.bookedBy?.name || 'User',
        date: b.date,
        slot: b.slot,
        startsAt: b.startsAt,
        endsAt: b.endsAt,
        purpose: b.purpose,
        status: b.status,
      }))
    );
  })
);

router.post(
  '/facilities/bookings',
  authenticate,
  validate(
    z.object({
      facilityId: z.string().min(1),
      date: z.string().min(8),
      slot: z.string().optional(),
      startsAt: z.string().optional(),
      endsAt: z.string().optional(),
      purpose: z.string().trim().min(2, 'Booking purpose is required.'),
    })
  ),
  asyncHandler(async (req, res) => {
    const { facilityId, date, slot, purpose } = req.body;
    const ground = await Ground.findById(facilityId);
    if (!ground || !ground.isActive) {
      throw new AppError('NOT_FOUND', 'Facility not found or inactive.', 404);
    }

    let startsAt;
    let endsAt;
    let resolvedSlot = slot;
    if (slot) {
      const parsed = parseSlotTimes(date, slot);
      startsAt = parsed.startsAt;
      endsAt = parsed.endsAt;
      if (parsed.startHour < ground.openHour || parsed.endHour > ground.closeHour) {
        throw new AppError(
          'OUTSIDE_OPERATING_HOURS',
          `${ground.name} operates between ${ground.openHour}:00 and ${ground.closeHour}:00.`,
          400
        );
      }
    } else if (req.body.startsAt && req.body.endsAt) {
      startsAt = new Date(req.body.startsAt);
      endsAt = new Date(req.body.endsAt);
      if (endsAt <= startsAt) {
        throw new AppError('INVALID_TIME_RANGE', 'End time must be after start time.', 400);
      }
      resolvedSlot = `${startsAt.toISOString().slice(11, 16)} - ${endsAt.toISOString().slice(11, 16)}`;
    } else {
      throw new AppError('MISSING_TIME', 'Provide a slot or startsAt/endsAt range.', 400);
    }

    const overlap = await FacilityBooking.findOne({
      resourceId: ground._id,
      status: { $in: ['pending', 'approved'] },
      startsAt: { $lt: endsAt },
      endsAt: { $gt: startsAt },
    }).populate('bookedBy', 'name');

    if (overlap) {
      throw new AppError(
        'BOOKING_CONFLICT',
        `${ground.name} is already booked (${overlap.slot}) by ${overlap.bookedBy?.name || 'another user'}.`,
        409
      );
    }

    const durationHours = (endsAt.getTime() - startsAt.getTime()) / (60 * 60 * 1000);
    // Require admin/coordinator approval for bookings above threshold or standard student requests
    const needsApproval = durationHours >= env.facilityApprovalThresholdHours || req.user.role === 'student';
    const initialStatus = needsApproval ? 'pending' : 'approved';

    const booking = await FacilityBooking.create({
      resourceId: ground._id,
      date,
      slot: resolvedSlot,
      startsAt,
      endsAt,
      purpose,
      bookedBy: req.user._id,
      status: initialStatus,
      approvedBy: initialStatus === 'approved' ? req.user._id : null,
    });

    await logAudit({
      actor: req.user,
      action: 'CREATED_FACILITY_BOOKING',
      entity: 'FacilityBooking',
      entityId: booking._id,
      target: `${ground.name} (${date} ${resolvedSlot})`,
    });

    return ok(
      res,
      {
        id: String(booking._id),
        facilityId: String(ground._id),
        facilityName: ground.name,
        userId: String(req.user._id),
        userName: req.user.name,
        date: booking.date,
        slot: booking.slot,
        startsAt: booking.startsAt,
        endsAt: booking.endsAt,
        purpose: booking.purpose,
        status: booking.status,
      },
      201
    );
  })
);

router.delete(
  '/facilities/bookings/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const booking = await FacilityBooking.findById(req.params.id);
    if (!booking) throw new AppError('NOT_FOUND', 'Booking not found.', 404);

    const isOwner = String(booking.bookedBy) === String(req.user._id);
    const isPrivileged = ['admin', 'coordinator'].includes(req.user.role);
    if (!isOwner && !isPrivileged) {
      throw new AppError('FORBIDDEN', 'You can only cancel your own bookings.', 403);
    }

    booking.status = 'cancelled';
    await booking.save();

    await logAudit({
      actor: req.user,
      action: 'CANCELLED_FACILITY_BOOKING',
      entity: 'FacilityBooking',
      entityId: booking._id,
      target: `${booking.date} ${booking.slot}`,
    });

    return ok(res, { cancelled: true, id: String(booking._id) });
  })
);

router.patch(
  '/facilities/bookings/:id',
  authenticate,
  requireRole('admin', 'coordinator'),
  validate(z.object({ status: z.enum(['approved', 'rejected']) })),
  asyncHandler(async (req, res) => {
    const booking = await FacilityBooking.findById(req.params.id).populate('resourceId', 'name').populate('bookedBy', 'name');
    if (!booking) throw new AppError('NOT_FOUND', 'Booking not found.', 404);

    const before = { status: booking.status };
    booking.status = req.body.status;
    booking.approvedBy = req.user._id;
    await booking.save();

    await logAudit({
      actor: req.user,
      action: `FACILITY_BOOKING_${req.body.status.toUpperCase()}`,
      entity: 'FacilityBooking',
      entityId: booking._id,
      target: `${booking.resourceId?.name} (${booking.date} ${booking.slot})`,
      before,
      after: { status: booking.status },
    });

    await sendNotifications({
      recipientIds: [booking.bookedBy._id],
      type: 'booking',
      title: `Facility Booking ${req.body.status}`,
      body: `Your booking for ${booking.resourceId?.name} (${booking.date} ${booking.slot}) was ${req.body.status}.`,
      eventId: `booking:${booking._id}:${req.body.status}:${Date.now()}`,
    });

    return ok(res, {
      id: String(booking._id),
      facilityId: String(booking.resourceId?._id || booking.resourceId),
      facilityName: booking.resourceId?.name || 'Facility',
      userId: String(booking.bookedBy?._id || booking.bookedBy),
      userName: booking.bookedBy?.name || 'User',
      date: booking.date,
      slot: booking.slot,
      purpose: booking.purpose,
      status: booking.status,
    });
  })
);

export default router;
