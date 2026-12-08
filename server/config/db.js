import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from './env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
let memoryReplSet = null;

/**
 * Connect to MongoDB via MONGO_URI, or fall back to an embedded MongoMemoryReplSet
 * persisted under .mongodb-data on a fixed port so replica-set transactions and
 * cross-restart persistence both work out of the box.
 */
export async function connectDB(uriOverride = null) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  const targetUri = uriOverride || env.mongoUri;
  if (targetUri) {
    await mongoose.connect(targetUri, {
      dbName: env.mongoDbName,
      serverSelectionTimeoutMS: 5000,
    });
    return mongoose.connection;
  }

  const { MongoMemoryReplSet } = await import('mongodb-memory-server');
  const dbPath = path.resolve(__dirname, '../../.mongodb-data');
  fs.mkdirSync(dbPath, { recursive: true });

  memoryReplSet = await MongoMemoryReplSet.create({
    replSet: {
      count: 1,
      dbName: env.mongoDbName,
      storageEngine: 'wiredTiger',
      ip: '127.0.0.1',
    },
    instanceOpts: [
      {
        port: 27018,
        ip: '127.0.0.1',
        dbPath,
        storageEngine: 'wiredTiger',
      },
    ],
  });

  const memUri = memoryReplSet.getUri();
  await mongoose.connect(memUri, { dbName: env.mongoDbName });
  return mongoose.connection;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryReplSet) {
    await memoryReplSet.stop();
    memoryReplSet = null;
  }
}
