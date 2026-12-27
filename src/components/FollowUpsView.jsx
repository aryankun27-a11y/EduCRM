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
    <div className="space-y-5">
      {/* Clean Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-xs font-medium text-slate-500">Overdue Follow-ups</div>
          <div className={`text-2xl font-bold mt-1 ${overdueList.length > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
            {overdueList.length}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Needs immediate outreach</div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-xs font-medium text-slate-500">Total Pending</div>
          <div className="text-2xl font-bold text-slate-950 mt-1">{pendingList.length}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Active scheduled reminders</div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-xs font-medium text-slate-500">Completed</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">{completedList.length}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Logged to immutable audit trail</div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-white border border-slate-200/80 p-1">
          {[
            { id: 'PENDING', label: `Pending (${pendingList.length})` },
            { id: 'OVERDUE', label: `Overdue (${overdueList.length})` },
            { id: 'ALL', label: `All (${reminders.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                filter === tab.id
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={loadReminders}
          className="px-3 py-1.5 rounded-xl bg-white border border-slate-200/80 hover:bg-slate-50 text-xs font-medium text-slate-600 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Reminders List */}
      {loading ? (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-10 text-center text-xs text-slate-500">
          Loading follow-up reminders...
        </div>
      ) : visible.length === 0 ? (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-slate-900">All caught up!</p>
          <p className="text-xs text-slate-500 mt-1">
            Open any student dossier and switch to "Notes &amp; Follow-ups" to schedule a new reminder.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((item) => (
            <div
              key={item.id}
              className={`pii-protected bg-white border rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all ${
                item.completed
                  ? 'border-slate-200/70 opacity-70'
                  : item.isOverdue
                    ? 'border-rose-200 bg-rose-50/15'
                    : 'border-slate-200/80 hover:border-slate-300'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => handleToggle(item)}
                    className={`mt-1 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                      item.completed
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-slate-300 bg-white hover:border-blue-500 text-transparent'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        className={`text-sm font-semibold ${
                          item.completed ? 'line-through text-slate-500' : 'text-slate-950'
                        }`}
                      >
                        {item.followUpLabel || 'Scheduled follow-up'}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                          item.completed
                            ? 'bg-emerald-50 text-emerald-700'
                            : item.isOverdue
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-blue-50 text-blue-700'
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

                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                      {renderHighlightedRedactions(item.redactedNote)}
                    </p>

                    {item.lead && (
                      <div className="mt-3 flex flex-wrap items-center gap-2.5 text-xs">
                        <div className="inline-flex items-center gap-2 bg-slate-50 border border-slate-200/70 rounded-full pl-1 pr-2.5 py-0.5">
                          <span className="w-5 h-5 rounded-full bg-slate-800 text-white text-[10px] font-bold flex items-center justify-center">
                            {getInitials(item.lead.fullName)}
                          </span>
                          <span className="font-semibold text-slate-800">{item.lead.fullName}</span>
                          <span className="font-mono text-[11px] text-slate-500">{item.lead.maskedPhone}</span>
                        </div>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                            STAGE_STYLES[item.lead.stage] || 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {item.lead.stage}
                        </span>
                        <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatIstDateTime(item.followUpAt)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Quick Actions */}
                {item.lead && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onTriggerProxy(item.lead, 'CALL')}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Phone className="w-3 h-3" />
                      Call
                    </button>
                    <button
                      type="button"
                      onClick={() => onTriggerProxy(item.lead, 'WHATSAPP')}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <MessageSquare className="w-3 h-3" />
                      WA
                    </button>
                    {onOpenLead && (
                      <button
                        type="button"
                        onClick={() => onOpenLead(item.lead.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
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
