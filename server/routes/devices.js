const crypto = require('node:crypto');
const express = require('express');
const config = require('../config');
const { getDb } = require('../db');
const { normalizeIp } = require('../utils/cidr');
const { writeAuditLog } = require('../utils/auditLogger');
const { securityGate, requireRole } = require('../middleware/securityGate');

const router = express.Router();

function resolveRequestIp(req) {
  let effectiveIp = normalizeIp(req.ip || req.socket.remoteAddress || '127.0.0.1');
  if (config.ENABLE_DEMO_SIMULATION && req.headers['x-simulated-ip']) {
    effectiveIp = normalizeIp(String(req.headers['x-simulated-ip']));
  }
  return effectiveIp;
}

function summarizeUserAgent(ua) {
  if (!ua || typeof ua !== 'string') return 'Desktop Browser';
  let browser = 'Browser';
  if (ua.includes('Edg/')) browser = 'Edge';
  else if (ua.includes('Chrome/') && !ua.includes('Edg/')) browser = 'Chrome';
  else if (ua.includes('Firefox/')) browser = 'Firefox';
  else if (ua.includes('Safari/') && !ua.includes('Chrome/')) browser = 'Safari';

  let os = 'Desktop';
  if (ua.includes('Windows')) os = 'Windows';
  else if (ua.includes('Mac OS X') || ua.includes('Macintosh')) os = 'macOS';
  else if (ua.includes('Android')) os = 'Android';
  else if (ua.includes('iPhone') || ua.includes('iPad')) os = 'iOS';
  else if (ua.includes('Linux')) os = 'Linux';

  return `${browser} on ${os}`;
}

function serializeDevice(row, activeSessionCount = 0) {
  return {
    deviceToken: row.device_token,
    assetTag: row.asset_tag,
    hostname: row.hostname,
    campusZone: row.campus_zone,
    registeredIp: row.registered_ip,
    lastIp: row.last_ip || row.registered_ip,
    userAgent: row.user_agent || null,
    screenInfo: row.screen_info || null,
    enrollmentMethod: row.enrollment_method || 'MDM_PRESEEDED',
    assignedUserId: row.assigned_user_id || null,
    lastUserName: row.last_user_name || row.assigned_user_name || null,
    lastUserEmail: row.last_user_email || row.assigned_user_email || null,
    status: row.status,
    registeredAt: row.registered_at,
    lastSeenAt: row.last_seen_at || row.registered_at,
    revokedAt: row.revoked_at || null,
    revokedBy: row.revoked_by || null,
    activeSessionCount,
  };
}

// GET /api/devices/status — Pre-auth status probe for the current browser's device token (no PII)
router.get('/status', (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  const db = getDb();
  const deviceToken = String(req.headers['x-device-token'] || '').trim();
  const observedIp = resolveRequestIp(req);

  if (!deviceToken) {
    return res.json({
      registered: false,
      status: 'UNREGISTERED',
      observedIp,
      device: null,
    });
  }

  const row = db
    .prepare('SELECT * FROM registered_devices WHERE device_token = ?')
    .get(deviceToken);

  if (!row) {
    return res.json({
      registered: false,
      status: 'UNREGISTERED',
      observedIp,
      device: null,
    });
  }

  return res.json({
    registered: row.status === 'ACTIVE',
    status: row.status,
    observedIp,
    device: {
      deviceToken: row.device_token,
      assetTag: row.asset_tag,
      hostname: row.hostname,
      campusZone: row.campus_zone,
      enrollmentMethod: row.enrollment_method,
      registeredAt: row.registered_at,
      lastSeenAt: row.last_seen_at || row.registered_at,
      revokedAt: row.revoked_at || null,
    },
  });
});

