const express = require('express');
const config = require('../config');
const { getDb } = require('../db');
const { evaluateIpAllowlist, normalizeIp } = require('../utils/cidr');
const {
  verifyPassword,
  generateSessionToken,
  hashSessionToken,
  getSessionExpiryIso,
} = require('../utils/auth');
const { writeAuditLog } = require('../utils/auditLogger');

const router = express.Router();

function resolveUserDevice(db, userId) {
  return db
    .prepare(
      `SELECT device_token AS defaultDeviceToken, registered_ip AS defaultOfficeIp, asset_tag AS assetTag, campus_zone AS campusZone
       FROM registered_devices
       WHERE assigned_user_id = ? AND status = 'ACTIVE'
       LIMIT 1`
    )
    .get(userId);
}

function serializeUser(db, userRow) {
  const dev = resolveUserDevice(db, userRow.id);
  return {
    id: userRow.id,
    employeeCode: userRow.employee_code,
    name: userRow.name,
    email: userRow.email,
    role: userRow.role,
    department: userRow.department,
    campus: userRow.campus,
    defaultDeviceToken: dev?.defaultDeviceToken || 'DEV-BLR-ADM-04',
    defaultOfficeIp: dev?.defaultOfficeIp || '10.24.16.42',
    assetTag: dev?.assetTag || 'BLR-PC-104',
    campusZone: dev?.campusZone || 'Block A • Admissions Cell',
  };
}

function checkLoginPerimeter(req, db) {
  let effectiveIp = normalizeIp(req.ip || req.socket.remoteAddress || '127.0.0.1');
  const hasSimulatedIp = Boolean(config.ENABLE_DEMO_SIMULATION && req.headers['x-simulated-ip']);
  if (hasSimulatedIp) {
    effectiveIp = normalizeIp(String(req.headers['x-simulated-ip']));
  }
  const deviceToken = String(req.headers['x-device-token'] || '').trim();
  const ipCheck = evaluateIpAllowlist(effectiveIp, config.OFFICE_ALLOWED_CIDRS);
  const deviceRecord = deviceToken
    ? db.prepare('SELECT * FROM registered_devices WHERE device_token = ?').get(deviceToken)
    : null;
  const device = deviceRecord && deviceRecord.status === 'ACTIVE' ? deviceRecord : null;
  const enrolledWorkstationPass =
    Boolean(device) &&
    device.enrollment_method === 'ENROLLMENT_CODE' &&
    !hasSimulatedIp;

  return {
    ipCheck: {
      ...ipCheck,
      allowed: ipCheck.allowed || enrolledWorkstationPass,
      matchedCidr: ipCheck.matchedCidr || (enrolledWorkstationPass ? 'ENROLLED_WORKSTATION' : null),
    },
    device,
    deviceStatus: deviceRecord ? deviceRecord.status : 'UNREGISTERED',
    deviceToken,
  };
}

