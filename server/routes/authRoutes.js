import express from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { authenticate, hashToken, signAccessToken, signRefreshToken } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import { logAudit } from '../services/auditService.js';
import { AppError, ok } from '../utils/response.js';

const router = express.Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Full name is required.'),
  email: z.string().trim().email('Enter a valid email address.').toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
  role: z.enum(['student', 'coach', 'coordinator', 'admin']).optional().default('student'),
  collegeId: z.string().trim().min(2, 'College ID is required.'),
  department: z.string().trim().optional().default('Computer Science'),
  year: z.string().trim().optional().default('1st Year'),
  sports: z.array(z.string().trim()).min(1, 'Select at least one sport.').optional().default(['Cricket']),
});

const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1, 'Password is required.'),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(10, 'Refresh token is required.'),
});

const forgotSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

const resetSchema = z.object({
  token: z.string().min(6, 'Reset token is required.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
});

router.post(
  '/register',
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const { name, email, password, role, collegeId, department, year, sports } = req.body;
    const exists = await User.findOne({ email });
    if (exists) {
      throw new AppError('EMAIL_EXISTS', 'An account with this email already exists.', 409);
    }

    // Never allow self-escalation to admin/coordinator via public registration
    const assignedRole = role === 'coach' ? 'coach' : 'student';
    const passwordHash = await bcrypt.hash(password, 12);

    const user = await User.create({
      name,
      email,
      passwordHash,
      role: assignedRole,
      requestedRole: role,
      collegeId,
      department,
      year,
      sports,
    });

    const token = signAccessToken(user);
    const refreshToken = signRefreshToken(user);
    user.refreshTokenHashes.push(hashToken(refreshToken));
    await user.save();

    await logAudit({
      actor: user,
      action: 'USER_REGISTERED',
      entity: 'User',
      entityId: user._id,
      target: `${user.name} (${assignedRole})`,
      after: { role: assignedRole, requestedRole: role, sports },
    });

    return ok(res, { token, refreshToken, user: user.toJSON() }, 201);
  })
);

router.post(
  '/login',
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user || !user.isActive) {
      throw new AppError('INVALID_CREDENTIALS', 'Invalid email or password.', 401);
    }
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new AppError('INVALID_CREDENTIALS', 'Invalid email or password.', 401);
    }

    const token = signAccessToken(user);
    const refreshToken = signRefreshToken(user);
    user.refreshTokenHashes = [...user.refreshTokenHashes.slice(-4), hashToken(refreshToken)];
    await user.save();

    return ok(res, { token, refreshToken, user: user.toJSON() });
  })
);

router.post(
  '/refresh',
  validate(refreshSchema),
  asyncHandler(async (req, res) => {
    const { refreshToken } = req.body;
    let decoded;
    try {
      decoded = jwt.verify(refreshToken, env.jwtRefreshSecret);
    } catch {
      throw new AppError('INVALID_REFRESH_TOKEN', 'Refresh token is invalid or expired.', 401);
    }
    if (decoded.type !== 'refresh') {
      throw new AppError('INVALID_REFRESH_TOKEN', 'Invalid token type.', 401);
    }

    const user = await User.findById(decoded.sub);
    if (!user || !user.isActive) {
      throw new AppError('UNAUTHORIZED', 'Account unavailable.', 401);
    }

    const tokenHash = hashToken(refreshToken);
    if (!user.refreshTokenHashes.includes(tokenHash)) {
      throw new AppError('REVOKED_REFRESH_TOKEN', 'Refresh token has been revoked.', 401);
    }

    const newAccessToken = signAccessToken(user);
    const newRefreshToken = signRefreshToken(user);
    user.refreshTokenHashes = [
      ...user.refreshTokenHashes.filter((h) => h !== tokenHash).slice(-4),
      hashToken(newRefreshToken),
    ];
    await user.save();

    return ok(res, { token: newAccessToken, refreshToken: newRefreshToken });
  })
);

router.post(
  '/logout',
  authenticate,
  asyncHandler(async (req, res) => {
    const refreshToken = req.body?.refreshToken;
    if (refreshToken) {
      const h = hashToken(refreshToken);
      req.user.refreshTokenHashes = req.user.refreshTokenHashes.filter((item) => item !== h);
    } else {
      req.user.refreshTokenHashes = [];
    }
    await req.user.save();
    return ok(res, { loggedOut: true });
  })
);

router.post(
  '/forgot-password',
  validate(forgotSchema),
  asyncHandler(async (req, res) => {
    const { email } = req.body;
    const user = await User.findOne({ email });
    let devResetToken = null;
    if (user) {
      const rawToken = crypto.randomBytes(24).toString('hex');
      user.resetTokenHash = hashToken(rawToken);
      user.resetTokenExpiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes
      await user.save();
      if (env.nodeEnv !== 'production') {
        devResetToken = rawToken;
      }
    }
    return ok(res, {
      sent: true,
      ...(devResetToken ? { devResetToken } : {}),
    });
  })
);

router.post(
  '/reset-password',
  validate(resetSchema),
  asyncHandler(async (req, res) => {
    const { token, password } = req.body;
    const tokenHash = hashToken(token);
    const user = await User.findOne({
      resetTokenHash: tokenHash,
      resetTokenExpiresAt: { $gt: new Date() },
    });
    if (!user) {
      throw new AppError('INVALID_RESET_TOKEN', 'Password reset token is invalid or has expired.', 400);
    }

    user.passwordHash = await bcrypt.hash(password, 12);
    user.resetTokenHash = null;
    user.resetTokenExpiresAt = null;
    user.refreshTokenHashes = [];
    await user.save();

    await logAudit({
      actor: user,
      action: 'PASSWORD_RESET',
      entity: 'User',
      entityId: user._id,
      target: user.email,
    });

    return ok(res, { reset: true });
  })
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    return ok(res, req.user.toJSON());
  })
);

export default router;
