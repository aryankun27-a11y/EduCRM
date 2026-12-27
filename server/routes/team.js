const express = require('express');
const { getDb } = require('../db');
const { serializeLead, computeSlaStatus } = require('../utils/piiMasker');
const { writeAuditLog } = require('../utils/auditLogger');
const { requireRole } = require('../middleware/securityGate');

const router = express.Router();

// GET /api/team/overview — Counsellor workload, queue stats, round-robin pointer
router.get('/overview', requireRole('TEAM_LEAD', 'MANAGER'), (_req, res) => {
  const db = getDb();
  const counsellors = db
    .prepare("SELECT id, employee_code, name, department, campus FROM users WHERE role = 'COUNSELLOR' AND active = 1 ORDER BY id ASC")
    .all();

  const allLeads = db.prepare('SELECT * FROM leads').all();
  const stateRow = db.prepare("SELECT value FROM system_state WHERE key = 'round_robin_index'").get();
  const rrIndex = stateRow && counsellors.length > 0 ? Number(stateRow.value) % counsellors.length : 0;

  const workload = counsellors.map((c, idx) => {
    const owned = allLeads.filter((l) => l.assigned_counsellor_id === c.id);
    const slaBreached = owned.filter((l) => computeSlaStatus(l).breached).length;
    const enrolled = owned.filter((l) => l.stage === 'Enrolled').length;
    const newCount = owned.filter((l) => l.stage === 'New').length;
    return {
      id: c.id,
      employeeCode: c.employee_code,
      name: c.name,
      department: c.department,
      assignedCount: owned.length,
      newCount,
      enrolledCount: enrolled,
      slaBreachedCount: slaBreached,
      isNextRoundRobin: idx === rrIndex,
    };
  });

  const unassignedLeads = allLeads.filter((l) => !l.assigned_counsellor_id);
  const totalSlaBreaches = allLeads.filter((l) => computeSlaStatus(l).breached).length;

  return res.json({
    counsellors: workload,
    unassignedCount: unassignedLeads.length,
    totalLeads: allLeads.length,
    totalSlaBreaches,
    nextRoundRobinCounsellor: counsellors[rrIndex] || null,
  });
});

// POST /api/team/round-robin — Allocate unassigned leads evenly across counsellors
router.post('/round-robin', requireRole('TEAM_LEAD', 'MANAGER'), (req, res) => {
  const db = getDb();
  const { user, device, clientIp } = req.securityContext;
  const { leadIds } = req.body || {};

  const counsellors = db
    .prepare("SELECT id, employee_code, name FROM users WHERE role = 'COUNSELLOR' AND active = 1 ORDER BY id ASC")
    .all();

  if (counsellors.length === 0) {
    return res.status(400).json({ error: 'NO_ACTIVE_COUNSELLORS', message: 'No active counsellors available.' });
  }

  let unassigned;
  if (Array.isArray(leadIds) && leadIds.length > 0) {
    const placeholders = leadIds.map(() => '?').join(',');
    unassigned = db
      .prepare(`SELECT * FROM leads WHERE assigned_counsellor_id IS NULL AND id IN (${placeholders}) ORDER BY created_at ASC`)
      .all(...leadIds);
  } else {
    unassigned = db
      .prepare('SELECT * FROM leads WHERE assigned_counsellor_id IS NULL ORDER BY created_at ASC')
      .all();
  }

  if (unassigned.length === 0) {
    return res.json({ allocatedCount: 0, allocations: [], message: 'No unassigned leads currently in queue.' });
  }

  const stateRow = db.prepare("SELECT value FROM system_state WHERE key = 'round_robin_index'").get();
  let rrIdx = stateRow ? Number(stateRow.value) % counsellors.length : 0;

  const now = new Date().toISOString();
  const updateStmt = db.prepare('UPDATE leads SET assigned_counsellor_id = ?, updated_at = ? WHERE id = ?');
  const allocations = [];

  for (const lead of unassigned) {
    const chosen = counsellors[rrIdx];
    updateStmt.run(chosen.id, now, lead.id);
    allocations.push({
      leadId: lead.id,
      leadName: lead.full_name,
      assignedToId: chosen.id,
      assignedToCode: chosen.employee_code,
      assignedToName: chosen.name,
    });
    rrIdx = (rrIdx + 1) % counsellors.length;
  }

  db.prepare("INSERT OR REPLACE INTO system_state (key, value) VALUES ('round_robin_index', ?)").run(
    String(rrIdx)
  );

  const auditEntry = writeAuditLog(db, {
    userId: user.id,
    userName: user.name,
    role: user.role,
    deviceId: device.device_token,
    ipAddress: clientIp,
    action: 'ROUND_ROBIN_ASSIGN',
    severity: 'INFO',
    targetLeadId: allocations.length === 1 ? allocations[0].leadId : null,
    endpoint: 'POST /api/team/round-robin',
    httpStatus: 200,
    details: {
      allocatedCount: allocations.length,
      assignments: allocations.map((a) => `${a.leadId}->${a.assignedToCode}`),
      nextPointerCounsellor: counsellors[rrIdx].employee_code,
    },
  });

  return res.json({
    allocatedCount: allocations.length,
    allocations,
    nextRoundRobinCounsellor: counsellors[rrIdx],
    auditId: auditEntry.id,
  });
});

