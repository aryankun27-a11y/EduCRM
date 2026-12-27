const crypto = require('node:crypto');
const express = require('express');
const config = require('../config');
const { getDb } = require('../db');
const { serializeLead, serializeInteraction } = require('../utils/piiMasker');
const { analyzeInteractionLocally } = require('../utils/localIntentEngine');
const { writeAuditLog } = require('../utils/auditLogger');

const router = express.Router();

// GET /api/gateway/leads-index — Masked target lead picker for "Simulate Incoming Event" drawer
router.get('/leads-index', (req, res) => {
  const db = getDb();
  const { user } = req.securityContext;

  const rows =
    user.role === 'COUNSELLOR'
      ? db
          .prepare('SELECT * FROM leads WHERE assigned_counsellor_id = ? ORDER BY id ASC')
          .all(user.id)
      : db.prepare('SELECT * FROM leads ORDER BY id ASC').all();

  const leads = rows.map((r) => {
    const masked = serializeLead(r);
    return {
      id: masked.id,
      fullName: masked.fullName,
      programInterest: masked.programInterest,
      stage: masked.stage,
      maskedPhone: masked.maskedPhone,
      maskedEmail: masked.maskedEmail,
      assignedCounsellorId: masked.assignedCounsellorId,
    };
  });

  res.json({ leads });
});

/**
 * POST /api/gateway/ingest
 * Single normalized omnichannel ingestion bus for:
 *   CALL | WHATSAPP | SMS | EMAIL | WEB_CHAT | VIDEO_CALL | WALK_IN
 *
 * Accepts leadId OR external raw contactPhone/contactEmail (webhook-style matching),
 * immediately redacts all raw PII locally before storage, generates local intent tag & summary
 * ("Redacted • Local"), updates student timeline, and writes an immutable audit log entry.
 */
