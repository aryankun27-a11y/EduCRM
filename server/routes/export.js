const express = require('express');
const { getDb } = require('../db');
const { writeAuditLog } = require('../utils/auditLogger');

const router = express.Router();

/**
 * ANTI-EXFILTRATION EXPORT BLOCKER
 * All bulk CSV, JSON, Excel, or dump endpoints unconditionally return HTTP 403 Forbidden
 * and record a CRITICAL red-flagged incident in the immutable audit log.
 */
function blockExportAttempt(formatLabel) {
  return (req, res) => {
    const db = getDb();
    const { user, device, clientIp } = req.securityContext;
    const action = `BLOCKED_EXPORT_${formatLabel}`;

    const auditEntry = writeAuditLog(db, {
      userId: user.id,
      userName: user.name,
      role: user.role,
      deviceId: device.device_token,
      ipAddress: clientIp,
      action,
      severity: 'CRITICAL',
      targetLeadId: null,
      endpoint: `${req.method} ${req.originalUrl}`,
      httpStatus: 403,
      details: {
        format: formatLabel,
        reason: `Bulk ${formatLabel} data export is strictly disabled by EduCRM Anti-Exfiltration Engine.`,
        policy: 'DPDP Act 2023 s.8(5) Safeguards Against Unauthorized Exfiltration',
      },
    });

    return res.status(403).json({
      blocked: true,
      code: 'EXPORT_BLOCKED_ANTI_EXFILTRATION',
      title: `403 Export Blocked — Bulk ${formatLabel} Prohibited`,
      message: `Bulk ${formatLabel} export is permanently disabled to prevent student PII exfiltration under the DPDP Act. This attempt has been logged to the Manager Security Console.`,
      auditId: auditEntry.id,
      timestamp: auditEntry.timestamp,
      policyReference: 'DPDP Act 2023 s.8(5) • EduCRM Zero-Exfiltration Policy',
    });
  };
}

router.all('/csv', blockExportAttempt('CSV'));
router.all('/json', blockExportAttempt('JSON'));
router.all('/bulk', blockExportAttempt('BULK'));
router.all('*', blockExportAttempt('BULK'));

module.exports = router;