// POST /api/team/reassign — Reassign a specific lead to a chosen counsellor
router.post('/reassign', requireRole('TEAM_LEAD', 'MANAGER'), (req, res) => {
  const db = getDb();
  const { user, device, clientIp } = req.securityContext;
  const { leadId, toCounsellorId, reason = 'Workload rebalancing' } = req.body || {};

  if (!leadId || !toCounsellorId) {
    return res.status(400).json({ error: 'MISSING_FIELDS', message: 'leadId and toCounsellorId are required.' });
  }

  const lead = db.prepare('SELECT * FROM leads WHERE id = ?').get(String(leadId));
  if (!lead) {
    return res.status(404).json({ error: 'LEAD_NOT_FOUND', message: `Lead ${leadId} not found.` });
  }

  const targetCounsellor = db
    .prepare("SELECT id, employee_code, name FROM users WHERE id = ? AND role = 'COUNSELLOR' AND active = 1")
    .get(String(toCounsellorId));

  if (!targetCounsellor) {
    return res.status(404).json({ error: 'COUNSELLOR_NOT_FOUND', message: 'Target counsellor not found.' });
  }

  const now = new Date().toISOString();
  db.prepare('UPDATE leads SET assigned_counsellor_id = ?, updated_at = ? WHERE id = ?').run(
    targetCounsellor.id,
    now,
    lead.id
  );

  const auditEntry = writeAuditLog(db, {
    userId: user.id,
    userName: user.name,
    role: user.role,
    deviceId: device.device_token,
    ipAddress: clientIp,
    action: 'LEAD_REASSIGN',
    severity: 'INFO',
    targetLeadId: lead.id,
    endpoint: 'POST /api/team/reassign',
    httpStatus: 200,
    details: {
      fromCounsellorId: lead.assigned_counsellor_id || 'UNASSIGNED',
      toCounsellorId: targetCounsellor.id,
      toCounsellorCode: targetCounsellor.employee_code,
      reason: String(reason).slice(0, 140),
    },
  });

  const updatedLead = db.prepare('SELECT * FROM leads WHERE id = ?').get(lead.id);
  const users = db.prepare('SELECT id, employee_code, name FROM users').all();
  const counsellorMap = Object.fromEntries(users.map((u) => [u.id, u]));
  const count = db.prepare('SELECT COUNT(*) AS cnt FROM interactions WHERE lead_id = ?').get(lead.id).cnt;

  return res.json({
    reassigned: true,
    auditId: auditEntry.id,
    lead: serializeLead(updatedLead, counsellorMap, count),
  });
});

module.exports = router;
