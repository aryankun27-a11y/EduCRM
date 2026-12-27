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
  Sparkles,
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
  PRIORITY_STYLES,
  STAGE_STYLES,
  formatIstDateTime,
  formatIstDate,
  formatRelativeHours,
  formatDueRelative,
  getInitials,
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
          className="inline-block px-1.5 py-0.5 mx-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-mono text-[11px] font-semibold"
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
      <div className="bg-white border border-slate-200/80 rounded-2xl p-12 text-center shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="w-6 h-6 border-2 border-slate-200 border-t-slate-700 rounded-full animate-spin mx-auto" />
        <p className="text-xs text-slate-500 mt-3">Loading protected student dossier...</p>
      </div>
    );
  }

  if (!lead) {
    return (
      <div className="bg-white border border-slate-200/80 rounded-2xl p-12 text-center shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-3">
          <Lock className="w-5 h-5 text-slate-400" />
        </div>
        <p className="text-sm font-semibold text-slate-800">Select a student to view their dossier</p>
        <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
          Contact numbers stay masked server-side. Use Action Proxy buttons to call or message in one click.
        </p>
      </div>
    );
  }

  const handleSensitiveCopy = (e) => {
    // Allow copying inside composer textarea/inputs; block on protected student info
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
  const prio = PRIORITY_STYLES[lead.priority] || PRIORITY_STYLES.MEDIUM;

  return (
    <div
      onCopy={handleSensitiveCopy}
      className="pii-protected crm-card rounded-2xl overflow-hidden flex flex-col"
    >
      {/* Top Student Identity Header */}
      <div className="p-5 border-b border-[#ECEAE4]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#0C111D] text-white text-sm font-extrabold flex items-center justify-center shrink-0">
              {getInitials(lead.fullName)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-extrabold text-[#0C111D] tracking-tight leading-snug">
                  {lead.fullName}
                </h2>
                <span className="font-mono text-[11px] text-stone-400">{lead.id}</span>
                <span
                  className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${prio.badge}`}
                >
                  {prio.label} Priority
                </span>
                <span
                  className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                    STAGE_STYLES[lead.stage] || 'bg-stone-100 text-stone-700 border-stone-200'
                  }`}
                >
                  {lead.stage}
                </span>
                {lead.sla?.breached && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                    <AlertTriangle className="w-3 h-3" />
                    {lead.sla.type === 'FIRST_RESPONSE_BREACH' ? 'Response Overdue' : 'Follow-up Overdue'}
                  </span>
                )}
              </div>
              <p className="text-xs text-stone-600 mt-1">
                <strong className="font-semibold text-[#0C111D]">{lead.programInterest}</strong> ({lead.degreeLevel}) • {lead.entranceExam} • {lead.city}, {lead.state}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80">
              <ShieldCheck className="w-3.5 h-3.5" />
              DPDP Consent Verified
            </span>
          </div>
        </div>

        {/* Signature Obsidian Protected Contact Vault Bar + One-Click Action Proxy */}
        <div className="mt-4 rounded-xl bg-[#0C111D] text-white p-3.5 flex flex-wrap items-center justify-between gap-3 shadow-sm">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-400/25 flex items-center justify-center shrink-0">
                <Lock className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block leading-none">
                  Masked Mobile
                </span>
                <span className="font-mono font-semibold text-white mt-0.5 block">
                  {lead.maskedPhone}
                </span>
              </div>
            </div>

            <div className="h-6 w-px bg-white/10 hidden sm:block" />

            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block leading-none">
                Masked Email
              </span>
              <span className="font-mono font-semibold text-slate-200 mt-0.5 block">
                {lead.maskedEmail}
              </span>
            </div>

            {lead.guardianName && (
              <>
                <div className="h-6 w-px bg-white/10 hidden xl:block" />
                <div className="hidden sm:block">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block leading-none">
                    Guardian ({lead.guardianName})
                  </span>
                  <span className="font-mono font-medium text-slate-300 mt-0.5 block">
                    {lead.maskedGuardianPhone}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* 1-Click Action Proxy Triggers */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onTriggerProxy(lead, 'CALL')}
              className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-[#0C111D] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Phone className="w-3.5 h-3.5" />
              Call
            </button>
            <button
              type="button"
              onClick={() => onTriggerProxy(lead, 'WHATSAPP')}
              className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#0C111D] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              WhatsApp
            </button>
            <button
              type="button"
              onClick={() => onTriggerProxy(lead, 'SMS')}
              className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/10 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5 text-teal-300" />
              SMS
            </button>
            <button
              type="button"
              onClick={() => onTriggerProxy(lead, 'EMAIL')}
              className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/10 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5 text-amber-300" />
              Email
            </button>
          </div>
        </div>

        {/* Clean Connected Pipeline Stage Stepper */}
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
                  className={`px-2 py-2 rounded-xl border text-xs font-semibold text-center transition-all cursor-pointer ${
                    isCurrent
                      ? 'bg-teal-700 text-white border-teal-700 shadow-xs'
                      : isCompleted
                        ? 'bg-emerald-50/80 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                        : 'bg-[#FAF9F6] text-stone-500 border-[#E7E5DF] hover:border-stone-300 hover:text-[#0C111D]'
                  }`}
                >
                  <span className="inline-flex items-center justify-center gap-1 truncate">
                    {isCompleted && <CheckCircle2 className="w-3 h-3 shrink-0" />}
                    <span className="truncate">{stage}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Dossier Section Tabs */}
      <div className="px-5 border-b border-slate-100 bg-slate-50/40 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('timeline')}
            className={`px-3 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'timeline'
                ? 'border-slate-900 text-slate-950'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Activity Timeline ({timeline?.length || 0})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('notes')}
            className={`px-3 py-2.5 text-xs font-semibold border-b-2 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'notes'
                ? 'border-slate-900 text-slate-950'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <StickyNote className="w-3.5 h-3.5" />
            Notes &amp; Follow-ups
            {notes.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-slate-200/80 text-slate-700">
                {notes.length}
              </span>
            )}
            {openRemindersCount > 0 && (
              <span className="w-1.5 h-1.5 rounded-full bg-blue-600" title={`${openRemindersCount} active reminders`} />
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`px-3 py-2.5 text-xs font-semibold border-b-2 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'profile'
                ? 'border-slate-900 text-slate-950'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            DPDP &amp; Details
          </button>
        </div>

        {activeTab === 'timeline' && onOpenSimulateForLead && (
          <button
            type="button"
            onClick={() => onOpenSimulateForLead(lead.id)}
            className="text-xs font-medium text-blue-600 hover:text-blue-800 inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Log / Simulate Event
          </button>
        )}
      </div>

      {/* Tab Body */}
      <div className="p-5 flex-1">
        {activeTab === 'timeline' && (
          <div>
            {/* Channel Filter Chips */}
            <div className="flex flex-wrap gap-1.5 mb-4">
              {['ALL', 'CALL', 'WHATSAPP', 'SMS', 'EMAIL', 'WEB_CHAT', 'VIDEO_CALL', 'WALK_IN'].map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChannelFilter(ch)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                    channelFilter === ch
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {ch === 'ALL' ? 'All Channels' : CHANNEL_LABELS[ch]}
                </button>
              ))}
            </div>

            {filteredTimeline.length === 0 ? (
              <div className="border border-dashed border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
                No interactions logged for this channel filter yet.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredTimeline.map((item) => {
                  const Icon = CHANNEL_ICONS[item.channel] || Globe;
                  return (
                    <article
                      key={item.id}
                      className="border border-slate-200/80 rounded-xl bg-white overflow-hidden hover:border-slate-300/80 transition-colors"
                    >
                      <div className="px-4 py-2.5 bg-slate-50/70 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-800 text-[11px] font-semibold">
                            <Icon className="w-3 h-3 text-slate-600" />
                            {CHANNEL_LABELS[item.channel] || item.channel}
                          </span>
                          <span className="text-xs font-semibold text-slate-800">{item.actorName}</span>
                          <span className="text-[10px] uppercase tracking-wider text-slate-400 font-medium">
                            {item.direction.replace('_', ' ')}
                          </span>
                          {item.proxyRefId && (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-50 text-blue-700">
                              {item.proxyRefId}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 text-[11px] text-slate-400">
                          <Clock className="w-3 h-3" />
                          <span>{formatIstDateTime(item.occurredAt)}</span>
                          <span>• {formatRelativeHours(item.occurredAt)}</span>
                        </div>
                      </div>

                      <div className="px-4 py-3 text-[13px] text-slate-700 leading-relaxed">
                        {renderHighlightedRedactions(item.redactedContent)}
                      </div>

                      <div className="px-4 py-2 bg-slate-50/50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-start gap-1.5 text-[11px] text-slate-500 flex-1 min-w-[200px]">
                          <Sparkles className="w-3.5 h-3.5 text-blue-500 mt-0.5 shrink-0" />
                          <span>{item.aiSummary}</span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                              INTENT_STYLES[item.intentTag] || INTENT_STYLES.GENERAL_INQUIRY
                            }`}
                          >
                            {item.intentTag.replace(/_/g, ' ')}
                          </span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                            {item.processingBadge || 'Redacted • Local'}
                          </span>
                        </div>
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
            {/* Quick Note & Follow-Up Composer */}
            {onCreateNote && (
              <form
                onSubmit={handleSubmitNote}
                className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-800">
                    Add Counsellor Note or Follow-up
                  </label>
                  <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/70">
                    <ShieldCheck className="w-3 h-3" />
                    Auto-redacts phone/email locally
                  </span>
                </div>

                <textarea
                  rows={2}
                  required
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Write counselling notes, scholarship discussion, or next step... (If you accidentally paste a phone number or email, EduCRM scrubs it before saving.)"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                />

                {/* Optional Follow-up Reminder Controls */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAddReminder((v) => !v)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                        addReminder
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <CalendarClock className="w-3.5 h-3.5" />
                      {addReminder ? 'Reminder attached' : 'Set follow-up reminder'}
                    </button>

                    <button
                      type="button"
                      onClick={() => applyReminderPreset(2)}
                      className="px-2 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-[11px] text-slate-600 cursor-pointer"
                    >
                      +2h
                    </button>
                    <button
                      type="button"
                      onClick={() => applyReminderPreset(24)}
                      className="px-2 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-[11px] text-slate-600 cursor-pointer"
                    >
                      Tomorrow
                    </button>
                    <button
                      type="button"
                      onClick={() => applyReminderPreset(48)}
                      className="px-2 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-[11px] text-slate-600 cursor-pointer"
                    >
                      In 2 days
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={savingNote || !noteText.trim()}
                    className="px-4 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                  >
                    {savingNote ? 'Saving...' : 'Save Note'}
                  </button>
                </div>

                {addReminder && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-200/70">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Follow-up Date &amp; Time
                      </label>
                      <input
                        type="datetime-local"
                        required={addReminder}
                        value={followUpAt}
                        onChange={(e) => setFollowUpAt(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Reminder Title (Optional)
                      </label>
                      <input
                        type="text"
                        value={followUpLabel}
                        onChange={(e) => setFollowUpLabel(e.target.value)}
                        placeholder="e.g., Follow up on hostel loan letter"
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </div>
                  </div>
                )}

                {lastRedactionNotice && (
                  <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>
                      <strong>Zero-Leak Protection:</strong> Automatically scrubbed{' '}
                      <strong>{lastRedactionNotice.piiRedactedCount}</strong> raw PII item(s) (
                      {lastRedactionNotice.redactionTypes.join(', ')}) locally before saving.
                    </span>
                  </div>
                )}
              </form>
            )}

            {/* Notes & Follow-ups List */}
            {notes.length === 0 ? (
              <div className="border border-dashed border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
                No counsellor notes or follow-ups yet. Add one above to stay on top of this student.
              </div>
            ) : (
              <div className="space-y-2.5">
                {notes.map((n) => {
                  const isOverdue = n.followUpAt && !n.completed && Date.parse(n.followUpAt) < Date.now();
                  return (
                    <div
                      key={n.id}
                      className={`rounded-xl border p-3.5 transition-colors ${
                        n.completed
                          ? 'bg-slate-50/70 border-slate-200/60 opacity-75'
                          : isOverdue
                            ? 'bg-rose-50/30 border-rose-200'
                            : 'bg-white border-slate-200/80'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          {n.followUpAt && onToggleNoteComplete ? (
                            <button
                              type="button"
                              onClick={() => onToggleNoteComplete(n.id, !n.completed)}
                              title={n.completed ? 'Reopen reminder' : 'Mark follow-up complete'}
                              className={`mt-0.5 w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                                n.completed
                                  ? 'bg-emerald-600 border-emerald-600 text-white'
                                  : 'border-slate-300 bg-white hover:border-blue-500 text-transparent'
                              }`}
                            >
                              <Check className="w-3 h-3" />
                            </button>
                          ) : (
                            <Circle className="w-3 h-3 text-slate-300 mt-1 shrink-0" />
                          )}
                          <div className="min-w-0 flex-1">
                            {n.followUpAt && (
                              <div className="flex flex-wrap items-center gap-2 mb-1">
                                <span
                                  className={`text-xs font-semibold ${
                                    n.completed ? 'line-through text-slate-500' : 'text-slate-900'
                                  }`}
                                >
                                  {n.followUpLabel || 'Scheduled follow-up'}
                                </span>
                                <span
                                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                    n.completed
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : isOverdue
                                        ? 'bg-rose-100 text-rose-700'
                                        : 'bg-blue-50 text-blue-700'
                                  }`}
                                >
                                  {n.completed ? 'Done' : formatDueRelative(n.followUpAt)}
                                </span>
                              </div>
                            )}
                            <p
                              className={`text-xs leading-relaxed ${
                                n.completed ? 'text-slate-500 line-through' : 'text-slate-700'
                              }`}
                            >
                              {renderHighlightedRedactions(n.redactedNote)}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                              <span>{n.authorName}</span>
                              <span>•</span>
                              <span>{formatIstDateTime(n.createdAt)}</span>
                              {n.piiRedactedCount > 0 && (
                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                                  {n.piiRedactedCount} PII scrubbed
                                </span>
                              )}
                            </div>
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
            <div className="rounded-xl border border-slate-200/80 p-4 space-y-2.5">
              <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                DPDP Act Section 6 Governance
              </div>
              <div className="space-y-1.5 text-slate-600">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Consent Status</span>
                  <span className="font-semibold text-emerald-700">Granted &amp; Logged</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Recorded On</span>
                  <span className="font-mono text-slate-800">{formatIstDateTime(lead.dpdpConsent?.timestamp)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Auto-Purge Date</span>
                  <span className="font-mono text-slate-800">{formatIstDate(lead.dpdpConsent?.retentionUntil)}</span>
                </div>
                <div className="pt-1.5 border-t border-slate-100">
                  <span className="text-slate-400 block mb-0.5">Stated Purpose</span>
                  <span className="text-slate-700">{lead.dpdpConsent?.purpose}</span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 p-4 space-y-2.5">
              <div className="font-semibold text-slate-900">Lead &amp; SLA Metadata</div>
              <div className="space-y-1.5 text-slate-600">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Assigned Counsellor</span>
                  <span className="font-medium text-slate-900">{lead.assignedCounsellorName}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Acquisition Source</span>
                  <span className="text-slate-800">{lead.source}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Intake Cycle</span>
                  <span className="font-mono text-slate-800">{lead.intakeYear}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">SLA Status</span>
                  <span className={lead.sla?.breached ? 'font-semibold text-rose-700' : 'font-semibold text-emerald-700'}>
                    {lead.sla?.label}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Created</span>
                  <span className="font-mono text-slate-700">{formatIstDateTime(lead.createdAt)}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
