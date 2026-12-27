const express = require('express');
const config = require('../config');
const { getDb } = require('../db');
const { serializeLead, serializeInteraction, redactFreeText } = require('../utils/piiMasker');
const { writeAuditLog } = require('../utils/auditLogger');
const { requireRole } = require('../middleware/securityGate');

const router = express.Router();

function getCounsellorMap(db) {
  const rows = db.prepare('SELECT id, employee_code, name, role, department FROM users').all();
  const map = {};
  for (const r of rows) map[r.id] = r;
  return map;
}

function getInteractionCounts(db) {
  const rows = db.prepare('SELECT lead_id, COUNT(*) AS cnt FROM interactions GROUP BY lead_id').all();
  const map = {};
  for (const r of rows) map[r.lead_id] = r.cnt;
  return map;
}

// GET /api/leads — Strictly masked, RBAC-scoped list of leads
router.get('/', (req, res) => {
  const db = getDb();
  const { user } = req.securityContext;
  const { stage, counsellorId, unassignedOnly, slaBreachedOnly, search } = req.query;

  let query = 'SELECT * FROM leads WHERE 1=1';
  const params = [];

  // STRICT ROW-LEVEL RBAC: Counsellors ONLY see their own assigned leads
  if (user.role === 'COUNSELLOR') {
    query += ' AND assigned_counsellor_id = ?';
    params.push(user.id);
  } else {
    if (unassignedOnly === 'true') {
      query += ' AND assigned_counsellor_id IS NULL';
    } else if (counsellorId) {
      query += ' AND assigned_counsellor_id = ?';
      params.push(String(counsellorId));
    }
  }

  if (stage && config.PIPELINE_STAGES.includes(String(stage))) {
    query += ' AND stage = ?';
    params.push(String(stage));
  }

  // Search strictly excludes raw phone/email columns so raw PII can never be probed/enumerated
  if (search && String(search).trim()) {
    const term = `%${String(search).trim()}%`;
    query += ' AND (id LIKE ? OR full_name LIKE ? OR city LIKE ? OR state LIKE ? OR program_interest LIKE ? OR entrance_exam LIKE ?)';
    params.push(term, term, term, term, term, term);
  }

  query += ' ORDER BY updated_at DESC';

  const rows = db.prepare(query).all(...params);
  const counsellorMap = getCounsellorMap(db);
  const countMap = getInteractionCounts(db);

  let serialized = rows.map((row) => serializeLead(row, counsellorMap, countMap[row.id] || 0));

  if (slaBreachedOnly === 'true') {
    serialized = serialized.filter((l) => l.sla.breached);
  }

  const stageCounts = {};
  for (const s of config.PIPELINE_STAGES) stageCounts[s] = 0;
  for (const l of serialized) {
    stageCounts[l.stage] = (stageCounts[l.stage] || 0) + 1;
  }

  return res.json({
    leads: serialized,
    total: serialized.length,
    stageCounts,
    slaBreachedCount: serialized.filter((l) => l.sla.breached).length,
    unassignedCount: serialized.filter((l) => !l.assignedCounsellorId).length,
    rbacScope: user.role === 'COUNSELLOR' ? 'ASSIGNED_ONLY' : 'ALL_CAMPUS_LEADS',
  });
});

