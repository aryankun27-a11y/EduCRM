const config = require('../config');
const { getDb } = require('../db');
const { evaluateIpAllowlist, normalizeIp } = require('../utils/cidr');
const { hashSessionToken } = require('../utils/auth');
const { writeAuditLog } = require('../utils/auditLogger');

/**
 * Zero-Trust Device, Office Network & Session Perimeter Gate.
 * Checks ALL THREE:
 *  1) Office Subnet CIDR Allowlist
 *  2) Registered Active Campus Device Token (SQLite device registry)
 *  3) Authenticated Staff Session (Bearer token against sessions table,
 *     with optional demo-header fallback ONLY when ENABLE_DEMO_SIMULATION=true)
 *
 * Perimeter violations return HTTP 403 Forbidden and write a CRITICAL immutable audit event.
 * Missing/expired sessions return HTTP 401 Unauthorized.
 */
function securityGate(req, res, next) {
  // Hardened DPDP zero-trust response headers on all API responses
  res.setHeader('X-Zero-Trust-Perimeter', 'ENFORCED');
  res.setHeader('X-PII-Policy', 'ZERO-RAW-CLIENT-PII; DPDP-ACT-2023-S8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');

  const db = getDb();

  // Resolve actor from Bearer session token first (for audit attribution even on 403 block)
  const authHeader = String(req.headers.authorization || '');
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  let sessionUser = null;
  let sessionExpiredOrInvalid = false;

  if (bearerToken) {
    const tokenHash = hashSessionToken(bearerToken);
    const sessionRow = db
      .prepare(
        `SELECT s.expires_at, u.*
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? AND s.revoked_at IS NULL AND u.active = 1`
      )
      .get(tokenHash);

    if (sessionRow && Date.parse(sessionRow.expires_at) > Date.now()) {
      sessionUser = sessionRow;
    } else {
      sessionExpiredOrInvalid = true;
    }
  }

  let fallbackDemoUser = null;
  if (!sessionUser && !bearerToken && config.ENABLE_DEMO_SIMULATION && req.headers['x-demo-user-id']) {
    fallbackDemoUser = db
      .prepare('SELECT * FROM users WHERE id = ? AND active = 1')
      .get(String(req.headers['x-demo-user-id']));
  }

  const user = sessionUser || fallbackDemoUser;

  // Determine client IP (supports reverse proxies like Render/Railway via trust proxy;
  // allows simulator header ONLY when ENABLE_DEMO_SIMULATION=true)
  let effectiveIp = normalizeIp(req.ip || req.socket.remoteAddress || '127.0.0.1');
  const hasSimulatedIp = Boolean(config.ENABLE_DEMO_SIMULATION && req.headers['x-simulated-ip']);
  if (hasSimulatedIp) {
    effectiveIp = normalizeIp(String(req.headers['x-simulated-ip']));
  }

  const deviceToken = String(req.headers['x-device-token'] || '').trim();

  // Check 1: Office Subnet CIDR Allowlist (also permits verified self-enrolled browser workstations on live networks)
  const ipCheck = evaluateIpAllowlist(effectiveIp, config.OFFICE_ALLOWED_CIDRS);

  // Check 2: Registered Active Device Token
  const device = deviceToken
    ? db
        .prepare("SELECT * FROM registered_devices WHERE device_token = ? AND status = 'ACTIVE'")
        .get(deviceToken)
    : null;

  const deviceAllowed = Boolean(device);
  const enrolledWorkstationPass =
    deviceAllowed &&
    device.enrollment_method === 'ENROLLMENT_CODE' &&
    !hasSimulatedIp;

  const effectiveIpAllowed = ipCheck.allowed || enrolledWorkstationPass;

  if (!effectiveIpAllowed || !deviceAllowed) {
    let violationAction = 'BLOCKED_OFF_NETWORK_ACCESS';
    let violationReason = '';

    if (!effectiveIpAllowed && !deviceAllowed) {
      violationAction = 'BLOCKED_OFF_NETWORK_AND_DEVICE';
      violationReason = `Request originated outside authorized campus subnets (${ipCheck.ip}) from an unregistered device (${deviceToken || 'NONE'}).`;
    } else if (!effectiveIpAllowed) {
      violationAction = 'BLOCKED_OFF_NETWORK_ACCESS';
      violationReason = `Source IP ${ipCheck.ip} is outside authorized campus office CIDR ranges (${config.OFFICE_ALLOWED_CIDRS.join(', ')}).`;
    } else {
      violationAction = 'BLOCKED_UNREGISTERED_DEVICE';
      violationReason = `Device token "${deviceToken || 'MISSING'}" is not enrolled or has been revoked in the campus MDM registry.`;
    }

    const auditEntry = writeAuditLog(db, {
      userId: user ? user.id : 'UNKNOWN',
      userName: user ? user.name : 'Unknown User',
      role: user ? user.role : 'UNKNOWN',
      deviceId: deviceToken || 'UNREGISTERED',
      ipAddress: ipCheck.ip || '0.0.0.0',
      action: violationAction,
      severity: 'CRITICAL',
      endpoint: `${req.method} ${req.originalUrl}`,
      httpStatus: 403,
      details: {
        reason: violationReason,
        ipCheckAllowed: effectiveIpAllowed,
        deviceRegistryAllowed: deviceAllowed,
        allowedCidrs: config.OFFICE_ALLOWED_CIDRS,
      },
    });

    return res.status(403).json({
      blocked: true,
      code: violationAction,
      title: '403 Access Blocked — Zero-Trust Perimeter Violation',
      message: violationReason,
      policyReference: 'DPDP Act 2023 s.8(5) Reasonable Security Safeguards • Campus Perimeter Policy',
      auditId: auditEntry.id,
      timestamp: auditEntry.timestamp,
      checks: {
        ipAllowlist: {
          passed: effectiveIpAllowed,
          observedIp: ipCheck.ip,
          allowedCidrs: config.OFFICE_ALLOWED_CIDRS,
          matchedCidr: ipCheck.matchedCidr || (enrolledWorkstationPass ? 'ENROLLED_WORKSTATION' : null),
        },
        deviceRegistry: {
          passed: deviceAllowed,
          observedToken: deviceToken || 'MISSING',
          status: device ? device.status : 'UNREGISTERED',
        },
      },
      actor: user
        ? { id: user.id, name: user.name, role: user.role, employeeCode: user.employee_code }
        : null,
    });
  }

  // Check 3: Authenticated Session required
  if (!user) {
    return res.status(401).json({
      error: sessionExpiredOrInvalid ? 'SESSION_EXPIRED' : 'AUTH_REQUIRED',
      message: sessionExpiredOrInvalid
        ? 'Your session is invalid or has expired. Please sign in again.'
        : 'Authentication required. Please sign in with your institutional Gmail account.',
    });
  }

  // Record live device activity telemetry for Manager Devices & Sessions monitor
  const nowIso = new Date().toISOString();
  const ua = req.headers['user-agent'] ? String(req.headers['user-agent']).slice(0, 240) : null;
  db.prepare(
    `UPDATE registered_devices
     SET last_seen_at = ?, last_ip = ?, last_user_name = ?, last_user_email = ?,
         user_agent = COALESCE(?, user_agent)
     WHERE device_token = ?`
  ).run(nowIso, ipCheck.ip, user.name, user.email || null, ua, device.device_token);

  req.securityContext = {
    user,
    clientIp: ipCheck.ip,
    matchedCidr: ipCheck.matchedCidr || (enrolledWorkstationPass ? 'ENROLLED_WORKSTATION' : null),
    device,
    verifiedAt: nowIso,
  };

  return next();
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    const ctx = req.securityContext;
    if (!ctx || !ctx.user || !allowedRoles.includes(ctx.user.role)) {
      const db = getDb();
      const auditEntry = writeAuditLog(db, {
        userId: ctx?.user?.id || 'UNKNOWN',
        userName: ctx?.user?.name || 'Unknown',
        role: ctx?.user?.role || 'UNKNOWN',
        deviceId: ctx?.device?.device_token || 'UNKNOWN',
        ipAddress: ctx?.clientIp || '0.0.0.0',
        action: 'RBAC_UNAUTHORIZED_ACCESS',
        severity: 'CRITICAL',
        endpoint: `${req.method} ${req.originalUrl}`,
        httpStatus: 403,
        details: {
          requiredRoles: allowedRoles,
          attemptedRole: ctx?.user?.role || 'NONE',
        },
      });

      return res.status(403).json({
        error: 'RBAC_FORBIDDEN',
        message: `Role "${ctx?.user?.role}" is not permitted to perform this operation.`,
        requiredRoles: allowedRoles,
        auditId: auditEntry.id,
      });
    }
    return next();
  };
}

module.exports = {
  securityGate,
  requireRole,
};
