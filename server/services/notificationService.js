import { Notification } from '../models/Notification.js';
import { getIO } from '../sockets/index.js';

const pendingDebounces = new Map();

/**
 * Send deduplicated notifications stored in DB and emitted via Socket.IO.
 * Enforces unique (recipientId, eventId) before insert and ignores duplicate-key races.
 */
export async function sendNotifications({ recipientIds = [], type = 'match', title, body, eventId, tournamentId = null }) {
  if (!eventId || !recipientIds.length) return [];

  const uniqueRecipients = Array.from(new Set(recipientIds.map((id) => String(id))));
  const existing = await Notification.find({
    recipientId: { $in: uniqueRecipients },
    eventId,
  }).select('recipientId');
  const existingSet = new Set(existing.map((e) => String(e.recipientId)));

  const toCreate = uniqueRecipients
    .filter((rid) => !existingSet.has(rid))
    .map((recipientId) => ({
      recipientId,
      type,
      title,
      body,
      eventId,
      readAt: null,
    }));

  if (toCreate.length === 0) return [];

  let inserted = [];
  try {
    inserted = await Notification.insertMany(toCreate, { ordered: false });
  } catch (err) {
    // Ignore duplicate key errors (code 11000) under concurrent calls
    if (err?.insertedDocs) {
      inserted = err.insertedDocs;
    } else if (err?.code !== 11000) {
      throw err;
    }
  }

  const io = getIO();
  if (io) {
    for (const doc of inserted) {
      const json = doc.toJSON ? doc.toJSON() : doc;
      io.to(`user:${String(doc.recipientId)}`).emit('notification:new', json);
    }
    if (tournamentId && inserted[0]) {
      const sample = inserted[0].toJSON ? inserted[0].toJSON() : inserted[0];
      io.to(`tournament:${tournamentId}`).emit('tournament:update', sample);
    }
  }

  return inserted;
}

/**
 * Debounce rapid successive schedule edits (5-second window by default)
 * to prevent notification floods while guaranteeing final state delivery.
 */
export function scheduleDebouncedNotification(debounceKey, payloadFactory, delayMs = 5000) {
  if (pendingDebounces.has(debounceKey)) {
    clearTimeout(pendingDebounces.get(debounceKey));
  }
  const timer = setTimeout(async () => {
    pendingDebounces.delete(debounceKey);
    try {
      const payload = await payloadFactory();
      if (payload) await sendNotifications(payload);
    } catch (err) {
      console.error('Debounced notification failed:', err);
    }
  }, delayMs);
  if (timer.unref) timer.unref();
  pendingDebounces.set(debounceKey, timer);
}

export function clearPendingDebouncedNotifications() {
  for (const timer of pendingDebounces.values()) {
    clearTimeout(timer);
  }
  pendingDebounces.clear();
}