// POST /api/devices/enroll — Register a real browser/device using the Campus Enrollment Code
router.post('/enroll', (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  const db = getDb();
  const observedIp = resolveRequestIp(req);
  const {
    deviceToken: requestedToken,
    deviceName,
    enrollmentCode,
    campusZone = 'Admissions Workstation',
    browserInfo,
    screenInfo,
  } = req.body || {};

  const submittedCode = String(enrollmentCode || '').trim().toUpperCase();
  const expectedCode = String(config.CAMPUS_ENROLLMENT_CODE || 'CAMPUS-2027').trim().toUpperCase();

  if (!submittedCode || submittedCode !== expectedCode) {
    const auditEntry = writeAuditLog(db, {
      userId: 'UNAUTHENTICATED',
      userName: 'Device Enrollment Request',
      role: 'UNKNOWN',
      deviceId: String(requestedToken || 'UNREGISTERED').slice(0, 48),
      ipAddress: observedIp,
      action: 'DEVICE_ENROLL_FAILED',
      severity: 'WARN',
      endpoint: 'POST /api/devices/enroll',
      httpStatus: 403,
      details: {
        reason: 'Invalid Campus Enrollment Code submitted during device registration.',
      },
    });
    return res.status(403).json({
      error: 'INVALID_ENROLLMENT_CODE',
      message: 'Invalid Campus Enrollment Code. Contact your Admissions Director for the authorized institutional code.',
      auditId: auditEntry.id,
    });
  }

  const ua = String(req.headers['user-agent'] || '').slice(0, 240);
  const detectedSummary = String(browserInfo || summarizeUserAgent(ua)).trim().slice(0, 100);
  const cleanName = String(deviceName || detectedSummary).trim().slice(0, 80);
  const cleanZone = String(campusZone || 'Admissions Workstation').trim().slice(0, 80);
  const cleanScreen = screenInfo ? String(screenInfo).trim().slice(0, 80) : null;

  let finalToken = String(requestedToken || '').trim().toUpperCase();
  if (!/^DEV-[A-Z0-9-]{4,32}$/.test(finalToken)) {
    finalToken = `DEV-WEB-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  }

  const existing = db
    .prepare('SELECT * FROM registered_devices WHERE device_token = ?')
    .get(finalToken);

  if (existing && existing.status === 'REVOKED') {
    const auditEntry = writeAuditLog(db, {
      userId: 'UNAUTHENTICATED',
      userName: 'Revoked Device Re-enroll Attempt',
      role: 'UNKNOWN',
      deviceId: finalToken,
      ipAddress: observedIp,
      action: 'BLOCKED_REVOKED_DEVICE_ENROLL',
      severity: 'CRITICAL',
      endpoint: 'POST /api/devices/enroll',
      httpStatus: 403,
      details: {
        reason: 'Device was explicitly revoked by Admissions Security Admin and cannot self-enroll.',
      },
    });
    return res.status(403).json({
      error: 'DEVICE_REVOKED',
      message: 'This device was revoked by your Admissions Director and cannot self-register. Ask a Manager to re-approve it.',
      auditId: auditEntry.id,
    });
  }

  const now = new Date().toISOString();

  if (existing) {
    db.prepare(
      `UPDATE registered_devices
       SET asset_tag = ?, hostname = ?, campus_zone = ?, last_ip = ?, user_agent = ?, screen_info = ?, last_seen_at = ?
       WHERE device_token = ?`
    ).run(cleanName, detectedSummary, cleanZone, observedIp, ua, cleanScreen, now, finalToken);
  } else {
    db.prepare(
      `INSERT INTO registered_devices (
        device_token, asset_tag, hostname, campus_zone, registered_ip, last_ip,
        user_agent, screen_info, enrollment_method, assigned_user_id,
        status, registered_at, last_seen_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'ENROLLMENT_CODE', NULL, 'ACTIVE', ?, ?)`
    ).run(
      finalToken,
      cleanName,
      detectedSummary,
      cleanZone,
      observedIp,
      observedIp,
      ua,
      cleanScreen,
      now,
      now
    );
  }

  const auditEntry = writeAuditLog(db, {
    userId: 'ENROLLMENT',
    userName: cleanName,
    role: 'UNKNOWN',
    deviceId: finalToken,
    ipAddress: observedIp,
    action: 'DEVICE_ENROLLED',
    severity: 'INFO',
    endpoint: 'POST /api/devices/enroll',
    httpStatus: 201,
    details: {
      deviceToken: finalToken,
      deviceName: cleanName,
      browserSummary: detectedSummary,
      campusZone: cleanZone,
      enrollmentMethod: 'ENROLLMENT_CODE',
    },
  });

  const saved = db.prepare('SELECT * FROM registered_devices WHERE device_token = ?').get(finalToken);
  return res.status(201).json({
    enrolled: true,
    auditId: auditEntry.id,
    device: serializeDevice(saved, 0),
  });
});

// === MANAGER-ONLY LIVE DEVICE & SESSION MONITORING ENDPOINTS ===

// GET /api/devices — List all registered devices & active sessions
router.get('/', securityGate, requireRole('MANAGER'), (req, res) => {
  const db = getDb();
  const currentDeviceToken = req.securityContext.device?.device_token || '';
  const nowIso = new Date().toISOString();

  const deviceRows = db
    .prepare(
      `SELECT d.*, u.name AS assigned_user_name, u.email AS assigned_user_email
       FROM registered_devices d
       LEFT JOIN users u ON u.id = d.assigned_user_id
       ORDER BY
         CASE WHEN d.enrollment_method = 'ENROLLMENT_CODE' THEN 0 ELSE 1 END,
         COALESCE(d.last_seen_at, d.registered_at) DESC`
    )
    .all();

  const activeSessionRows = db
    .prepare(
      `SELECT s.token_hash, s.user_id, s.device_token, s.ip_address, s.created_at, s.expires_at,
              u.name AS user_name, u.email AS user_email, u.role AS user_role, u.employee_code,
              d.asset_tag AS device_name, d.hostname AS browser_summary, d.status AS device_status
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN registered_devices d ON d.device_token = s.device_token
       WHERE s.revoked_at IS NULL AND s.expires_at > ?
       ORDER BY s.created_at DESC`
    )
    .all(nowIso);

  const sessionsByDevice = {};
  for (const s of activeSessionRows) {
    sessionsByDevice[s.device_token] = (sessionsByDevice[s.device_token] || 0) + 1;
  }

  const devices = deviceRows.map((row) => ({
    ...serializeDevice(row, sessionsByDevice[row.device_token] || 0),
    isCurrentDevice: row.device_token === currentDeviceToken,
  }));

  const currentAuthHeader = String(req.headers.authorization || '');
  const currentBearer = currentAuthHeader.startsWith('Bearer ') ? currentAuthHeader.slice(7).trim() : '';
  const currentTokenHash = currentBearer
    ? crypto.createHash('sha256').update(currentBearer).digest('hex')
    : '';

  const activeSessions = activeSessionRows.map((s) => ({
    sessionId: s.token_hash.slice(0, 16),
    userId: s.user_id,
    employeeCode: s.employee_code,
    userName: s.user_name,
    userEmail: s.user_email,
    userRole: s.user_role,
    deviceToken: s.device_token,
    deviceName: s.device_name || s.device_token,
    browserSummary: s.browser_summary || 'Registered Workstation',
    deviceStatus: s.device_status || 'ACTIVE',
    ipAddress: s.ip_address,
    createdAt: s.created_at,
    expiresAt: s.expires_at,
    isCurrentSession: s.token_hash === currentTokenHash,
  }));

  return res.json({
    devices,
    activeSessions,
    enrollmentCodeConfigured: true,
    summary: {
      totalDevices: devices.length,
      activeDevices: devices.filter((d) => d.status === 'ACTIVE').length,
      revokedDevices: devices.filter((d) => d.status === 'REVOKED').length,
      selfEnrolledCount: devices.filter((d) => d.enrollmentMethod === 'ENROLLMENT_CODE').length,
      activeSessionsCount: activeSessions.length,
    },
  });
});

// PATCH /api/devices/:deviceToken/status — Revoke or Re-approve a registered device
router.patch('/:deviceToken/status', securityGate, requireRole('MANAGER'), (req, res) => {
  const db = getDb();
  const { user, device: actorDevice, clientIp } = req.securityContext;
  const targetToken = String(req.params.deviceToken || '').trim();
  const nextStatus = String(req.body?.status || '').toUpperCase();

  if (!['ACTIVE', 'REVOKED'].includes(nextStatus)) {
    return res.status(400).json({ error: 'INVALID_STATUS', message: 'Status must be ACTIVE or REVOKED.' });
  }

  const target = db
    .prepare('SELECT * FROM registered_devices WHERE device_token = ?')
    .get(targetToken);

  if (!target) {
    return res.status(404).json({ error: 'DEVICE_NOT_FOUND', message: `Device ${targetToken} not found.` });
  }

  const now = new Date().toISOString();
  let revokedSessionsCount = 0;

  if (nextStatus === 'REVOKED') {
    db.prepare(
      `UPDATE registered_devices
       SET status = 'REVOKED', revoked_at = ?, revoked_by = ?
       WHERE device_token = ?`
    ).run(now, user.name, targetToken);

    const sessionUpdate = db
      .prepare('UPDATE sessions SET revoked_at = ? WHERE device_token = ? AND revoked_at IS NULL')
      .run(now, targetToken);
    revokedSessionsCount = sessionUpdate.changes || 0;
  } else {
    db.prepare(
      `UPDATE registered_devices
       SET status = 'ACTIVE', revoked_at = NULL, revoked_by = NULL
       WHERE device_token = ?`
    ).run(targetToken);
  }

  const auditEntry = writeAuditLog(db, {
    userId: user.id,
    userName: user.name,
    role: user.role,
    deviceId: actorDevice.device_token,
    ipAddress: clientIp,
    action: nextStatus === 'REVOKED' ? 'DEVICE_REVOKED' : 'DEVICE_REACTIVATED',
    severity: nextStatus === 'REVOKED' ? 'CRITICAL' : 'INFO',
    endpoint: `PATCH /api/devices/${targetToken}/status`,
    httpStatus: 200,
    details: {
      targetDeviceToken: targetToken,
      targetDeviceName: target.asset_tag,
      nextStatus,
      revokedSessionsCount,
    },
  });

  const updated = db.prepare('SELECT * FROM registered_devices WHERE device_token = ?').get(targetToken);
  return res.json({
    updated: true,
    revokedSessionsCount,
    auditId: auditEntry.id,
    device: serializeDevice(updated, 0),
  });
});

// POST /api/devices/sessions/revoke — Force-revoke an active staff session
router.post('/sessions/revoke', securityGate, requireRole('MANAGER'), (req, res) => {
  const db = getDb();
  const { user, device: actorDevice, clientIp } = req.securityContext;
  const sessionId = String(req.body?.sessionId || '').trim();

  if (!sessionId || sessionId.length < 8) {
    return res.status(400).json({ error: 'INVALID_SESSION_ID', message: 'Valid sessionId prefix is required.' });
  }

  const target = db
    .prepare(
      `SELECT s.*, u.name AS user_name
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash LIKE ? AND s.revoked_at IS NULL
       LIMIT 1`
    )
    .get(`${sessionId}%`);

  if (!target) {
    return res.status(404).json({ error: 'SESSION_NOT_FOUND', message: 'Active session not found.' });
  }

  const now = new Date().toISOString();
  db.prepare('UPDATE sessions SET revoked_at = ? WHERE token_hash = ?').run(now, target.token_hash);

  const auditEntry = writeAuditLog(db, {
    userId: user.id,
    userName: user.name,
    role: user.role,
    deviceId: actorDevice.device_token,
    ipAddress: clientIp,
    action: 'SESSION_FORCE_REVOKED',
    severity: 'WARN',
    endpoint: 'POST /api/devices/sessions/revoke',
    httpStatus: 200,
    details: {
      targetUserId: target.user_id,
      targetUserName: target.user_name,
      targetDeviceToken: target.device_token,
    },
  });

  return res.json({
    revoked: true,
    auditId: auditEntry.id,
  });
});

module.exports = router;