router.post('/ingest', (req, res) => {
  const db = getDb();
  const { user, device, clientIp } = req.securityContext;
  const {
    leadId,
    contactPhone,
    contactEmail,
    channel,
    direction,
    actorType,
    actorName,
    content,
    metadata = {},
  } = req.body || {};

  const upperChannel = String(channel || '').toUpperCase();
  if (!config.CHANNELS.includes(upperChannel)) {
    return res.status(400).json({
      error: 'INVALID_CHANNEL',
      message: `Channel must be one of: ${config.CHANNELS.join(', ')}`,
    });
  }

  if (!content || !String(content).trim()) {
    return res.status(400).json({
      error: 'MISSING_CONTENT',
      message: 'Event content / transcript is required for ingestion.',
    });
  }

  // Resolve target lead via leadId, or webhook-style raw contact matching inside SQLite
  let lead = null;
  if (leadId) {
    lead = db.prepare('SELECT * FROM leads WHERE id = ?').get(String(leadId));
  } else if (contactPhone) {
    const normalizedDigits = String(contactPhone).replace(/\D/g, '').slice(-10);
    const allLeads = db.prepare('SELECT * FROM leads').all();
    lead = allLeads.find((l) => l.phone_raw.replace(/\D/g, '').slice(-10) === normalizedDigits) || null;
  } else if (contactEmail) {
    lead = db
      .prepare('SELECT * FROM leads WHERE LOWER(email_raw) = LOWER(?)')
      .get(String(contactEmail).trim());
  }

  if (!lead) {
    return res.status(404).json({
      error: 'LEAD_NOT_MATCHED',
      message: 'Could not resolve incoming event to an existing student lead.',
    });
  }

  // Counsellors can only simulate events onto leads within their own RBAC scope
  if (user.role === 'COUNSELLOR' && lead.assigned_counsellor_id !== user.id) {
    return res.status(403).json({
      error: 'RBAC_FORBIDDEN',
      message: 'Counsellors can only ingest simulated events for their own assigned leads.',
    });
  }

  const normalizedDirection =
    upperChannel === 'WALK_IN'
      ? 'IN_PERSON'
      : ['INBOUND', 'OUTBOUND', 'IN_PERSON'].includes(String(direction || '').toUpperCase())
        ? String(direction).toUpperCase()
        : 'INBOUND';

  const normalizedActorType = ['STUDENT', 'COUNSELLOR', 'SYSTEM', 'GUARDIAN'].includes(
    String(actorType || '').toUpperCase()
  )
    ? String(actorType).toUpperCase()
    : normalizedDirection === 'OUTBOUND'
      ? 'COUNSELLOR'
      : 'STUDENT';

  const resolvedActorName =
    (actorName && String(actorName).trim()) ||
    (normalizedActorType === 'COUNSELLOR'
      ? user.name
      : normalizedActorType === 'GUARDIAN'
        ? lead.guardian_name || 'Parent / Guardian'
        : lead.full_name);

  // Sanitize metadata object (ensure zero raw PII slips into metadata_json)
  const safeMetadata = {};
  if (metadata && typeof metadata === 'object') {
    for (const [k, v] of Object.entries(metadata)) {
      if (v !== undefined && v !== null && v !== '') {
        safeMetadata[k] = typeof v === 'string' ? analyzeInteractionLocally({ content: v }).redactedContent : v;
      }
    }
  }

  // Local PII redaction + deterministic intent classification + 1-line summary
  const analysis = analyzeInteractionLocally({
    content: String(content),
    channel: upperChannel,
    direction: normalizedDirection,
    metadata: safeMetadata,
  });

  const now = new Date().toISOString();
  const intCount = db.prepare('SELECT COUNT(*) AS cnt FROM interactions').get().cnt;
  const interactionId = `INT-${5001 + intCount + crypto.randomInt(1, 99)}`;

  db.prepare(
    `INSERT INTO interactions (
      id, lead_id, channel, direction, actor_type, actor_name,
      redacted_content, ai_summary, intent_tag, sentiment,
      pii_redacted_count, processing_badge, proxy_ref_id, metadata_json, occurred_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`
  ).run(
    interactionId,
    lead.id,
    upperChannel,
    normalizedDirection,
    normalizedActorType,
    resolvedActorName,
    analysis.redactedContent,
    analysis.aiSummary,
    analysis.intentTag,
    analysis.sentiment,
    analysis.piiRedactedCount,
    analysis.processingBadge,
    JSON.stringify(safeMetadata),
    now
  );

  // Update lead timestamps
  const firstContactedAt =
    normalizedDirection === 'OUTBOUND' && !lead.first_contacted_at ? now : lead.first_contacted_at;

  db.prepare(
    `UPDATE leads
     SET last_interaction_at = ?, updated_at = ?, first_contacted_at = ?
     WHERE id = ?`
  ).run(now, now, firstContactedAt, lead.id);

  const auditEntry = writeAuditLog(db, {
    userId: user.id,
    userName: user.name,
    role: user.role,
    deviceId: device.device_token,
    ipAddress: clientIp,
    action: 'INGEST_EVENT',
    severity: 'INFO',
    targetLeadId: lead.id,
    endpoint: 'POST /api/gateway/ingest',
    httpStatus: 201,
    details: {
      interactionId,
      channel: upperChannel,
      direction: normalizedDirection,
      intentTag: analysis.intentTag,
      piiRedactedCount: analysis.piiRedactedCount,
      processingBadge: analysis.processingBadge,
    },
  });

  const createdRow = db.prepare('SELECT * FROM interactions WHERE id = ?').get(interactionId);

  return res.status(201).json({
    ingested: true,
    leadId: lead.id,
    auditId: auditEntry.id,
    interaction: serializeInteraction(createdRow),
    redactionReport: {
      piiRedactedCount: analysis.piiRedactedCount,
      redactionTypes: analysis.redactionTypes,
      processingBadge: analysis.processingBadge,
      externalAiCallsMade: 0,
    },
  });
});

module.exports = router;
