import express from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import { FacilityBooking, Ground } from '../models/Facility.js';
import { AuditLog, Notification } from '../models/Notification.js';
import { Registration } from '../models/Registration.js';
import { Selection } from '../models/Team.js';
import { TrialApplication } from '../models/Trial.js';
import { User } from '../models/User.js';
import { logAudit } from '../services/auditService.js';
import { AppError, ok } from '../utils/response.js';

const router = express.Router();

// Notifications
router.get(
  '/notifications',
  authenticate,
  asyncHandler(async (req, res) => {
    const items = await Notification.find({ recipientId: req.user._id }).sort({ createdAt: -1 }).limit(50);
    return ok(res, items.map((n) => n.toJSON()));
  })
);

router.patch(
  '/notifications/read-all',
  authenticate,
  asyncHandler(async (req, res) => {
    await Notification.updateMany(
      { recipientId: req.user._id, readAt: null },
      { $set: { readAt: new Date() } }
    );
    return ok(res, { updated: true });
  })
);

router.patch(
  '/notifications/:id/read',
  authenticate,
  asyncHandler(async (req, res) => {
    const notif = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipientId: req.user._id },
      { $set: { readAt: new Date() } },
      { new: true }
    );
    if (!notif) throw new AppError('NOT_FOUND', 'Notification not found.', 404);
    return ok(res, notif.toJSON());
  })
);

// Admin Analytics
async function computeAnalyticsData({ range = '30d', department = 'all' }) {
  const days = range === '7d' ? 7 : range === 'semester' ? 180 : 30;
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const userFilter = { role: 'student', isActive: true };
  if (department && department !== 'all') {
    userFilter.department = department;
  }

  const students = await User.find(userFilter).select('_id department year').lean();
  const studentIds = students.map((s) => s._id);

  const [regs, trialApps, selections, grounds, bookings, auditLogs] = await Promise.all([
    Registration.find({ userId: { $in: studentIds }, createdAt: { $gte: since } }).populate('sportId', 'name').lean(),
    TrialApplication.countDocuments({ userId: { $in: studentIds }, createdAt: { $gte: since } }),
    Selection.countDocuments({ userId: { $in: studentIds }, status: { $in: ['xi', 'substitute'] }, createdAt: { $gte: since } }),
    Ground.find({ isActive: true }).lean(),
    FacilityBooking.find({ createdAt: { $gte: since }, status: { $ne: 'cancelled' } }).lean(),
    AuditLog.find().sort({ createdAt: -1 }).limit(100).lean(),
  ]);

  const bySportMap = new Map();
  for (const r of regs) {
    const sName = r.sportId?.name || 'Cricket';
    bySportMap.set(sName, (bySportMap.get(sName) || 0) + 1);
  }
  const bySport = Array.from(bySportMap.entries()).map(([sport, count]) => ({ sport, count }));

  const byDeptMap = new Map();
  const byYearMap = new Map();
  for (const s of students) {
    byDeptMap.set(s.department, (byDeptMap.get(s.department) || 0) + 1);
    byYearMap.set(s.year, (byYearMap.get(s.year) || 0) + 1);
  }

  const facilityUtilization = grounds.map((g) => {
    const count = bookings.filter((b) => String(b.resourceId) === String(g._id) && b.status === 'approved').length;
    const capacitySlots = Math.max(4, days * 4);
    const percent = Math.min(100, Math.round((count / capacitySlots) * 100) || (count > 0 ? 25 : 0));
    return { facility: g.name, percent, bookings: count };
  });

  const avgUtil =
    facilityUtilization.length > 0
      ? Math.round(facilityUtilization.reduce((a, f) => a + f.percent, 0) / facilityUtilization.length)
      : 0;

  return {
    kpis: {
      participation: students.length,
      registrations: regs.length,
      selections,
      utilization: avgUtil,
    },
    bySport,
    byDepartment: Array.from(byDeptMap.entries()).map(([departmentName, count]) => ({ department: departmentName, count })),
    byYear: Array.from(byYearMap.entries()).map(([year, count]) => ({ year, count })),
    funnel: [
      { stage: 'Registered', count: regs.length },
      { stage: 'Trial Applied', count: trialApps },
      { stage: 'Selected', count: selections },
    ],
    facilityUtilization,
    auditLogs: auditLogs.map((l) => ({
      id: String(l._id),
      actor: l.actorName,
      action: l.action,
      entity: l.entity,
      target: l.target,
      timestamp: l.createdAt,
    })),
  };
}

router.get(
  '/analytics',
  authenticate,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const data = await computeAnalyticsData({
      range: req.query.range || '30d',
      department: req.query.department || 'all',
    });
    return ok(res, data);
  })
);

router.get(
  '/admin/analytics',
  authenticate,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const data = await computeAnalyticsData({
      range: req.query.range || '30d',
      department: req.query.department || 'all',
    });
    return ok(res, data);
  })
);

router.get(
  '/admin/analytics/export.csv',
  authenticate,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const data = await computeAnalyticsData({
      range: req.query.range || '30d',
      department: req.query.department || 'all',
    });

    const lines = [
      'Section,Label,Value',
      `KPI,Students,${data.kpis.participation}`,
      `KPI,Registrations,${data.kpis.registrations}`,
      `KPI,Selections,${data.kpis.selections}`,
      `KPI,Facility Utilization (%),${data.kpis.utilization}`,
      ...data.bySport.map((s) => `Sport,${JSON.stringify(s.sport)},${s.count}`),
      ...data.funnel.map((f) => `Funnel,${JSON.stringify(f.stage)},${f.count}`),
      ...data.facilityUtilization.map((f) => `Facility,${JSON.stringify(f.facility)},${f.percent}%`),
    ];

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="sportsync-analytics-report.csv"');
    return res.status(200).send(lines.join('\n'));
  })
);

router.get(
  '/admin/audit-logs',
  authenticate,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const limit = Math.min(200, Number(req.query.limit || 50));
    const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(limit);
    return ok(res, logs.map((l) => l.toJSON()));
  })
);

router.get(
  '/admin/users',
  authenticate,
  requireRole('admin'),
  asyncHandler(async (_req, res) => {
    const users = await User.find().sort({ createdAt: -1 });
    return ok(res, users.map((u) => u.toJSON()));
  })
);

router.patch(
  '/admin/users/:id/role',
  authenticate,
  requireRole('admin'),
  validate(
    z.object({
      role: z.enum(['student', 'coach', 'coordinator', 'admin']),
      isActive: z.boolean().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const targetUser = await User.findById(req.params.id);
    if (!targetUser) throw new AppError('NOT_FOUND', 'User not found.', 404);

    const before = { role: targetUser.role, isActive: targetUser.isActive };
    targetUser.role = req.body.role;
    if (req.body.isActive !== undefined) {
      targetUser.isActive = req.body.isActive;
    }
    await targetUser.save();

    await logAudit({
      actor: req.user,
      action: 'UPDATED_USER_ROLE',
      entity: 'User',
      entityId: targetUser._id,
      target: `${targetUser.name} -> ${targetUser.role}`,
      before,
      after: { role: targetUser.role, isActive: targetUser.isActive },
    });

    return ok(res, targetUser.toJSON());
  })
);

export default router;
