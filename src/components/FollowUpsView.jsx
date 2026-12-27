import React, { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Phone,
  MessageSquare,
  AlertTriangle,
  CalendarClock,
  RefreshCw,
  ArrowUpRight,
  CheckCircle2,
} from 'lucide-react';
import {
  STAGE_STYLES,
  formatDueRelative,
  formatIstDateTime,
  getInitials,
} from '../utils/formatters';
import { renderHighlightedRedactions } from './StudentTimelinePanel';

export default function FollowUpsView({
  api,
  refreshNonce,
  onPerimeterBlocked,
  onTriggerProxy,
  onOpenLead,
  onNotify,
  onStatsChange,
}) {
  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('PENDING'); // PENDING | OVERDUE | ALL

  const loadReminders = async () => {
    setLoading(true);
    try {
      const res = await api.getUpcomingReminders(true);
      const list = res.reminders || [];
      setReminders(list);
      onStatsChange?.({
        pendingFollowUps: res.pendingCount || 0,
        overdueFollowUps: res.overdueCount || 0,
      });
    } catch (err) {
      if (err.name === 'PerimeterBlockedError') onPerimeterBlocked(err.payload);
      else onNotify('error', err.message || 'Failed to load follow-up reminders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReminders();
  }, [refreshNonce]);

  const handleToggle = async (item) => {
    try {
      await api.toggleNoteComplete(item.id, !item.completed);
      onNotify(
        'success',
        !item.completed ? 'Follow-up marked complete.' : 'Follow-up reopened.'
      );
      await loadReminders();
    } catch (err) {
      if (err.name === 'PerimeterBlockedError') onPerimeterBlocked(err.payload);
      else onNotify('error', err.message || 'Could not update reminder');
    }
  };

  const pendingList = reminders.filter((r) => !r.completed);
  const overdueList = pendingList.filter((r) => r.isOverdue);
  const completedList = reminders.filter((r) => r.completed);

  const visible =
    filter === 'OVERDUE'
      ? overdueList
      : filter === 'ALL'
        ? reminders
        : pendingList;

  return (
    <div className="space-y-4">
      {/* Unified Swiss 3-Column KPI Strip */}
      <div className="swiss-card rounded-xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E5E3DC]">
        <div className="px-5 py-4">
          <div className="flex items-center justify-between">
            <span
              className={`text-2xl font-extrabold font-mono ${
                overdueList.length > 0 ? 'text-[#B91C1C]' : 'text-[#141413]'
              }`}
            >
              {overdueList.length}
            </span>
            <span
              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                overdueList.length > 0
                  ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                  : 'bg-[#ECF5EE] text-[#14532D] border-[#C7DEC9]'
              }`}
            >
              {overdueList.length > 0 ? 'Priority' : 'On Track'}
            </span>
          </div>
          <div className="text-xs text-[#6E6C66] mt-1.5">Overdue Follow-ups</div>
        </div>

        <div className="px-5 py-4">
          <div className="text-2xl font-extrabold font-mono text-[#141413]">{pendingList.length}</div>
          <div className="text-xs text-[#6E6C66] mt-1.5">Total Pending Reminders</div>
        </div>

        <div className="px-5 py-4">
          <div className="flex items-center justify-between">
            <span className="text-2xl font-extrabold font-mono text-[#14532D]">
              {completedList.length}
            </span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#ECF5EE] text-[#14532D] border border-[#C7DEC9]">
              Audit Logged
            </span>
          </div>
          <div className="text-xs text-[#6E6C66] mt-1.5">Completed</div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg bg-white border border-[#E5E3DC] p-0.5">
          {[
            { id: 'PENDING', label: `Pending (${pendingList.length})` },
            { id: 'OVERDUE', label: `Overdue (${overdueList.length})` },
            { id: 'ALL', label: `All (${reminders.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                filter === tab.id
                  ? 'bg-[#166534] text-white'
                  : 'text-[#6E6C66] hover:text-[#141413]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={loadReminders}
          className="px-3 py-1.5 rounded-lg bg-white border border-[#E5E3DC] hover:bg-[#F7F6F2] text-xs font-medium text-[#6E6C66] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Reminders List */}
      {loading ? (
        <div className="swiss-card rounded-xl p-10 text-center text-xs text-[#6E6C66]">
          Loading follow-up reminders...
        </div>
      ) : visible.length === 0 ? (
        <div className="swiss-card rounded-xl p-12 text-center">
          <div className="w-11 h-11 rounded-lg bg-[#ECF5EE] border border-[#C7DEC9] text-[#166534] flex items-center justify-center mx-auto mb-3">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <p className="text-sm font-bold text-[#141413]">All caught up</p>
          <p className="text-xs text-[#6E6C66] mt-1">
            Open any student dossier and switch to &ldquo;Notes &amp; Follow-ups&rdquo; to schedule a reminder.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {visible.map((item) => (
            <div
              key={item.id}
              className={`pii-protected swiss-card rounded-xl p-4 transition-colors ${
                item.completed
                  ? 'opacity-70 bg-[#FAF9F6]'
                  : item.isOverdue
                    ? 'border-[#FECACA] bg-[#FEF2F2]/25'
                    : ''
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => handleToggle(item)}
                    className={`mt-1 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                      item.completed
                        ? 'bg-[#166534] border-[#166534] text-white'
                        : 'border-[#C9C6BC] bg-white hover:border-[#166534] text-transparent'
                    }`}
                  >
                    <Check className="w-3 h-3" />
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        className={`text-sm font-bold ${
                          item.completed ? 'line-through text-[#6E6C66]' : 'text-[#141413]'
                        }`}
                      >
                        {item.followUpLabel || 'Scheduled follow-up'}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-0.5 rounded-full border ${
                          item.completed
                            ? 'bg-[#ECF5EE] text-[#14532D] border-[#C7DEC9]'
                            : item.isOverdue
                              ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                              : 'bg-[#F4F3EE] text-[#141413] border-[#E5E3DC]'
                        }`}
                      >
                        {item.isOverdue && !item.completed ? (
                          <AlertTriangle className="w-3 h-3" />
                        ) : (
                          <CalendarClock className="w-3 h-3" />
                        )}
                        {item.completed ? 'Completed' : formatDueRelative(item.followUpAt)}
                      </span>
                    </div>

                    <p className="text-xs text-[#6E6C66] mt-1.5 leading-relaxed">
                      {renderHighlightedRedactions(item.redactedNote)}
                    </p>

                    {item.lead && (
                      <div className="mt-3 flex flex-wrap items-center gap-2.5 text-xs">
                        <div className="inline-flex items-center gap-2 bg-[#F7F6F2] border border-[#E5E3DC] rounded-md pl-1.5 pr-2.5 py-0.5">
                          <span className="w-5 h-5 rounded bg-white border border-[#E5E3DC] text-[#141413] text-[10px] font-bold flex items-center justify-center">
                            {getInitials(item.lead.fullName)}
                          </span>
                          <span className="font-semibold text-[#141413]">{item.lead.fullName}</span>
                          <span className="font-mono text-[11px] text-[#6E6C66]">{item.lead.maskedPhone}</span>
                        </div>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                            STAGE_STYLES[item.lead.stage] || 'bg-[#F4F3EE] text-[#141413] border-[#E5E3DC]'
                          }`}
                        >
                          {item.lead.stage}
                        </span>
                        <span className="text-[11px] font-mono text-[#6E6C66] inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatIstDateTime(item.followUpAt)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {item.lead && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onTriggerProxy(item.lead, 'CALL')}
                      className="px-3 py-1.5 rounded-md bg-[#166534] hover:bg-[#14532D] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Phone className="w-3 h-3" />
                      Call
                    </button>
                    <button
                      type="button"
                      onClick={() => onTriggerProxy(item.lead, 'WHATSAPP')}
                      className="px-2.5 py-1.5 rounded-md bg-white hover:bg-[#F7F6F2] border border-[#E5E3DC] text-[#141413] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <MessageSquare className="w-3 h-3 text-[#166534]" />
                      WA
                    </button>
                    {onOpenLead && (
                      <button
                        type="button"
                        onClick={() => onOpenLead(item.lead.id)}
                        className="px-2.5 py-1.5 rounded-md bg-white hover:bg-[#F7F6F2] border border-[#E5E3DC] text-[#141413] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        Open
                        <ArrowUpRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
