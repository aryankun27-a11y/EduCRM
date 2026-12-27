const crypto = require('node:crypto');
const express = require('express');
const { getDb } = require('../db');
const { maskPhone, maskEmail, serializeLead, serializeInteraction } = require('../utils/piiMasker');
const { analyzeInteractionLocally } = require('../utils/localIntentEngine');
const { writeAuditLog } = require('../utils/auditLogger');

const router = express.Router();

const PROXY_CHANNEL_META = {
  CALL: {
    prefix: 'SIP-BRG',
    gateway: 'Campus SIP Masked Voice Bridge (Exotel/Asterisk)',
    defaultContent: 'Initiated masked outbound admissions counselling call via campus SIP bridge.',
    targetField: 'phone',
  },
  WHATSAPP: {
    prefix: 'WA-TPL',
    gateway: 'WhatsApp Business Official Template Proxy',
    defaultContent: 'Dispatched approved DPDP admissions template over masked WhatsApp Business proxy.',
    targetField: 'phone',
  },
  SMS: {
    prefix: 'DLT-SMS',
    gateway: 'TRAI DLT-Registered Institutional SMS Gateway',
    defaultContent: 'Dispatched DLT-approved admissions alert SMS without exposing applicant mobile.',
    targetField: 'phone',
  },
  EMAIL: {
    prefix: 'SMTP-PRX',
    gateway: 'Institutional Relay SMTP Proxy (admissions@university.edu.in)',
    defaultContent: 'Sent institutional admissions brochure and fee schedule via masked SMTP relay.',
    targetField: 'email',
  },
};

const APPROVED_TEMPLATES = {
  CALL: [
    { id: 'CALL-INTRO', label: 'Initial Counselling & Eligibility Bridge', text: 'Initiated masked voice bridge to verify entrance exam score, scholarship slab, and preferred campus visit slot.' },
    { id: 'CALL-PARENT', label: 'Parent / Guardian Consultation Bridge', text: 'Connected with student and guardian over campus SIP proxy regarding hostel safety, fees, and placement support.' },
    { id: 'CALL-OFFER', label: 'Offer Follow-up & Seat Confirmation', text: 'Called applicant via masked bridge to walk through provisional offer letter and token fee payment window.' },
  ],
  WHATSAPP: [
    { id: 'WA-SCHOLARSHIP', label: 'Merit Scholarship Slab Brochure', text: 'Dispatched approved WhatsApp template [EDU-SCHOL-2027]: Merit scholarship cutoffs for JEE/CUET/CAT and hostel fee breakdown.' },
    { id: 'WA-VISIT', label: 'Campus Visit Slot Confirmation', text: 'Dispatched approved WhatsApp template [EDU-VISIT-PASS]: Campus tour booking link, Block A reporting desk, and gate QR pass.' },
    { id: 'WA-DOCS', label: 'Document Verification Checklist', text: 'Dispatched approved WhatsApp template [EDU-DOC-CHK]: Secure upload link for 12th marksheet and entrance scorecard.' },
  ],
  SMS: [
    { id: 'DLT-CALLBACK', label: 'DLT Scheduled Callback Alert', text: 'Sent TRAI DLT SMS [EDUCRM-CB]: Your admissions counsellor attempted contact; reply SLOT to pick a callback window.' },
    { id: 'DLT-DEADLINE', label: 'DLT Seat Booking Reminder', text: 'Sent TRAI DLT SMS [EDUCRM-DL]: Provisional admission offer active; complete document verification before deadline.' },
  ],
  EMAIL: [
    { id: 'MAIL-BROCHURE', label: 'Program Curriculum & Fee Schedule', text: 'Sent institutional email via SMTP proxy containing program syllabus, NAAC accreditation summary, and installment schedule.' },
    { id: 'MAIL-OFFER', label: 'Provisional Offer & Loan Letter', text: 'Dispatched provisional offer instructions and SBI/HDFC education loan support documentation via masked SMTP relay.' },
  ],
};

// GET /api/actions/templates — Approved templates for Action-Only Proxy modal
router.get('/templates', (_req, res) => {
  res.json({ templates: APPROVED_TEMPLATES });
});

