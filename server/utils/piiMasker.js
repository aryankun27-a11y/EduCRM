const config = require('../config');

/**
 * Masks an Indian phone number to strict DPDP display format: +91 ••••• ••310
 * Raw digits are NEVER returned to client state.
 */
function maskPhone(rawPhone) {
  if (!rawPhone || typeof rawPhone !== 'string') return '+91 ••••• •••••';
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 3) return '+91 ••••• •••••';
  const last3 = digits.slice(-3);
  return `+91 ••••• ••${last3}`;
}

/**
 * Masks an email address to strict DPDP display format: a•••@gmail.com
 * Raw local-part is NEVER returned to client state.
 */
function maskEmail(rawEmail) {
  if (!rawEmail || typeof rawEmail !== 'string' || !rawEmail.includes('@')) {
    return '•@••••••';
  }
  const [local, domain] = rawEmail.trim().split('@');
  if (!local || !domain) return '•@••••••';
  return `${local[0].toLowerCase()}•••@${domain.toLowerCase()}`;
}

/**
 * Scrubs incidental PII (emails, Indian mobile/phone numbers, Aadhaar, PAN)
 * from free-text messages, transcripts, or notes BEFORE persistence or client output.
 */
function redactFreeText(text) {
  if (!text || typeof text !== 'string') {
    return { redactedText: '', redactionCount: 0, redactions: [] };
  }

  let result = text;
  const redactions = [];

  // 1. Emails
  const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
  result = result.replace(emailRegex, () => {
    redactions.push('EMAIL');
    return '[REDACTED-EMAIL]';
  });

  // 2. Aadhaar 12-digit patterns (4-4-4 or 12 consecutive digits)
  const aadhaarRegex = /\b[2-9]\d{3}[\s-]?\d{4}[\s-]?\d{4}\b/g;
  result = result.replace(aadhaarRegex, () => {
    redactions.push('AADHAAR');
    return '[REDACTED-AADHAAR]';
  });

  // 3. Indian PAN patterns (ABCDE1234F)
  const panRegex = /\b[A-Z]{5}[0-9]{4}[A-Z]\b/g;
  result = result.replace(panRegex, () => {
    redactions.push('PAN');
    return '[REDACTED-PAN]';
  });

  // 4. Indian mobile & phone numbers (+91 / 0 / 10-digit starting 6-9, supporting 10-digit, 5-5, and 3-3-4 formats)
  const phoneRegex = /(?<!\d)(?:\+?91[\s-]?)?(?:0)?[6-9](?:[\s-]?\d){9}(?!\d)/g;
  result = result.replace(phoneRegex, () => {
    redactions.push('PHONE');
    return '[REDACTED-PHONE]';
  });

  return {
    redactedText: result,
    redactionCount: redactions.length,
    redactions,
  };
}

/**
 * Computes SLA status for a student lead based on first-response and follow-up thresholds.
 */
