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

export const STAGE_STYLES = {
  New: 'bg-slate-100 text-slate-700 border-slate-200/80',
  Contacted: 'bg-blue-50 text-blue-700 border-blue-200/80',
  'Campus Visit': 'bg-amber-50 text-amber-700 border-amber-200/80',
  Offered: 'bg-violet-50 text-violet-700 border-violet-200/80',
  Enrolled: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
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

export const INTENT_STYLES = {
  OFFER_ACCEPTANCE: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  SCHOLARSHIP_INQUIRY: 'bg-blue-50 text-blue-700 border-blue-200/80',
  CAMPUS_VISIT_REQUEST: 'bg-amber-50 text-amber-700 border-amber-200/80',
  FEE_STRUCTURE_QUERY: 'bg-slate-100 text-slate-700 border-slate-200/80',
  DOCUMENT_SUBMISSION: 'bg-teal-50 text-teal-700 border-teal-200/80',
  PARENT_CONSULTATION: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
  DROP_OFF_RISK: 'bg-rose-50 text-rose-700 border-rose-200/80',
  CALLBACK_REQUESTED: 'bg-orange-50 text-orange-700 border-orange-200/80',
  HIGH_INTENT_ENROLLMENT: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  GENERAL_INQUIRY: 'bg-slate-100 text-slate-600 border-slate-200/80',
};
