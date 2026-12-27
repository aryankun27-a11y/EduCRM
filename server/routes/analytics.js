const express = require('express');
const config = require('../config');
const { getDb } = require('../db');
const { computeSlaStatus } = require('../utils/piiMasker');
const { requireRole } = require('../middleware/securityGate');

const router = express.Router();

// GET /api/analytics — Manager Conversion Funnel, Channel Volume & Security Posture
router.get('/', requireRole('MANAGER', 'TEAM_LEAD'), (_req, res) => {
  const db = getDb();
  const leads = db.prepare('SELECT * FROM leads').all();
  const interactions = db.prepare('SELECT * FROM interactions').all();
  const counsellors = db
    .prepare("SELECT id, employee_code, name, department FROM users WHERE role = 'COUNSELLOR' AND active = 1 ORDER BY id ASC")
    .all();
  const devices = db.prepare('SELECT device_token, asset_tag, campus_zone, status FROM registered_devices').all();

  const totalLeads = leads.length;

  // Stage counts + cumulative funnel progression
  const stageIndex = Object.fromEntries(config.PIPELINE_STAGES.map((s, i) => [s, i]));
  const funnel = config.PIPELINE_STAGES.map((stage, idx) => {
    const exactCount = leads.filter((l) => l.stage === stage).length;
    const reachedCount = leads.filter((l) => stageIndex[l.stage] >= idx).length;
    const prevReached = idx === 0 ? totalLeads : leads.filter((l) => stageIndex[l.stage] >= idx - 1).length;
    const stepConversionPct = prevReached > 0 ? Math.round((reachedCount / prevReached) * 100) : 0;
    const overallPct = totalLeads > 0 ? Math.round((reachedCount / totalLeads) * 100) : 0;
    return {
      stage,
      currentCount: exactCount,
      reachedCount,
      stepConversionPct,
      overallPct,
    };
  });

  // Counsellor scorecard
  const counsellorPerformance = counsellors.map((c) => {
    const owned = leads.filter((l) => l.assigned_counsellor_id === c.id);
    const visits = owned.filter((l) => stageIndex[l.stage] >= stageIndex['Campus Visit']).length;
    const offered = owned.filter((l) => stageIndex[l.stage] >= stageIndex['Offered']).length;
    const enrolled = owned.filter((l) => l.stage === 'Enrolled').length;
    const slaBreaches = owned.filter((l) => computeSlaStatus(l).breached).length;
    const slaCompliancePct =
      owned.length > 0 ? Math.round(((owned.length - slaBreaches) / owned.length) * 100) : 100;
    const conversionPct = owned.length > 0 ? Math.round((enrolled / owned.length) * 100) : 0;

    return {
      id: c.id,
      employeeCode: c.employee_code,
      name: c.name,
      department: c.department,
      assigned: owned.length,
      visits,
      offered,
      enrolled,
      slaBreaches,
      slaCompliancePct,
      conversionPct,
    };
  });

  // Channel distribution & local PII redaction metrics
  const channelCounts = config.CHANNELS.map((ch) => ({
    channel: ch,
    count: interactions.filter((i) => i.channel === ch).length,
  }));

  const noteRedactions = db.prepare('SELECT COALESCE(SUM(pii_redacted_count), 0) AS cnt FROM lead_notes').get().cnt;
  const totalPiiTokensRedacted =
    interactions.reduce((sum, i) => sum + (i.pii_redacted_count || 0), 0) + (noteRedactions || 0);
  const dpdpConsentedCount = leads.filter((l) => l.dpdp_consent_granted === 1).length;
  const enrolledCount = leads.filter((l) => l.stage === 'Enrolled').length;
  const slaBreachCount = leads.filter((l) => computeSlaStatus(l).breached).length;

  const auditCounts = db
    .prepare(
      `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN severity = 'CRITICAL' THEN 1 ELSE 0 END) AS criticalCount,
        SUM(CASE WHEN action LIKE 'BLOCKED_EXPORT_%' THEN 1 ELSE 0 END) AS blockedExports,
        SUM(CASE WHEN action LIKE 'BLOCKED_OFF_NETWORK%' OR action = 'BLOCKED_UNREGISTERED_DEVICE' THEN 1 ELSE 0 END) AS blockedNetwork
      FROM audit_logs`
    )
    .get();

  res.json({
    kpis: {
      totalLeads,
      enrolledCount,
      overallConversionPct: totalLeads > 0 ? Math.round((enrolledCount / totalLeads) * 100) : 0,
      slaBreachCount,
      unassignedCount: leads.filter((l) => !l.assigned_counsellor_id).length,
      dpdpConsentPct: totalLeads > 0 ? Math.round((dpdpConsentedCount / totalLeads) * 100) : 100,
      totalInteractions: interactions.length,
      totalPiiTokensRedacted,
      externalAiBytesSent: 0,
    },
    funnel,
    counsellorPerformance,
    channelCounts,
    securityPosture: {
      activeDevices: devices.filter((d) => d.status === 'ACTIVE').length,
      revokedDevices: devices.filter((d) => d.status === 'REVOKED').length,
      allowedCidrs: config.OFFICE_ALLOWED_CIDRS,
      totalAuditEntries: auditCounts.total || 0,
      criticalAlerts: auditCounts.criticalCount || 0,
      blockedExports: auditCounts.blockedExports || 0,
      blockedNetworkAttempts: auditCounts.blockedNetwork || 0,
    },
  });
});

module.exports = router;
