'use strict';
const { query } = require('../config/db');

/**
 * Middleware factory: Log audit events to audit_logs table
 * @param {string} action - The action being performed
 * @param {string} entityType - The type of entity being acted upon
 * @param {Function} getEntityId - Function to extract entity ID from req (optional)
 * @param {Function} getDetails - Function to build detail object from req/res (optional)
 */
const auditLog = (action, entityType, getEntityId = null, getDetails = null) => {
  return async (req, res, next) => {
    // Store original json method to intercept response
    const originalJson = res.json.bind(res);

    res.json = async function (body) {
      // Only log successful operations (2xx responses)
      if (res.statusCode >= 200 && res.statusCode < 300 && req.user) {
        try {
          const entityId = getEntityId ? getEntityId(req, body) : null;
          const details = getDetails ? getDetails(req, body) : null;

          await query(
            `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, user_agent)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
              req.user.id,
              action,
              entityType,
              entityId,
              details ? JSON.stringify(details) : null,
              req.ip || req.connection?.remoteAddress || null,
              req.headers['user-agent'] || null,
            ]
          );
        } catch (logErr) {
          // Don't fail the request if audit logging fails
          console.error('[AuditLog] Failed to write audit log:', logErr.message);
        }
      }
      return originalJson(body);
    };

    next();
  };
};

/**
 * Direct function to write an audit log entry
 * Used in controllers/services where middleware approach isn't practical
 */
const writeAuditLog = async ({
  userId,
  action,
  entityType,
  entityId = null,
  details = null,
  ipAddress = null,
  userAgent = null,
}) => {
  try {
    await query(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, user_agent)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        userId,
        action,
        entityType,
        entityId,
        details ? JSON.stringify(details) : null,
        ipAddress,
        userAgent,
      ]
    );
  } catch (err) {
    console.error('[AuditLog] Failed to write audit log:', err.message);
  }
};

module.exports = { auditLog, writeAuditLog };