// POST /api/actions/dispatch — Action-Only Proxy (Zero raw PII returned to client!)
router.post('/dispatch', (req, res) => {
  const db = getDb();
  const { user, device, clientIp } = req.securityContext;
  const { leadId, channel, templateId, customNote } = req.body || {};

  const upperChannel = String(channel || '').toUpperCase();
  const channelCfg = PROXY_CHANNEL_META[upperChannel];
  if (!leadId || !channelCfg) {
    return res.status(400).json({
      error: 'INVALID_PROXY_REQUEST',
      message: 'leadId and valid channel (CALL, WHATSAPP, SMS, EMAIL) are required.',
    });
  }

  const lead = db.prepare('SELECT * FROM leads WHERE id = ?').get(String(leadId));
  if (!lead) {
    return res.status(404).json({ error: 'LEAD_NOT_FOUND', message: `Lead ${leadId} not found.` });
  }

  // Row-level RBAC check for Counsellors
  if (user.role === 'COUNSELLOR' && lead.assigned_counsellor_id !== user.id) {
    return res.status(403).json({
      error: 'RBAC_FORBIDDEN',
      message: 'Counsellors may only trigger proxy actions for their own assigned leads.',
    });
  }

  // Server resolves raw contact ONLY in memory to simulate upstream gateway dispatch — NEVER returned!
  const _serverOnlyTarget = channelCfg.targetField === 'email' ? lead.email_raw : lead.phone_raw;
  if (!_serverOnlyTarget) {
    return res.status(422).json({ error: 'TARGET_UNAVAILABLE', message: 'Contact channel not available on server.' });
  }

  const maskedTarget =
    channelCfg.targetField === 'email' ? maskEmail(_serverOnlyTarget) : maskPhone(_serverOnlyTarget);

  const proxyRefId = `${channelCfg.prefix}-${crypto.randomInt(10000, 99999)}`;

  const matchedTemplate = (APPROVED_TEMPLATES[upperChannel] || []).find((t) => t.id === templateId);
  const rawMessageText =
    (customNote && String(customNote).trim()) ||
    (matchedTemplate ? matchedTemplate.text : channelCfg.defaultContent);

  const metadata = {
    gateway: channelCfg.gateway,
    templateId: matchedTemplate ? matchedTemplate.id : 'CUSTOM_PROXY_DISPATCH',
    maskedTarget,
    ...(upperChannel === 'CALL' ? { durationSec: crypto.randomInt(95, 420), disposition: 'BRIDGED_CONNECTED' } : {}),
  };

  // Run local PII redactor + local intent summarizer
  const analysis = analyzeInteractionLocally({
    content: rawMessageText,
    channel: upperChannel,
    direction: 'OUTBOUND',
    metadata,
  });

  const now = new Date().toISOString();
  const intCount = db.prepare('SELECT COUNT(*) AS cnt FROM interactions').get().cnt;
  const interactionId = `INT-${5001 + intCount + crypto.randomInt(1, 99)}`;

  db.prepare(
    `INSERT INTO interactions (
      id, lead_id, channel, direction, actor_type, actor_name,
      redacted_content, ai_summary, intent_tag, sentiment,
      pii_redacted_count, processing_badge, proxy_ref_id, metadata_json, occurred_at
    ) VALUES (?, ?, ?, 'OUTBOUND', 'COUNSELLOR', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    interactionId,
    lead.id,
    upperChannel,
    user.name,
    analysis.redactedContent,
    analysis.aiSummary,
    analysis.intentTag,
    analysis.sentiment,
    analysis.piiRedactedCount,
    analysis.processingBadge,
    proxyRefId,
    JSON.stringify(metadata),
    now
  );

  // Update lead SLA timestamps & automatically transition New -> Contacted on first outbound touch
  const newStage = lead.stage === 'New' ? 'Contacted' : lead.stage;
  const firstContactedAt = lead.first_contacted_at || now;

  db.prepare(
    `UPDATE leads
     SET stage = ?, first_contacted_at = ?, last_interaction_at = ?, updated_at = ?
     WHERE id = ?`
  ).run(newStage, firstContactedAt, now, now, lead.id);

  const auditEntry = writeAuditLog(db, {
    userId: user.id,
    userName: user.name,
    role: user.role,
    deviceId: device.device_token,
    ipAddress: clientIp,
    action: `PROXY_ACTION_${upperChannel}`,
    severity: 'INFO',
    targetLeadId: lead.id,
    endpoint: 'POST /api/actions/dispatch',
    httpStatus: 200,
    details: {
      channel: upperChannel,
      proxyRefId,
      gateway: channelCfg.gateway,
      templateId: metadata.templateId,
      stageTransitioned: newStage !== lead.stage ? `${lead.stage} -> ${newStage}` : 'UNCHANGED',
      rawPiiExposedToClient: false,
    },
  });

  const updatedLead = db.prepare('SELECT * FROM leads WHERE id = ?').get(lead.id);
  const newInteractionRow = db.prepare('SELECT * FROM interactions WHERE id = ?').get(interactionId);
  const users = db.prepare('SELECT id, employee_code, name FROM users').all();
  const counsellorMap = Object.fromEntries(users.map((u) => [u.id, u]));
  const totalInteractions = db.prepare('SELECT COUNT(*) AS cnt FROM interactions WHERE lead_id = ?').get(lead.id).cnt;

  return res.json({
    dispatched: true,
    proxyRefId,
    channel: upperChannel,
    gateway: channelCfg.gateway,
    maskedTarget,
    stageUpdated: newStage !== lead.stage,
    auditId: auditEntry.id,
    interaction: serializeInteraction(newInteractionRow),
    lead: serializeLead(updatedLead, counsellorMap, totalInteractions),
  });
});

module.exports = router;