function computeSlaStatus(leadRow, nowMs = Date.now()) {
  const createdMs = Date.parse(leadRow.created_at);
  const lastMs = leadRow.last_interaction_at
    ? Date.parse(leadRow.last_interaction_at)
    : createdMs;

  const firstRespLimitMs = config.SLA_FIRST_RESPONSE_HOURS * 3600 * 1000;
  const followUpLimitMs = config.SLA_FOLLOWUP_HOURS * 3600 * 1000;

  if (leadRow.stage === 'Enrolled') {
    return {
      breached: false,
      severity: 'OK',
      label: 'Enrolled',
      hoursElapsed: 0,
    };
  }

  // First response SLA for uncontacted New leads
  if (!leadRow.first_contacted_at && leadRow.stage === 'New') {
    const elapsedMs = Math.max(0, nowMs - createdMs);
    const hoursElapsed = Math.round((elapsedMs / 3600000) * 10) / 10;
    if (elapsedMs > firstRespLimitMs) {
      return {
        breached: true,
        severity: 'CRITICAL',
        type: 'FIRST_RESPONSE_BREACH',
        label: `First-Response SLA Breach (${hoursElapsed}h > ${config.SLA_FIRST_RESPONSE_HOURS}h)`,
        hoursElapsed,
      };
    }
    return {
      breached: false,
      severity: 'OK',
      label: `Within 1st-Response SLA (${hoursElapsed}h / ${config.SLA_FIRST_RESPONSE_HOURS}h)`,
      hoursElapsed,
    };
  }

  // Follow-up SLA for active leads in pipeline
  const sinceLastMs = Math.max(0, nowMs - lastMs);
  const hoursSinceLast = Math.round((sinceLastMs / 3600000) * 10) / 10;
  if (sinceLastMs > followUpLimitMs) {
    return {
      breached: true,
      severity: 'WARN',
      type: 'FOLLOWUP_OVERDUE',
      label: `Follow-up Overdue (${hoursSinceLast}h > ${config.SLA_FOLLOWUP_HOURS}h)`,
      hoursElapsed: hoursSinceLast,
    };
  }

  return {
    breached: false,
    severity: 'OK',
    label: `SLA Healthy (${hoursSinceLast}h since last touch)`,
    hoursElapsed: hoursSinceLast,
  };
}

/**
 * STRICT ALLOWLIST SERIALIZER:
 * Constructs a brand-new DTO containing ZERO raw PII fields.
 * phone_raw, email_raw, and guardian_phone_raw NEVER leave the server.
 */
function serializeLead(row, counsellorMap = {}, interactionCount = 0) {
  const counsellor = row.assigned_counsellor_id
    ? counsellorMap[row.assigned_counsellor_id] || null
    : null;

  return {
    id: row.id,
    fullName: row.full_name,
    maskedPhone: maskPhone(row.phone_raw),
    maskedEmail: maskEmail(row.email_raw),
    guardianName: row.guardian_name || null,
    maskedGuardianPhone: row.guardian_phone_raw ? maskPhone(row.guardian_phone_raw) : null,
    city: row.city,
    state: row.state,
    programInterest: row.program_interest,
    degreeLevel: row.degree_level,
    entranceExam: row.entrance_exam,
    intakeYear: row.intake_year,
    stage: row.stage,
    source: row.source,
    priority: row.priority,
    assignedCounsellorId: row.assigned_counsellor_id || null,
    assignedCounsellorName: counsellor ? counsellor.name : 'Unassigned Queue',
    assignedCounsellorCode: counsellor ? counsellor.employee_code : null,
    dpdpConsent: {
      granted: Boolean(row.dpdp_consent_granted),
      timestamp: row.dpdp_consent_timestamp,
      purpose: row.dpdp_purpose,
      retentionUntil: row.dpdp_retention_until,
    },
    sla: computeSlaStatus(row),
    interactionCount,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    firstContactedAt: row.first_contacted_at,
    lastInteractionAt: row.last_interaction_at,
  };
}

function serializeInteraction(row) {
  let metadata = {};
  try {
    metadata = JSON.parse(row.metadata_json || '{}');
  } catch {
    metadata = {};
  }

  return {
    id: row.id,
    leadId: row.lead_id,
    channel: row.channel,
    direction: row.direction,
    actorType: row.actor_type,
    actorName: row.actor_name,
    redactedContent: row.redacted_content,
    aiSummary: row.ai_summary,
    intentTag: row.intent_tag,
    sentiment: row.sentiment,
    piiRedactedCount: row.pii_redacted_count,
    processingBadge: row.processing_badge || 'Redacted • Local',
    proxyRefId: row.proxy_ref_id || null,
    metadata,
    occurredAt: row.occurred_at,
  };
}

module.exports = {
  maskPhone,
  maskEmail,
  redactFreeText,
  computeSlaStatus,
  serializeLead,
  serializeInteraction,
};
