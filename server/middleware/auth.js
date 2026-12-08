import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { fail } from '../utils/response.js';

export function signAccessToken(user) {
  return jwt.sign(
    {
      sub: String(user._id || user.id),
      role: user.role,
      email: user.email,
      sports: user.sports || [],
    },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );
}

export function signRefreshToken(user) {
  return jwt.sign(
    {
      sub: String(user._id || user.id),
      type: 'refresh',
      jti: crypto.randomUUID(),
    },
    env.jwtRefreshSecret,
    { expiresIn: env.jwtRefreshExpiresIn }
  );
}

export function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
    if (!token) {
      return fail(res, 'UNAUTHORIZED', 'Authentication token is required.', 401);
    }

    const decoded = jwt.verify(token, env.jwtAccessSecret);
    const user = await User.findById(decoded.sub);
    if (!user || !user.isActive) {
      return fail(res, 'UNAUTHORIZED', 'Account is inactive or not found.', 401);
    }

    req.user = user;
    next();
  } catch {
    return fail(res, 'UNAUTHORIZED', 'Invalid or expired access token.', 401);
  }
}

export async function optionalAuth(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
    if (token) {
      const decoded = jwt.verify(token, env.jwtAccessSecret);
      const user = await User.findById(decoded.sub);
      if (user && user.isActive) {
        req.user = user;
      }
    }
  } catch {
    // Ignore invalid optional token
  }
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return fail(res, 'UNAUTHORIZED', 'Authentication required.', 401);
    }
    if (!roles.includes(req.user.role)) {
      return fail(
        res,
        'FORBIDDEN',
        `Access denied. Required role: ${roles.join(' or ')}.`,
        403
      );
    }
    next();
  };
}