// GET /api/leads/:id — Masked lead detail + chronological omnichannel timeline + LEAD_VIEW audit log
router.get('/:id', (req, res) => {
  const db = getDb();
  const { user, device, clientIp } = req.securityContext;
  const leadId = String(req.params.id);

  const row = db.prepare('SELECT * FROM leads WHERE id = ?').get(leadId);
  if (!row) {
    return res.status(404).json({ error: 'LEAD_NOT_FOUND', message: `Lead ${leadId} not found.` });
  }

  // Row-level RBAC check for Counsellors
  if (user.role === 'COUNSELLOR' && row.assigned_counsellor_id !== user.id) {
    const auditEntry = writeAuditLog(db, {
      userId: user.id,
      userName: user.name,
      role: user.role,
      deviceId: device.device_token,
      ipAddress: clientIp,
      action: 'RBAC_UNAUTHORIZED_LEAD_VIEW',
      severity: 'CRITICAL',
      targetLeadId: leadId,
      endpoint: `GET /api/leads/${leadId}`,
      httpStatus: 403,
      details: { reason: 'Counsellor attempted to view lead assigned to another staff member.' },
    });
    return res.status(403).json({
      error: 'RBAC_FORBIDDEN',
      message: 'You are only authorized to view leads assigned to you.',
      auditId: auditEntry.id,
    });
  }

  const interactions = db
    .prepare('SELECT * FROM interactions WHERE lead_id = ? ORDER BY occurred_at DESC')
    .all(leadId)
    .map(serializeInteraction);

  const notes = db
    .prepare('SELECT * FROM lead_notes WHERE lead_id = ? ORDER BY created_at DESC')
    .all(leadId)
    .map((n) => ({
      id: n.id,
      leadId: n.lead_id,
      authorId: n.author_id,
      authorName: n.author_name,
      authorRole: n.author_role,
      redactedNote: n.redacted_note,
      piiRedactedCount: n.pii_redacted_count || 0,
      followUpAt: n.follow_up_at || null,
      followUpLabel: n.follow_up_label || null,
      completed: Boolean(n.completed),
      createdAt: n.created_at,
      updatedAt: n.updated_at,
    }));

  const counsellorMap = getCounsellorMap(db);
  const maskedLead = serializeLead(row, counsellorMap, interactions.length);

  writeAuditLog(db, {
    userId: user.id,
    userName: user.name,
    role: user.role,
    deviceId: device.device_token,
    ipAddress: clientIp,
    action: 'LEAD_VIEW',
    severity: 'INFO',
    targetLeadId: leadId,
    endpoint: `GET /api/leads/${leadId}`,
    httpStatus: 200,
    details: {
      stage: row.stage,
      interactionCount: interactions.length,
      piiMaskingEnforced: true,
    },
  });

  return res.json({
    lead: maskedLead,
    timeline: interactions,
    notes,
  });
});

// PATCH /api/leads/:id/stage — Update pipeline stage
router.patch('/:id/stage', (req, res) => {
  const db = getDb();
  const { user, device, clientIp } = req.securityContext;
  const leadId = String(req.params.id);
  const { stage } = req.body || {};

  if (!stage || !config.PIPELINE_STAGES.includes(stage)) {
    return res.status(400).json({
      error: 'INVALID_STAGE',
      message: `Stage must be one of: ${config.PIPELINE_STAGES.join(', ')}`,
    });
  }

  const row = db.prepare('SELECT * FROM leads WHERE id = ?').get(leadId);
  if (!row) {
    return res.status(404).json({ error: 'LEAD_NOT_FOUND', message: `Lead ${leadId} not found.` });
  }

  if (user.role === 'COUNSELLOR' && row.assigned_counsellor_id !== user.id) {
    return res.status(403).json({
      error: 'RBAC_FORBIDDEN',
      message: 'Counsellors may only advance stages on their own assigned leads.',
    });
  }

  const now = new Date().toISOString();
  const firstContactedAt =
    !row.first_contacted_at && stage !== 'New' ? now : row.first_contacted_at;

  db.prepare(
    `UPDATE leads
     SET stage = ?, updated_at = ?, first_contacted_at = ?
     WHERE id = ?`
  ).run(stage, now, firstContactedAt, leadId);

  writeAuditLog(db, {
    userId: user.id,
    userName: user.name,
    role: user.role,
    deviceId: device.device_token,
    ipAddress: clientIp,
    action: 'STAGE_CHANGE',
    severity: 'INFO',
    targetLeadId: leadId,
    endpoint: `PATCH /api/leads/${leadId}/stage`,
    httpStatus: 200,
    details: { fromStage: row.stage, toStage: stage },
  });

  const updated = db.prepare('SELECT * FROM leads WHERE id = ?').get(leadId);
  const counsellorMap = getCounsellorMap(db);
  const count = db.prepare('SELECT COUNT(*) AS cnt FROM interactions WHERE lead_id = ?').get(leadId).cnt;

  return res.json({
    lead: serializeLead(updated, counsellorMap, count),
  });
});

