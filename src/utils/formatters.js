export function getInitials(name) {
  if (!name || typeof name !== 'string') return 'ST';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatIstDateTime(isoString) {
  if (!isoString) return '—';
  try {
    return (
      new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(new Date(isoString)) + ' IST'
    );
  } catch {
    return isoString;
  }
}

export function formatIstShortTime(isoString) {
  if (!isoString) return '—';
  try {
    return (
      new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }).format(new Date(isoString)) + ' IST'
    );
  } catch {
    return isoString;
  }
}

export function formatIstDate(isoString) {
  if (!isoString) return '—';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

export function formatRelativeHours(isoString) {
  if (!isoString) return '—';
  const diffMs = Date.now() - Date.parse(isoString);
  if (diffMs < 60 * 1000) return 'Just now';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 48) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function formatDueRelative(isoString) {
  if (!isoString) return '';
  const diffMs = Date.parse(isoString) - Date.now();
  const absMins = Math.round(Math.abs(diffMs) / 60000);
  const absHrs = Math.round(absMins / 60);
  const absDays = Math.round(absHrs / 24);

  if (diffMs < 0) {
    if (absMins < 60) return `Overdue by ${absMins}m`;
    if (absHrs < 48) return `Overdue by ${absHrs}h`;
    return `Overdue by ${absDays}d`;
  }
  if (absMins < 60) return `Due in ${absMins}m`;
  if (absHrs < 48) return `Due in ${absHrs}h`;
  return `Due in ${absDays}d`;
}

export const ROLE_LABELS = {
  COUNSELLOR: 'Counsellor',
  TEAM_LEAD: 'Team Lead',
  MANAGER: 'Admissions Director',
};

// Strict Swiss Alpine Paper color discipline — neutral warm stone + graduated Alpine Pine ONLY
export const STAGE_STYLES = {
  New: 'bg-[#F4F3EE] text-[#44423E] border-[#E5E3DC]',
  Contacted: 'bg-[#F4F3EE] text-[#141413] border-[#DDDAD0]',
  'Campus Visit': 'bg-[#F2F6F3] text-[#14532D] border-[#D2E0D6]',
  Offered: 'bg-[#E6F1E9] text-[#14532D] border-[#C2D9C8]',
  Enrolled: 'bg-[#166534] text-white border-[#166534]',
};

// Graduated Alpine Pine tonal shades for charts & pipeline bars
export const STAGE_BAR_COLORS = {
  New: '#82C299',
  Contacted: '#52A872',
  'Campus Visit': '#2E8F52',
  Offered: '#1E7A40',
  Enrolled: '#166534',
};

export const PRIORITY_STYLES = {
  HIGH: {
    stripe: 'bg-[#166534]',
    badge: 'bg-[#F2F6F3] text-[#14532D] border-[#C7DEC9]',
    dot: 'bg-[#166534]',
    label: 'High',
  },
  MEDIUM: {
    stripe: 'bg-[#B8B4A8]',
    badge: 'bg-[#F4F3EE] text-[#57544E] border-[#E5E3DC]',
    dot: 'bg-[#8C887E]',
    label: 'Medium',
  },
  LOW: {
    stripe: 'bg-[#E5E3DC]',
    badge: 'bg-[#FAF9F6] text-[#6E6C66] border-[#E5E3DC]',
    dot: 'bg-[#C9C6BC]',
    label: 'Low',
  },
};

export const CHANNEL_LABELS = {
  CALL: 'Voice Call',
  WHATSAPP: 'WhatsApp',
  SMS: 'SMS',
  EMAIL: 'Email',
  WEB_CHAT: 'Web Chat',
  VIDEO_CALL: 'Video Call',
  WALK_IN: 'Walk-in',
};

// Strictly disciplined Swiss intent badges (only DROP_OFF_RISK uses muted crimson)
export const INTENT_STYLES = {
  OFFER_ACCEPTANCE: 'bg-[#ECF5EE] text-[#14532D] border-[#C7DEC9]',
  SCHOLARSHIP_INQUIRY: 'bg-[#F4F3EE] text-[#141413] border-[#E5E3DC]',
  CAMPUS_VISIT_REQUEST: 'bg-[#ECF5EE] text-[#14532D] border-[#C7DEC9]',
  FEE_STRUCTURE_QUERY: 'bg-[#F4F3EE] text-[#44423E] border-[#E5E3DC]',
  DOCUMENT_SUBMISSION: 'bg-[#F4F3EE] text-[#141413] border-[#E5E3DC]',
  PARENT_CONSULTATION: 'bg-[#F4F3EE] text-[#44423E] border-[#E5E3DC]',
  DROP_OFF_RISK: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
  CALLBACK_REQUESTED: 'bg-[#F4F3EE] text-[#141413] border-[#DDDAD0]',
  HIGH_INTENT_ENROLLMENT: 'bg-[#ECF5EE] text-[#14532D] border-[#C7DEC9]',
  GENERAL_INQUIRY: 'bg-[#F4F3EE] text-[#6E6C66] border-[#E5E3DC]',
};
