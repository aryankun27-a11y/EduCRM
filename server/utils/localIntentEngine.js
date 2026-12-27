const { redactFreeText } = require('./piiMasker');

const INTENT_RULES = [
  {
    tag: 'OFFER_ACCEPTANCE',
    keywords: ['accept offer', 'confirm seat', 'seat booking', 'token fee paid', 'paid booking', 'enrol', 'enroll', 'joining'],
    sentiment: 'Positive',
    summaryPrefix: 'Applicant signalled seat acceptance / enrollment readiness',
  },
  {
    tag: 'SCHOLARSHIP_INQUIRY',
    keywords: ['scholarship', 'merit waiver', 'fee waiver', 'jee percentile', 'cuet cutoff', 'financial aid', 'concession'],
    sentiment: 'Positive',
    summaryPrefix: 'Inquiry regarding merit scholarship eligibility or fee waiver criteria',
  },
  {
    tag: 'CAMPUS_VISIT_REQUEST',
    keywords: ['campus visit', 'tour', 'visit campus', 'walk-in', 'walk in', 'check-in', 'checked in', 'visiting', 'hostel tour', 'lab visit'],
    sentiment: 'Positive',
    summaryPrefix: 'Campus visit / in-person tour activity or scheduling request',
  },
  {
    tag: 'FEE_STRUCTURE_QUERY',
    keywords: ['fee', 'tuition', 'hostel', 'installment', 'emi', 'education loan', 'bank loan', 'refund policy'],
    sentiment: 'Neutral',
    summaryPrefix: 'Requested clarity on tuition, hostel charges, or loan/installment schedule',
  },
  {
    tag: 'DOCUMENT_SUBMISSION',
    keywords: ['marksheet', 'certificate', 'transcript', 'migration', '12th', 'scorecard', 'document', 'verification', 'upload'],
    sentiment: 'Positive',
    summaryPrefix: 'Academic document verification or entrance scorecard submission update',
  },
  {
    tag: 'PARENT_CONSULTATION',
    keywords: ['father', 'mother', 'parent', 'guardian', 'dad', 'mom', 'family', 'safety', 'placement record'],
    sentiment: 'Neutral',
    summaryPrefix: 'Parent/guardian consultation on placements, hostel safety, or curriculum',
  },
  {
    tag: 'DROP_OFF_RISK',
    keywords: ['another college', 'withdrawing', 'cancel', 'too expensive', 'not interested', 'drop', 'other offer', 'expensive'],
    sentiment: 'At-Risk',
    summaryPrefix: 'Potential drop-off risk detected; competing offer or fee concern raised',
  },
  {
    tag: 'CALLBACK_REQUESTED',
    keywords: ['call back', 'callback', 'busy now', 'ring later', 'evening call', 'speak tomorrow', 'schedule call'],
    sentiment: 'Urgent',
    summaryPrefix: 'Applicant requested a scheduled follow-up callback via masked bridge',
  },
  {
    tag: 'HIGH_INTENT_ENROLLMENT',
    keywords: ['admission process', 'apply now', 'deadline', 'last date', 'counselling slot', 'shortlist', 'interview'],
    sentiment: 'Positive',
    summaryPrefix: 'Active admissions pipeline query regarding deadlines or selection steps',
  },
];

const CHANNEL_VERBS = {
  CALL: 'Masked voice call',
  WHATSAPP: 'WhatsApp thread',
  SMS: 'DLT SMS exchange',
  EMAIL: 'Institutional email',
  WEB_CHAT: 'Admissions web chat',
  VIDEO_CALL: 'Virtual video counselling',
  WALK_IN: 'Campus walk-in check-in',
};

/**
 * 100% Local, deterministic PII-redacted summarizer & intent classifier.
 * Zero raw PII is ever transmitted to external LLM/API providers.
 */
function analyzeInteractionLocally({ content, channel = 'WEB_CHAT', direction = 'INBOUND', metadata = {} }) {
  const { redactedText, redactionCount, redactions } = redactFreeText(content);
  const lower = redactedText.toLowerCase();

  let matched = null;
  let bestScore = 0;

  for (const rule of INTENT_RULES) {
    let score = 0;
    for (const kw of rule.keywords) {
      if (lower.includes(kw)) score += kw.includes(' ') ? 2 : 1;
    }
    if (score > bestScore) {
      bestScore = score;
      matched = rule;
    }
  }

  // Walk-in channel defaults to CAMPUS_VISIT_REQUEST if no stronger intent matched
  if (!matched && channel === 'WALK_IN') {
    matched = INTENT_RULES.find((r) => r.tag === 'CAMPUS_VISIT_REQUEST');
  }

  const intentTag = matched ? matched.tag : 'GENERAL_INQUIRY';
  let sentiment = matched ? matched.sentiment : 'Neutral';

  if (lower.includes('urgent') || lower.includes('today') || lower.includes('asap') || lower.includes('deadline')) {
    if (sentiment !== 'At-Risk') sentiment = 'Urgent';
  }

  const channelLabel = CHANNEL_VERBS[channel] || 'Omnichannel interaction';
  const dirLabel = direction === 'OUTBOUND' ? 'outbound' : direction === 'IN_PERSON' ? 'on-campus' : 'inbound';

  const durationNote =
    metadata && metadata.durationSec
      ? ` (${Math.floor(metadata.durationSec / 60)}m ${metadata.durationSec % 60}s)`
      : '';
  const deskNote = metadata && metadata.desk ? ` at ${metadata.desk}` : '';
  const piiNote =
    redactionCount > 0 ? ` • ${redactionCount} raw PII token${redactionCount > 1 ? 's' : ''} stripped before indexing` : '';

  const coreSummary = matched
    ? matched.summaryPrefix
    : 'General admissions counselling inquiry logged for follow-up';

  const aiSummary = `${channelLabel} (${dirLabel}${durationNote}${deskNote}): ${coreSummary}.${piiNote}`;

  return {
    redactedContent: redactedText,
    aiSummary,
    intentTag,
    sentiment,
    piiRedactedCount: redactionCount,
    redactionTypes: redactions,
    processingBadge: 'Redacted • Local',
  };
}

module.exports = {
  analyzeInteractionLocally,
};
