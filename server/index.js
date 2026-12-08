import http from 'http';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import { createApp } from './app.js';
import { initSockets } from './sockets/index.js';
import { seedIfEmpty } from './seed.js';

async function start() {
  await connectDB();
  await seedIfEmpty();

  const app = createApp();
  const httpServer = http.createServer(app);
  initSockets(httpServer);

  httpServer.listen(env.port, () => {
    console.log(`SportSync API + Socket.IO server listening on http://localhost:${env.port}`);
  });
}

start().catch((err) => {
  console.error('Failed to start SportSync server:', err);
  process.exit(1);
});