// POST /api/leads — Capture new student lead (Team Lead / Manager) with mandatory DPDP consent
router.post('/', requireRole('TEAM_LEAD', 'MANAGER'), (req, res) => {
  const db = getDb();
  const { user, device, clientIp } = req.securityContext;
  const {
    fullName,
    phoneRaw,
    emailRaw,
    guardianName,
    guardianPhoneRaw,
    city,
    state,
    programInterest,
    degreeLevel = 'UG',
    entranceExam = 'CUET-UG Pending',
    source = 'Campus Walk-in',
    priority = 'MEDIUM',
    assignedCounsellorId = null,
    autoAssignRoundRobin = false,
    dpdpConsentGranted = false,
  } = req.body || {};

  if (!dpdpConsentGranted) {
    return res.status(400).json({
      error: 'DPDP_CONSENT_REQUIRED',
      message: 'Explicit applicant consent under DPDP Act Section 6 is mandatory before storing student personal data.',
    });
  }

  if (!fullName || !phoneRaw || !emailRaw || !city || !state || !programInterest) {
    return res.status(400).json({
      error: 'MISSING_FIELDS',
      message: 'Required fields: fullName, phoneRaw, emailRaw, city, state, programInterest.',
    });
  }

  let finalCounsellorId = assignedCounsellorId || null;

  if (autoAssignRoundRobin && !finalCounsellorId) {
    const counsellors = db
      .prepare("SELECT id FROM users WHERE role = 'COUNSELLOR' AND active = 1 ORDER BY id ASC")
      .all();
    if (counsellors.length > 0) {
      const stateRow = db.prepare("SELECT value FROM system_state WHERE key = 'round_robin_index'").get();
      const idx = stateRow ? Number(stateRow.value) % counsellors.length : 0;
      finalCounsellorId = counsellors[idx].id;
      db.prepare("INSERT OR REPLACE INTO system_state (key, value) VALUES ('round_robin_index', ?)").run(
        String((idx + 1) % counsellors.length)
      );
    }
  }

  // Generate next LD-10xx ID
  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM leads').get();
  const newId = `LD-${1001 + countRow.cnt}`;
  const now = new Date().toISOString();
  const retentionUntil = new Date(Date.now() + 365 * 86400 * 1000).toISOString();

  db.prepare(
    `INSERT INTO leads (
      id, full_name, phone_raw, email_raw, guardian_name, guardian_phone_raw,
      city, state, program_interest, degree_level, entrance_exam, intake_year,
      stage, source, priority, assigned_counsellor_id,
      dpdp_consent_granted, dpdp_consent_timestamp, dpdp_purpose, dpdp_retention_until,
      created_at, updated_at, first_contacted_at, last_interaction_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '2027-28', 'New', ?, ?, ?, 1, ?, ?, ?, ?, ?, NULL, ?)`
  ).run(
    newId,
    String(fullName).trim(),
    String(phoneRaw).trim(),
    String(emailRaw).trim(),
    guardianName ? String(guardianName).trim() : null,
    guardianPhoneRaw ? String(guardianPhoneRaw).trim() : null,
    String(city).trim(),
    String(state).trim(),
    String(programInterest).trim(),
    degreeLevel === 'PG' ? 'PG' : 'UG',
    String(entranceExam).trim(),
    String(source).trim(),
    ['HIGH', 'MEDIUM', 'LOW'].includes(priority) ? priority : 'MEDIUM',
    finalCounsellorId,
    now,
    'Admissions Counselling & Application Processing (DPDP Act s.6)',
    retentionUntil,
    now,
    now,
    now
  );

  const safeProgram = redactFreeText(String(programInterest)).redactedText;

  writeAuditLog(db, {
    userId: user.id,
    userName: user.name,
    role: user.role,
    deviceId: device.device_token,
    ipAddress: clientIp,
    action: 'LEAD_CAPTURE',
    severity: 'INFO',
    targetLeadId: newId,
    endpoint: 'POST /api/leads',
    httpStatus: 201,
    details: {
      programInterest: safeProgram,
      dpdpConsentRecorded: true,
      assignedCounsellorId: finalCounsellorId || 'UNASSIGNED_QUEUE',
      autoAssignRoundRobin: Boolean(autoAssignRoundRobin),
      rawPiiStoredServerOnly: true,
    },
  });

  const createdRow = db.prepare('SELECT * FROM leads WHERE id = ?').get(newId);
  const counsellorMap = getCounsellorMap(db);

  return res.status(201).json({
    lead: serializeLead(createdRow, counsellorMap, 0),
  });
});

module.exports = router;
