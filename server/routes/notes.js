const crypto = require('node:crypto');
const express = require('express');
const { getDb } = require('../db');
const { redactFreeText, maskPhone, maskEmail } = require('../utils/piiMasker');
const { writeAuditLog } = require('../utils/auditLogger');

const router = express.Router();

function serializeNote(row) {
  return {
    id: row.id,
    leadId: row.lead_id,
    authorId: row.author_id,
    authorName: row.author_name,
    authorRole: row.author_role,
    redactedNote: row.redacted_note,
    piiRedactedCount: row.pii_redacted_count || 0,
    followUpAt: row.follow_up_at || null,
    followUpLabel: row.follow_up_label || null,
    completed: Boolean(row.completed),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    ...(row.lead_full_name
      ? {
          lead: {
            id: row.lead_id,
            fullName: row.lead_full_name,
            programInterest: row.lead_program_interest,
            stage: row.lead_stage,
            city: row.lead_city,
            maskedPhone: maskPhone(row.lead_phone_raw),
            maskedEmail: maskEmail(row.lead_email_raw),
            assignedCounsellorId: row.lead_assigned_counsellor_id,
          },
        }
      : {}),
  };
}

// GET /api/notes/upcoming — Upcoming & overdue follow-ups scoped by RBAC (strictly masked lead metadata)
router.get('/upcoming', (req, res) => {
  const db = getDb();
  const { user } = req.securityContext;
  const includeCompleted = req.query.includeCompleted === 'true';

  let query = `
    SELECT n.*,
           l.full_name AS lead_full_name,
           l.program_interest AS lead_program_interest,
           l.stage AS lead_stage,
           l.city AS lead_city,
           l.phone_raw AS lead_phone_raw,
           l.email_raw AS lead_email_raw,
           l.assigned_counsellor_id AS lead_assigned_counsellor_id
    FROM lead_notes n
    JOIN leads l ON l.id = n.lead_id
    WHERE n.follow_up_at IS NOT NULL
  `;
  const params = [];

  if (user.role === 'COUNSELLOR') {
    query += ' AND l.assigned_counsellor_id = ?';
    params.push(user.id);
  }
  if (!includeCompleted) {
    query += ' AND n.completed = 0';
  }

  query += ' ORDER BY n.completed ASC, n.follow_up_at ASC';

  const rows = db.prepare(query).all(...params);
  const nowMs = Date.now();
  const items = rows.map((r) => {
    const dto = serializeNote(r);
    const dueMs = Date.parse(dto.followUpAt);
    dto.isOverdue = !dto.completed && !Number.isNaN(dueMs) && dueMs < nowMs;
    return dto;
  });

  return res.json({
    reminders: items,
    overdueCount: items.filter((i) => i.isOverdue).length,
    pendingCount: items.filter((i) => !i.completed).length,
  });
});

// GET /api/notes/lead/:leadId — Notes & reminders for a specific lead (RBAC-enforced)
router.get('/lead/:leadId', (req, res) => {
  const db = getDb();
  const { user } = req.securityContext;
  const leadId = String(req.params.leadId);

  const lead = db.prepare('SELECT id, assigned_counsellor_id FROM leads WHERE id = ?').get(leadId);
  if (!lead) {
    return res.status(404).json({ error: 'LEAD_NOT_FOUND', message: `Lead ${leadId} not found.` });
  }

  if (user.role === 'COUNSELLOR' && lead.assigned_counsellor_id !== user.id) {
    return res.status(403).json({
      error: 'RBAC_FORBIDDEN',
      message: 'You are only authorized to view notes for leads assigned to you.',
    });
  }

  const rows = db
    .prepare('SELECT * FROM lead_notes WHERE lead_id = ? ORDER BY created_at DESC')
    .all(leadId);

  return res.json({
    notes: rows.map(serializeNote),
  });
});

