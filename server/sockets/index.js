import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import { env } from '../config/env.js';

let ioInstance = null;

export function initSockets(httpServer) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: env.clientOrigin === '*' ? true : [env.clientOrigin, 'http://localhost:5173', 'http://localhost:4173'],
      credentials: true,
    },
  });

  ioInstance.use((socket, next) => {
    const token =
      socket.handshake.auth?.token ||
      (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) {
      return next(); // Allow anonymous public connection to tournament rooms if needed
    }
    try {
      const decoded = jwt.verify(token, env.jwtAccessSecret);
      socket.userId = String(decoded.sub);
      socket.userRole = decoded.role;
    } catch {
      // ignore invalid socket token
    }
    return next();
  });

  ioInstance.on('connection', (socket) => {
    if (socket.userId) {
      socket.join(`user:${socket.userId}`);
    }
    if (socket.userRole) {
      socket.join(`role:${socket.userRole}`);
    }
    socket.on('join:tournament', (tournamentId) => {
      if (tournamentId) socket.join(`tournament:${tournamentId}`);
    });
    socket.on('leave:tournament', (tournamentId) => {
      if (tournamentId) socket.leave(`tournament:${tournamentId}`);
    });
  });

  return ioInstance;
}

export function getIO() {
  return ioInstance;
}
