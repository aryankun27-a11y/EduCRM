import React, { useEffect, useState } from 'react';
import {
  Phone,
  MessageSquare,
  Smartphone,
  Mail,
  Globe,
  Video,
  MapPin,
  ShieldCheck,
  AlertTriangle,
  Clock,
  Lock,
  CheckCircle2,
  Plus,
  StickyNote,
  CalendarClock,
  Check,
  Circle,
  FileText,
} from 'lucide-react';
import {
  CHANNEL_LABELS,
  INTENT_STYLES,
  STAGE_STYLES,
  formatIstDateTime,
  formatIstDate,
  formatRelativeHours,
  formatDueRelative,
} from '../utils/formatters';

const PIPELINE_STAGES = ['New', 'Contacted', 'Campus Visit', 'Offered', 'Enrolled'];

const CHANNEL_ICONS = {
  CALL: Phone,
  WHATSAPP: MessageSquare,
  SMS: Smartphone,
  EMAIL: Mail,
  WEB_CHAT: Globe,
  VIDEO_CALL: Video,
  WALK_IN: MapPin,
};

export function renderHighlightedRedactions(text) {
  if (!text) return null;
  const parts = text.split(/(\[REDACTED-[A-Z]+\])/g);
  return parts.map((part, idx) => {
    if (/^\[REDACTED-[A-Z]+\]$/.test(part)) {
      return (
        <span
          key={idx}
          className="inline-block px-1.5 py-0.5 mx-0.5 rounded bg-[#F4F3EE] text-[#141413] border border-[#DDDAD0] font-mono text-[11px] font-semibold"
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function toLocalDateTimeInput(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function StudentTimelinePanel({
  lead,
  timeline,
  notes = [],
  loading,
  onTriggerProxy,
  onChangeStage,
  onOpenSimulateForLead,
  onCopyBlocked,
  onCreateNote,
  onToggleNoteComplete,
}) {
  const [activeTab, setActiveTab] = useState('timeline'); // timeline | notes | profile
  const [channelFilter, setChannelFilter] = useState('ALL');
  const [updatingStage, setUpdatingStage] = useState(false);

  // Quick Note & Follow-up Composer state
  const [noteText, setNoteText] = useState('');
  const [addReminder, setAddReminder] = useState(false);
  const [followUpAt, setFollowUpAt] = useState('');
  const [followUpLabel, setFollowUpLabel] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [lastRedactionNotice, setLastRedactionNotice] = useState(null);

  useEffect(() => {
    setNoteText('');
    setAddReminder(false);
    setFollowUpAt('');
    setFollowUpLabel('');
    setLastRedactionNotice(null);
  }, [lead?.id]);

  if (loading) {
    return (
      <div className="swiss-card rounded-xl p-12 text-center">
        <div className="w-5 h-5 border-2 border-[#E5E3DC] border-t-[#166534] rounded-full animate-spin mx-auto" />
        <p className="text-xs text-[#6E6C66] mt-3">Loading protected student dossier...</p>
      </div>
    );
  }

  if (!lead) {
    return (
      <div className="swiss-card rounded-xl p-12 text-center">
        <div className="w-11 h-11 rounded-lg bg-[#F4F3EE] border border-[#E5E3DC] flex items-center justify-center mx-auto mb-3">
          <Lock className="w-5 h-5 text-[#6E6C66]" />
        </div>
        <p className="text-sm font-bold text-[#141413]">Select a student to view their dossier</p>
        <p className="text-xs text-[#6E6C66] mt-1 max-w-xs mx-auto">
          Contact numbers remain masked server-side. Use Action Proxy buttons to connect directly.
        </p>
      </div>
    );
  }

  const handleSensitiveCopy = (e) => {
    if (['INPUT', 'TEXTAREA'].includes(e.target?.tagName)) return;
    e.preventDefault();
    if (onCopyBlocked) onCopyBlocked(lead.id);
  };

  const handleStageSelect = async (nextStage) => {
    if (nextStage === lead.stage || updatingStage) return;
    setUpdatingStage(true);
    try {
      await onChangeStage(lead.id, nextStage);
    } finally {
      setUpdatingStage(false);
    }
  };

  const applyReminderPreset = (hoursAhead) => {
    setAddReminder(true);
    const dt = new Date(Date.now() + hoursAhead * 3600 * 1000);
    setFollowUpAt(toLocalDateTimeInput(dt));
  };

  const handleSubmitNote = async (e) => {
    e.preventDefault();
    if (!noteText.trim() || !onCreateNote) return;
    setSavingNote(true);
    setLastRedactionNotice(null);
    try {
      const res = await onCreateNote({
        leadId: lead.id,
        content: noteText.trim(),
        followUpAt: addReminder && followUpAt ? new Date(followUpAt).toISOString() : null,
        followUpLabel: addReminder && followUpLabel.trim() ? followUpLabel.trim() : null,
      });
      setNoteText('');
      setAddReminder(false);
      setFollowUpAt('');
      setFollowUpLabel('');
      if (res?.redactionReport?.piiRedactedCount > 0) {
        setLastRedactionNotice(res.redactionReport);
      }
    } finally {
      setSavingNote(false);
    }
  };

  const filteredTimeline =
    channelFilter === 'ALL'
      ? timeline || []
      : (timeline || []).filter((item) => item.channel === channelFilter);

  const activeStageIdx = PIPELINE_STAGES.indexOf(lead.stage);
  const openRemindersCount = (notes || []).filter((n) => n.followUpAt && !n.completed).length;

  return (
    <div
      onCopy={handleSensitiveCopy}
      className="pii-protected swiss-card rounded-xl overflow-hidden flex flex-col"
    >
      {/* Top Student Identity Header */}
      <div className="p-5 border-b border-[#E5E3DC]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-extrabold text-[#141413] tracking-tight leading-snug">
                {lead.fullName}
              </h2>
              {lead.sla?.breached && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]">
                  <AlertTriangle className="w-3 h-3" />
                  {lead.sla.type === 'FIRST_RESPONSE_BREACH' ? 'SLA Breach (>4h)' : 'Follow-up Overdue'}
                </span>
              )}
            </div>
            <p className="text-xs text-[#6E6C66] mt-1">
              {lead.programInterest} ({lead.degreeLevel}) • {lead.entranceExam} • {lead.city}, {lead.state} •{' '}
              <span className="font-mono text-[#141413]">{lead.id}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span
              className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
                STAGE_STYLES[lead.stage] || 'bg-[#F4F3EE] text-[#141413] border-[#E5E3DC]'
              }`}
            >
              {lead.stage}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#ECF5EE] text-[#14532D] border border-[#C7DEC9]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#166534]" />
              DPDP Consent Verified
            </span>
          </div>
        </div>

        {/* Light Recessed Alpine Sage Protected Contact Vault (Zero Black Box!) */}
        <div className="mt-4 rounded-lg swiss-vault p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-md bg-[#E4EFE7] border border-[#D2E0D6] flex items-center justify-center text-[#166534] shrink-0">
                <Lock className="w-3.5 h-3.5" />
              </div>
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#6E6C66] block leading-none">
                  Masked Mobile • Server Vault
                </span>
                <span className="font-mono font-bold text-[#141413] mt-1 block">
                  {lead.maskedPhone}
                </span>
              </div>
            </div>

            <div className="h-7 w-px bg-[#D2E0D6] hidden sm:block" />

            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#6E6C66] block leading-none">
                Masked Email
              </span>
              <span className="font-mono font-bold text-[#141413] mt-1 block">
                {lead.maskedEmail}
              </span>
            </div>

            {lead.guardianName && (
              <>
                <div className="h-7 w-px bg-[#D2E0D6] hidden xl:block" />
                <div className="hidden sm:block">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#6E6C66] block leading-none">
                    Guardian ({lead.guardianName})
                  </span>
                  <span className="font-mono font-semibold text-[#141413] mt-1 block">
                    {lead.maskedGuardianPhone}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Uniform Swiss Action Proxy Buttons (1 Alpine Pine Primary + Crisp White Outlines) */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onTriggerProxy(lead, 'CALL')}
              className="px-3.5 py-1.5 rounded-md bg-[#166534] hover:bg-[#14532D] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Phone className="w-3.5 h-3.5" />
              Call
            </button>
            <button
              type="button"
              onClick={() => onTriggerProxy(lead, 'WHATSAPP')}
              className="px-3 py-1.5 rounded-md bg-white hover:bg-[#F7F6F2] text-[#141413] border border-[#D8D5CC] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5 text-[#166534]" />
              WhatsApp
            </button>
            <button
              type="button"
              onClick={() => onTriggerProxy(lead, 'SMS')}
              className="px-3 py-1.5 rounded-md bg-white hover:bg-[#F7F6F2] text-[#141413] border border-[#D8D5CC] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#6E6C66]" />
              SMS
            </button>
            <button
              type="button"
              onClick={() => onTriggerProxy(lead, 'EMAIL')}
              className="px-3 py-1.5 rounded-md bg-white hover:bg-[#F7F6F2] text-[#141413] border border-[#D8D5CC] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5 text-[#6E6C66]" />
              Email
            </button>
          </div>
        </div>

        {/* Clean 5-Stage Horizontal Stepper */}
        <div className="mt-4">
          <div className="grid grid-cols-5 gap-1.5">
            {PIPELINE_STAGES.map((stage, idx) => {
              const isCurrent = stage === lead.stage;
              const isCompleted = idx < activeStageIdx;
              return (
                <button
                  key={stage}
                  type="button"
                  disabled={updatingStage}
                  onClick={() => handleStageSelect(stage)}
                  className={`px-2 py-2 rounded-lg border text-xs font-semibold text-center transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-[#ECF5EE] text-[#14532D] border-[#166534]'
                      : isCompleted
                        ? 'bg-[#F4F3EE] text-[#141413] border-[#E5E3DC] hover:border-[#C7DEC9]'
                        : 'bg-white text-[#6E6C66] border-[#E5E3DC] hover:text-[#141413]'
                  }`}
                >
                  <span className="inline-flex items-center justify-center gap-1 truncate">
                    {isCompleted && <CheckCircle2 className="w-3 h-3 text-[#166534] shrink-0" />}
                    <span className="truncate">{stage}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Dossier Section Tabs */}
      <div className="px-5 border-b border-[#E5E3DC] bg-white flex items-center justify-between gap-2">
        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={() => setActiveTab('timeline')}
            className={`py-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'timeline'
                ? 'border-[#166534] text-[#141413]'
                : 'border-transparent text-[#6E6C66] hover:text-[#141413]'
            }`}
          >
            Activity Timeline ({timeline?.length || 0})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('notes')}
            className={`py-3 text-xs font-semibold border-b-2 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'notes'
                ? 'border-[#166534] text-[#141413]'
                : 'border-transparent text-[#6E6C66] hover:text-[#141413]'
            }`}
          >
            <StickyNote className="w-3.5 h-3.5" />
            Notes &amp; Follow-ups ({notes.length})
            {openRemindersCount > 0 && (
              <span className="w-1.5 h-1.5 rounded-full bg-[#166534]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`py-3 text-xs font-semibold border-b-2 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'profile'
                ? 'border-[#166534] text-[#141413]'
                : 'border-transparent text-[#6E6C66] hover:text-[#141413]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            DPDP &amp; Profile
          </button>
        </div>

        {activeTab === 'timeline' && onOpenSimulateForLead && (
          <button
            type="button"
            onClick={() => onOpenSimulateForLead(lead.id)}
            className="text-xs font-semibold text-[#166534] hover:text-[#14532D] inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Simulate Event
          </button>
        )}
      </div>

      {/* Tab Body */}
      <div className="p-5 flex-1">
        {activeTab === 'timeline' && (
          <div>
            {/* Channel Filter Pills */}
            <div className="flex flex-wrap gap-1.5 mb-4">
              {['ALL', 'CALL', 'WHATSAPP', 'SMS', 'EMAIL', 'WEB_CHAT', 'VIDEO_CALL', 'WALK_IN'].map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChannelFilter(ch)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                    channelFilter === ch
                      ? 'bg-[#166534] text-white border-[#166534]'
                      : 'bg-white text-[#6E6C66] border-[#E5E3DC] hover:text-[#141413]'
                  }`}
                >
                  {ch === 'ALL' ? 'All Channels' : CHANNEL_LABELS[ch]}
                </button>
              ))}
            </div>

            {filteredTimeline.length === 0 ? (
              <div className="border border-dashed border-[#D8D5CC] rounded-lg p-8 text-center text-xs text-[#6E6C66]">
                No interactions logged for this channel filter yet.
              </div>
            ) : (
              <div className="divide-y divide-[#E5E3DC]">
                {filteredTimeline.map((item) => {
                  const Icon = CHANNEL_ICONS[item.channel] || Globe;
                  return (
                    <article key={item.id} className="py-3.5 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F4F3EE] border border-[#E5E3DC] text-[#141413] text-[10px] font-mono font-bold uppercase">
                            <Icon className="w-3 h-3 text-[#6E6C66]" />
                            {CHANNEL_LABELS[item.channel] || item.channel}
                          </span>
                          <span className="text-xs font-semibold text-[#141413]">{item.actorName}</span>
                          <span className="text-[10px] font-mono text-[#166534] font-semibold">
                            {item.processingBadge || 'Redacted • Local'}
                          </span>
                          {item.proxyRefId && (
                            <span className="text-[10px] font-mono text-[#6E6C66]">
                              {item.proxyRefId}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 text-[11px] font-mono text-[#6E6C66]">
                          <Clock className="w-3 h-3" />
                          <span>{formatIstDateTime(item.occurredAt)}</span>
                          <span>• {formatRelativeHours(item.occurredAt)}</span>
                        </div>
                      </div>

                      <div className="text-[13px] text-[#141413] leading-relaxed">
                        {renderHighlightedRedactions(item.redactedContent)}
                      </div>

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6E6C66]">
                        <span>{item.aiSummary}</span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${
                            INTENT_STYLES[item.intentTag] || INTENT_STYLES.GENERAL_INQUIRY
                          }`}
                        >
                          {item.intentTag.replace(/_/g, ' ')}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'notes' && (
          <div className="space-y-5">
            {onCreateNote && (
              <form
                onSubmit={handleSubmitNote}
                className="rounded-lg border border-[#E5E3DC] bg-[#F7F6F2] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-[#141413]">
                    Add Counsellor Note or Follow-up
                  </label>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#14532D] bg-[#ECF5EE] px-2 py-0.5 rounded-full border border-[#C7DEC9]">
                    <ShieldCheck className="w-3 h-3 text-[#166534]" />
                    Auto-redacts PII locally
                  </span>
                </div>

                <textarea
                  rows={2}
                  required
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Write counselling notes or next step... Any phone, email, or Aadhaar typed here is scrubbed locally before saving."
                  className="w-full rounded-lg border border-[#E5E3DC] bg-white px-3.5 py-2.5 text-xs text-[#141413] placeholder:text-[#A19F99] focus:outline-none focus:border-[#166534]"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAddReminder((v) => !v)}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                        addReminder
                          ? 'bg-[#ECF5EE] text-[#14532D] border-[#C7DEC9]'
                          : 'bg-white text-[#6E6C66] border-[#E5E3DC] hover:text-[#141413]'
                      }`}
                    >
                      <CalendarClock className="w-3.5 h-3.5" />
                      {addReminder ? 'Reminder attached' : 'Set reminder'}
                    </button>

                    <button
                      type="button"
                      onClick={() => applyReminderPreset(2)}
                      className="px-2 py-1 rounded-md bg-white hover:bg-[#F4F3EE] border border-[#E5E3DC] text-[11px] text-[#6E6C66] cursor-pointer"
                    >
                      +2h
                    </button>
                    <button
                      type="button"
                      onClick={() => applyReminderPreset(24)}
                      className="px-2 py-1 rounded-md bg-white hover:bg-[#F4F3EE] border border-[#E5E3DC] text-[11px] text-[#6E6C66] cursor-pointer"
                    >
                      Tomorrow
                    </button>
                    <button
                      type="button"
                      onClick={() => applyReminderPreset(48)}
                      className="px-2 py-1 rounded-md bg-white hover:bg-[#F4F3EE] border border-[#E5E3DC] text-[11px] text-[#6E6C66] cursor-pointer"
                    >
                      In 2 days
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={savingNote || !noteText.trim()}
                    className="px-4 py-1.5 rounded-md bg-[#166534] hover:bg-[#14532D] disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                  >
                    {savingNote ? 'Saving...' : 'Save Note'}
                  </button>
                </div>

                {addReminder && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#E5E3DC]">
                    <div>
                      <label className="block text-[11px] font-medium text-[#6E6C66] mb-1">
                        Follow-up Date &amp; Time
                      </label>
                      <input
                        type="datetime-local"
                        required={addReminder}
                        value={followUpAt}
                        onChange={(e) => setFollowUpAt(e.target.value)}
                        className="w-full rounded-md border border-[#E5E3DC] bg-white px-2.5 py-1.5 text-xs text-[#141413]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#6E6C66] mb-1">
                        Reminder Label (Optional)
                      </label>
                      <input
                        type="text"
                        value={followUpLabel}
                        onChange={(e) => setFollowUpLabel(e.target.value)}
                        placeholder="e.g., Follow up on hostel loan letter"
                        className="w-full rounded-md border border-[#E5E3DC] bg-white px-2.5 py-1.5 text-xs text-[#141413]"
                      />
                    </div>
                  </div>
                )}

                {lastRedactionNotice && (
                  <div className="rounded-md swiss-vault px-3 py-2 text-xs text-[#14532D] flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#166534] shrink-0" />
                    <span>
                      <strong>Zero-Leak Protection:</strong> Scrubbed{' '}
                      <strong>{lastRedactionNotice.piiRedactedCount}</strong> raw PII item(s) (
                      {lastRedactionNotice.redactionTypes.join(', ')}) locally before saving.
                    </span>
                  </div>
                )}
              </form>
            )}

            {notes.length === 0 ? (
              <div className="border border-dashed border-[#D8D5CC] rounded-lg p-8 text-center text-xs text-[#6E6C66]">
                No counsellor notes or follow-ups yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {notes.map((n) => {
                  const isOverdue = n.followUpAt && !n.completed && Date.parse(n.followUpAt) < Date.now();
                  return (
                    <div
                      key={n.id}
                      className={`rounded-lg border p-3.5 transition-colors ${
                        n.completed
                          ? 'bg-[#F7F6F2] border-[#E5E3DC] opacity-75'
                          : isOverdue
                            ? 'bg-[#FEF2F2]/40 border-[#FECACA]'
                            : 'bg-white border-[#E5E3DC]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        {n.followUpAt && onToggleNoteComplete ? (
                          <button
                            type="button"
                            onClick={() => onToggleNoteComplete(n.id, !n.completed)}
                            className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                              n.completed
                                ? 'bg-[#166534] border-[#166534] text-white'
                                : 'border-[#C9C6BC] bg-white hover:border-[#166534] text-transparent'
                            }`}
                          >
                            <Check className="w-3 h-3" />
                          </button>
                        ) : (
                          <Circle className="w-3 h-3 text-[#C9C6BC] mt-1 shrink-0" />
                        )}
                        <div className="min-w-0 flex-1">
                          {n.followUpAt && (
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                              <span
                                className={`text-xs font-semibold ${
                                  n.completed ? 'line-through text-[#6E6C66]' : 'text-[#141413]'
                                }`}
                              >
                                {n.followUpLabel || 'Scheduled follow-up'}
                              </span>
                              <span
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                                  n.completed
                                    ? 'bg-[#ECF5EE] text-[#14532D] border-[#C7DEC9]'
                                    : isOverdue
                                      ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                                      : 'bg-[#F4F3EE] text-[#141413] border-[#E5E3DC]'
                                }`}
                              >
                                {n.completed ? 'Done' : formatDueRelative(n.followUpAt)}
                              </span>
                            </div>
                          )}
                          <p
                            className={`text-xs leading-relaxed ${
                              n.completed ? 'text-[#6E6C66] line-through' : 'text-[#141413]'
                            }`}
                          >
                            {renderHighlightedRedactions(n.redactedNote)}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[#6E6C66]">
                            <span>{n.authorName}</span>
                            <span>•</span>
                            <span className="font-mono">{formatIstDateTime(n.createdAt)}</span>
                            {n.piiRedactedCount > 0 && (
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#ECF5EE] text-[#14532D] border border-[#C7DEC9]">
                                {n.piiRedactedCount} PII scrubbed
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'profile' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="rounded-lg border border-[#E5E3DC] p-4 space-y-2.5 bg-[#FAF9F6]">
              <div className="font-bold text-[#141413] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#166534]" />
                DPDP Act Section 6 Governance
              </div>
              <div className="space-y-1.5 text-[#6E6C66]">
                <div className="flex justify-between gap-2">
                  <span>Consent Status</span>
                  <span className="font-semibold text-[#14532D]">Granted &amp; Logged</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Recorded On</span>
                  <span className="font-mono text-[#141413]">{formatIstDateTime(lead.dpdpConsent?.timestamp)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Auto-Purge Date</span>
                  <span className="font-mono text-[#141413]">{formatIstDate(lead.dpdpConsent?.retentionUntil)}</span>
                </div>
                <div className="pt-1.5 border-t border-[#E5E3DC]">
                  <span className="block mb-0.5">Stated Purpose</span>
                  <span className="text-[#141413]">{lead.dpdpConsent?.purpose}</span>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-[#E5E3DC] p-4 space-y-2.5 bg-[#FAF9F6]">
              <div className="font-bold text-[#141413]">Lead &amp; SLA Metadata</div>
              <div className="space-y-1.5 text-[#6E6C66]">
                <div className="flex justify-between gap-2">
                  <span>Assigned Counsellor</span>
                  <span className="font-semibold text-[#141413]">{lead.assignedCounsellorName}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Source</span>
                  <span className="text-[#141413]">{lead.source}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Intake Cycle</span>
                  <span className="font-mono text-[#141413]">{lead.intakeYear}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>SLA Status</span>
                  <span className={lead.sla?.breached ? 'font-semibold text-[#B91C1C]' : 'font-semibold text-[#14532D]'}>
                    {lead.sla?.label}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Created</span>
                  <span className="font-mono text-[#141413]">{formatIstDateTime(lead.createdAt)}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
