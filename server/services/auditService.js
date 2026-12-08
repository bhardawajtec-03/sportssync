import { AuditLog } from '../models/Notification.js';

export async function logAudit({ actor, action, entity, entityId = '', target = '', before = null, after = null }, session = null) {
  const payload = {
    actorId: actor?._id || actor?.id || null,
    actorName: actor?.name || 'System',
    action,
    entity,
    entityId: entityId ? String(entityId) : '',
    target: target || `${entity}:${entityId}`,
    before,
    after,
  };
  if (session) {
    await AuditLog.create([payload], { session });
  } else {
    await AuditLog.create(payload);
  }
}