// POST /api/notes — Create a counsellor note and/or follow-up reminder with automatic local PII redaction
router.post('/', (req, res) => {
  const db = getDb();
  const { user, device, clientIp } = req.securityContext;
  const { leadId, content, followUpAt = null, followUpLabel = null } = req.body || {};

  if (!leadId || !content || !String(content).trim()) {
    return res.status(400).json({
      error: 'MISSING_FIELDS',
      message: 'leadId and note content are required.',
    });
  }

  const lead = db.prepare('SELECT id, assigned_counsellor_id FROM leads WHERE id = ?').get(String(leadId));
  if (!lead) {
    return res.status(404).json({ error: 'LEAD_NOT_FOUND', message: `Lead ${leadId} not found.` });
  }

  if (user.role === 'COUNSELLOR' && lead.assigned_counsellor_id !== user.id) {
    return res.status(403).json({
      error: 'RBAC_FORBIDDEN',
      message: 'Counsellors may only add notes to their own assigned leads.',
    });
  }

  const noteScrub = redactFreeText(String(content).trim());
  const labelScrub = followUpLabel ? redactFreeText(String(followUpLabel).trim()) : { redactedText: null, redactionCount: 0, redactions: [] };
  const totalRedactions = noteScrub.redactionCount + labelScrub.redactionCount;
  const allRedactionTypes = [...noteScrub.redactions, ...labelScrub.redactions];

  let normalizedFollowUpAt = null;
  if (followUpAt) {
    const parsed = Date.parse(String(followUpAt));
    if (Number.isNaN(parsed)) {
      return res.status(400).json({ error: 'INVALID_DATE', message: 'Invalid follow-up date/time.' });
    }
    normalizedFollowUpAt = new Date(parsed).toISOString();
  }

  const now = new Date().toISOString();
  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM lead_notes').get();
  const noteId = `NOTE-${1001 + countRow.cnt + crypto.randomInt(1, 99)}`;

  db.prepare(
    `INSERT INTO lead_notes (
      id, lead_id, author_id, author_name, author_role,
      redacted_note, pii_redacted_count, follow_up_at, follow_up_label,
      completed, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
  ).run(
    noteId,
    lead.id,
    user.id,
    user.name,
    user.role,
    noteScrub.redactedText,
    totalRedactions,
    normalizedFollowUpAt,
    labelScrub.redactedText || (normalizedFollowUpAt ? 'Scheduled follow-up' : null),
    now,
    now
  );

  const auditEntry = writeAuditLog(db, {
    userId: user.id,
    userName: user.name,
    role: user.role,
    deviceId: device.device_token,
    ipAddress: clientIp,
    action: normalizedFollowUpAt ? 'FOLLOWUP_SCHEDULED' : 'COUNSELLOR_NOTE_ADDED',
    severity: 'INFO',
    targetLeadId: lead.id,
    endpoint: 'POST /api/notes',
    httpStatus: 201,
    details: {
      noteId,
      hasFollowUp: Boolean(normalizedFollowUpAt),
      piiRedactedCount: totalRedactions,
      processingBadge: 'Redacted • Local',
    },
  });

  const created = db.prepare('SELECT * FROM lead_notes WHERE id = ?').get(noteId);

  return res.status(201).json({
    note: serializeNote(created),
    auditId: auditEntry.id,
    redactionReport: {
      piiRedactedCount: totalRedactions,
      redactionTypes: allRedactionTypes,
      processingBadge: 'Redacted • Local',
    },
  });
});

// PATCH /api/notes/:noteId — Toggle follow-up reminder completion
router.patch('/:noteId', (req, res) => {
  const db = getDb();
  const { user, device, clientIp } = req.securityContext;
  const noteId = String(req.params.noteId);
  const { completed } = req.body || {};

  const existing = db
    .prepare(
      `SELECT n.*, l.assigned_counsellor_id
       FROM lead_notes n
       JOIN leads l ON l.id = n.lead_id
       WHERE n.id = ?`
    )
    .get(noteId);

  if (!existing) {
    return res.status(404).json({ error: 'NOTE_NOT_FOUND', message: `Note ${noteId} not found.` });
  }

  if (user.role === 'COUNSELLOR' && existing.assigned_counsellor_id !== user.id) {
    return res.status(403).json({
      error: 'RBAC_FORBIDDEN',
      message: 'Counsellors may only update reminders on their own assigned leads.',
    });
  }

  const nextCompleted = completed ? 1 : 0;
  const now = new Date().toISOString();
  db.prepare('UPDATE lead_notes SET completed = ?, updated_at = ? WHERE id = ?').run(
    nextCompleted,
    now,
    noteId
  );

  writeAuditLog(db, {
    userId: user.id,
    userName: user.name,
    role: user.role,
    deviceId: device.device_token,
    ipAddress: clientIp,
    action: nextCompleted ? 'FOLLOWUP_COMPLETED' : 'FOLLOWUP_REOPENED',
    severity: 'INFO',
    targetLeadId: existing.lead_id,
    endpoint: `PATCH /api/notes/${noteId}`,
    httpStatus: 200,
    details: { noteId, completed: Boolean(nextCompleted) },
  });

  const updated = db.prepare('SELECT * FROM lead_notes WHERE id = ?').get(noteId);
  return res.json({ note: serializeNote(updated) });
});

module.exports = router;
