const express = require('express');
const { getDb } = require('../db');
const { writeAuditLog, verifyAuditChain } = require('../utils/auditLogger');
const { requireRole } = require('../middleware/securityGate');

const router = express.Router();

// POST /api/audit/client-event — Telemetry for client-side copy-block alerts
router.post('/client-event', (req, res) => {
  const db = getDb();
  const { user, device, clientIp } = req.securityContext;
  const { action = 'COPY_ATTEMPT_BLOCKED', targetLeadId = null, field = 'SENSITIVE_PII_SURFACE' } = req.body || {};

  const allowedClientActions = ['COPY_ATTEMPT_BLOCKED', 'PRINT_ATTEMPT_BLOCKED'];
  const safeAction = allowedClientActions.includes(action) ? action : 'COPY_ATTEMPT_BLOCKED';

  const auditEntry = writeAuditLog(db, {
    userId: user.id,
    userName: user.name,
    role: user.role,
    deviceId: device.device_token,
    ipAddress: clientIp,
    action: safeAction,
    severity: 'WARN',
    targetLeadId: targetLeadId ? String(targetLeadId) : null,
    endpoint: 'POST /api/audit/client-event',
    httpStatus: 200,
    details: { field: String(field).slice(0, 64), clientProtection: 'USER_SELECT_NONE_AND_COPY_INTERCEPT' },
  });

  res.status(201).json({ logged: true, auditId: auditEntry.id });
});

// GET /api/audit — Immutable Security Audit Log (Manager only)
router.get('/', requireRole('MANAGER'), (req, res) => {
  const db = getDb();
  const { severity, action, role, redFlagsOnly, limit = 150 } = req.query;

  let query = 'SELECT * FROM audit_logs WHERE 1=1';
  const params = [];

  if (redFlagsOnly === 'true') {
    query += " AND (severity = 'CRITICAL' OR action LIKE 'BLOCKED_%' OR action LIKE 'RBAC_%')";
  }
  if (severity && ['INFO', 'WARN', 'CRITICAL'].includes(String(severity))) {
    query += ' AND severity = ?';
    params.push(String(severity));
  }
  if (action && String(action).trim()) {
    query += ' AND action = ?';
    params.push(String(action).trim());
  }
  if (role && ['COUNSELLOR', 'TEAM_LEAD', 'MANAGER', 'UNKNOWN'].includes(String(role))) {
    query += ' AND role = ?';
    params.push(String(role));
  }

  const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 500);
  query += ` ORDER BY seq DESC LIMIT ${safeLimit}`;

  const rows = db.prepare(query).all(...params);
  const allStats = db
    .prepare(
      `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN severity = 'CRITICAL' THEN 1 ELSE 0 END) AS criticalCount,
        SUM(CASE WHEN action LIKE 'BLOCKED_EXPORT_%' THEN 1 ELSE 0 END) AS blockedExports,
        SUM(CASE WHEN action LIKE 'BLOCKED_OFF_NETWORK%' OR action = 'BLOCKED_UNREGISTERED_DEVICE' THEN 1 ELSE 0 END) AS blockedNetwork,
        SUM(CASE WHEN action LIKE 'PROXY_ACTION_%' THEN 1 ELSE 0 END) AS proxyActions,
        SUM(CASE WHEN action = 'COPY_ATTEMPT_BLOCKED' THEN 1 ELSE 0 END) AS copyAttempts
      FROM audit_logs`
    )
    .get();

  const entries = rows.map((r) => {
    let details = {};
    try {
      details = JSON.parse(r.details_json || '{}');
    } catch {
      details = {};
    }
    return {
      seq: r.seq,
      id: r.id,
      timestamp: r.timestamp,
      userId: r.user_id,
      userName: r.user_name,
      role: r.role,
      deviceId: r.device_id,
      ipAddress: r.ip_address,
      action: r.action,
      severity: r.severity,
      targetLeadId: r.target_lead_id,
      endpoint: r.endpoint,
      httpStatus: r.http_status,
      details,
      prevHash: r.prev_hash,
      entryHash: r.entry_hash,
    };
  });

  const redFlagAlerts = db
    .prepare(
      `SELECT * FROM audit_logs
       WHERE severity = 'CRITICAL' OR action LIKE 'BLOCKED_%' OR action LIKE 'RBAC_%'
       ORDER BY seq DESC LIMIT 25`
    )
    .all()
    .map((r) => ({
      id: r.id,
      timestamp: r.timestamp,
      userId: r.user_id,
      userName: r.user_name,
      role: r.role,
      deviceId: r.device_id,
      ipAddress: r.ip_address,
      action: r.action,
      severity: r.severity,
      endpoint: r.endpoint,
      httpStatus: r.http_status,
      details: JSON.parse(r.details_json || '{}'),
    }));

  res.json({
    entries,
    redFlagAlerts,
    summary: {
      total: allStats.total || 0,
      criticalCount: allStats.criticalCount || 0,
      blockedExports: allStats.blockedExports || 0,
      blockedNetwork: allStats.blockedNetwork || 0,
      proxyActions: allStats.proxyActions || 0,
      copyAttempts: allStats.copyAttempts || 0,
    },
  });
});

// GET /api/audit/verify — Cryptographically verifies the SHA-256 hash chain
router.get('/verify', requireRole('MANAGER'), (req, res) => {
  const db = getDb();
  const verification = verifyAuditChain(db);
  res.json(verification);
});

module.exports = router;