// GET /api/auth/demo-accounts — Non-sensitive demo login presets (only when demo simulation is enabled)
router.get('/demo-accounts', (_req, res) => {
  if (!config.ENABLE_DEMO_SIMULATION) {
    return res.json({ enabled: false, accounts: [] });
  }
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT u.id, u.employee_code AS employeeCode, u.name, u.email, u.role, u.department,
              d.device_token AS defaultDeviceToken, d.registered_ip AS defaultOfficeIp
       FROM users u
       LEFT JOIN registered_devices d ON d.assigned_user_id = u.id AND d.status = 'ACTIVE'
       WHERE u.active = 1
       ORDER BY CASE u.role WHEN 'COUNSELLOR' THEN 1 WHEN 'TEAM_LEAD' THEN 2 ELSE 3 END, u.id ASC`
    )
    .all();

  return res.json({
    enabled: true,
    demoPasswordHint: 'EduCRM@2027',
    accounts: rows,
  });
});

// POST /api/auth/login — Real Gmail + Password authentication with Zero-Trust perimeter check
router.post('/login', (req, res) => {
  res.setHeader('X-Zero-Trust-Perimeter', 'ENFORCED');
  res.setHeader('X-PII-Policy', 'ZERO-RAW-CLIENT-PII; DPDP-ACT-2023-S8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');

  const db = getDb();
  const { email, password } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();

  // Enforce campus perimeter on login as well
  const { ipCheck, device, deviceStatus, deviceToken } = checkLoginPerimeter(req, db);
  if (!ipCheck.allowed || !device) {
    let violationAction = 'BLOCKED_OFF_NETWORK_ACCESS';
    let violationReason = '';
    if (!ipCheck.allowed && !device) {
      violationAction = 'BLOCKED_OFF_NETWORK_AND_DEVICE';
      violationReason = `Login rejected: source IP (${ipCheck.ip}) is outside campus subnets and device (${deviceToken || 'NONE'}) is ${deviceStatus.toLowerCase()}.`;
    } else if (!ipCheck.allowed) {
      violationAction = 'BLOCKED_OFF_NETWORK_ACCESS';
      violationReason = `Login rejected: source IP ${ipCheck.ip} is outside authorized campus CIDR ranges (${config.OFFICE_ALLOWED_CIDRS.join(', ')}).`;
    } else if (deviceStatus === 'REVOKED') {
      violationAction = 'BLOCKED_REVOKED_DEVICE';
      violationReason = `Login rejected: device "${deviceToken}" has been revoked by the Admissions Security Admin.`;
    } else {
      violationAction = 'BLOCKED_UNREGISTERED_DEVICE';
      violationReason = `Login rejected: this browser/device ("${deviceToken || 'UNREGISTERED'}") is not registered. Enroll this device with your Campus Enrollment Code before signing in.`;
    }

    const auditEntry = writeAuditLog(db, {
      userId: 'UNAUTHENTICATED',
      userName: cleanEmail ? 'Staff Sign-in Attempt' : 'Unknown Actor',
      role: 'UNKNOWN',
      deviceId: deviceToken || 'UNREGISTERED',
      ipAddress: ipCheck.ip || '0.0.0.0',
      action: violationAction,
      severity: 'CRITICAL',
      endpoint: 'POST /api/auth/login',
      httpStatus: 403,
      details: {
        reason: violationReason,
        stage: 'PRE_AUTH_PERIMETER_CHECK',
      },
    });

    return res.status(403).json({
      blocked: true,
      code: violationAction,
      title:
        deviceStatus === 'REVOKED'
          ? '403 Sign-In Blocked — Device Revoked'
          : !device
            ? '403 Sign-In Blocked — Unregistered Device'
            : '403 Sign-In Blocked — Zero-Trust Perimeter Violation',
      message: violationReason,
      policyReference: 'DPDP Act 2023 s.8(5) Reasonable Security Safeguards • Campus Perimeter Policy',
      auditId: auditEntry.id,
      timestamp: auditEntry.timestamp,
      checks: {
        ipAllowlist: {
          passed: ipCheck.allowed,
          observedIp: ipCheck.ip,
          allowedCidrs: config.OFFICE_ALLOWED_CIDRS,
          matchedCidr: ipCheck.matchedCidr,
        },
        deviceRegistry: {
          passed: Boolean(device),
          observedToken: deviceToken || 'MISSING',
          status: deviceStatus,
        },
      },
    });
  }

  if (!cleanEmail || !password) {
    return res.status(400).json({
      error: 'CREDENTIALS_REQUIRED',
      message: 'Please enter both your authorized Gmail address and password.',
    });
  }

  const userRow = db
    .prepare('SELECT * FROM users WHERE LOWER(email) = ? AND active = 1')
    .get(cleanEmail);

  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    const auditEntry = writeAuditLog(db, {
      userId: userRow ? userRow.id : 'UNAUTHENTICATED',
      userName: userRow ? userRow.name : 'Unknown Sign-in Attempt',
      role: userRow ? userRow.role : 'UNKNOWN',
      deviceId: device.device_token,
      ipAddress: ipCheck.ip,
      action: 'LOGIN_FAILED',
      severity: 'WARN',
      endpoint: 'POST /api/auth/login',
      httpStatus: 401,
      details: {
        reason: 'Invalid Gmail address or password.',
      },
    });

    return res.status(401).json({
      error: 'INVALID_CREDENTIALS',
      message: 'Invalid Gmail address or password. Please verify your institutional credentials.',
      auditId: auditEntry.id,
    });
  }

  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date().toISOString();
  const expiresAt = getSessionExpiryIso();

  const userProfile = serializeUser(db, userRow);
  const boundDeviceToken = device.device_token;

  db.prepare(
    `INSERT INTO sessions (token_hash, user_id, device_token, ip_address, created_at, expires_at, revoked_at)
     VALUES (?, ?, ?, ?, ?, ?, NULL)`
  ).run(tokenHash, userRow.id, boundDeviceToken, ipCheck.ip, now, expiresAt);

  // Update real device telemetry on login
  const ua = req.headers['user-agent'] ? String(req.headers['user-agent']).slice(0, 240) : null;
  db.prepare(
    `UPDATE registered_devices
     SET last_seen_at = ?, last_ip = ?, last_user_name = ?, last_user_email = ?,
         user_agent = COALESCE(?, user_agent)
     WHERE device_token = ?`
  ).run(now, ipCheck.ip, userRow.name, userRow.email, ua, boundDeviceToken);

  const auditEntry = writeAuditLog(db, {
    userId: userRow.id,
    userName: userRow.name,
    role: userRow.role,
    deviceId: boundDeviceToken,
    ipAddress: ipCheck.ip,
    action: 'LOGIN_SUCCESS',
    severity: 'INFO',
    endpoint: 'POST /api/auth/login',
    httpStatus: 200,
    details: {
      authMethod: 'GMAIL_PASSWORD_SESSION',
      deviceName: device.asset_tag,
      matchedCidr: ipCheck.matchedCidr,
      sessionExpiresAt: expiresAt,
    },
  });

  return res.json({
    authenticated: true,
    token: rawToken,
    expiresAt,
    auditId: auditEntry.id,
    observedIp: ipCheck.ip,
    activeDevice: {
      deviceToken: device.device_token,
      assetTag: device.asset_tag,
      hostname: device.hostname,
      campusZone: device.campus_zone,
    },
    user: userProfile,
  });
});

// GET /api/auth/me — Verify current active session
router.get('/me', (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  const db = getDb();
  const authHeader = String(req.headers.authorization || '');
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!token) {
    return res.status(401).json({ error: 'AUTH_REQUIRED', message: 'Not signed in.' });
  }

  const { ipCheck, device, deviceToken } = checkLoginPerimeter(req, db);
  if (!ipCheck.allowed || !device) {
    return res.status(403).json({
      blocked: true,
      code: !ipCheck.allowed && !device ? 'BLOCKED_OFF_NETWORK_AND_DEVICE' : !ipCheck.allowed ? 'BLOCKED_OFF_NETWORK_ACCESS' : 'BLOCKED_UNREGISTERED_DEVICE',
      title: '403 Access Blocked — Zero-Trust Perimeter Violation',
      message: 'Active session blocked because current IP or workstation failed campus verification.',
      checks: {
        ipAllowlist: {
          passed: ipCheck.allowed,
          observedIp: ipCheck.ip,
          allowedCidrs: config.OFFICE_ALLOWED_CIDRS,
          matchedCidr: ipCheck.matchedCidr,
        },
        deviceRegistry: {
          passed: Boolean(device),
          observedToken: deviceToken || 'MISSING',
          status: device ? device.status : 'UNREGISTERED',
        },
      },
    });
  }

  const tokenHash = hashSessionToken(token);
  const session = db
    .prepare(
      `SELECT s.*, u.id AS uid, u.employee_code, u.name, u.email, u.role, u.department, u.campus
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.revoked_at IS NULL AND u.active = 1`
    )
    .get(tokenHash);

  if (!session || Date.parse(session.expires_at) <= Date.now()) {
    return res.status(401).json({ error: 'SESSION_EXPIRED', message: 'Your session has expired. Please sign in again.' });
  }

  return res.json({
    authenticated: true,
    expiresAt: session.expires_at,
    observedIp: ipCheck.ip,
    activeDevice: {
      deviceToken: device.device_token,
      assetTag: device.asset_tag,
      hostname: device.hostname,
      campusZone: device.campus_zone,
    },
    user: serializeUser(db, {
      id: session.uid,
      employee_code: session.employee_code,
      name: session.name,
      email: session.email,
      role: session.role,
      department: session.department,
      campus: session.campus,
    }),
  });
});

// POST /api/auth/logout — Revoke active session token and record immutable audit log
router.post('/logout', (req, res) => {
  const db = getDb();
  const authHeader = String(req.headers.authorization || '');
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (token) {
    const tokenHash = hashSessionToken(token);
    const session = db
      .prepare(
        `SELECT s.*, u.name, u.role
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? AND s.revoked_at IS NULL`
      )
      .get(tokenHash);

    if (session) {
      const now = new Date().toISOString();
      db.prepare('UPDATE sessions SET revoked_at = ? WHERE token_hash = ?').run(now, tokenHash);
      writeAuditLog(db, {
        userId: session.user_id,
        userName: session.name,
        role: session.role,
        deviceId: session.device_token,
        ipAddress: session.ip_address,
        action: 'LOGOUT',
        severity: 'INFO',
        endpoint: 'POST /api/auth/logout',
        httpStatus: 200,
        details: { sessionRevoked: true },
      });
    }
  }

  return res.json({ loggedOut: true });
});

module.exports = router;
