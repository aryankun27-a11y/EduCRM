import React, { useEffect, useState } from 'react';
import {
  Search,
  Phone,
  MessageSquare,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  MapPin,
} from 'lucide-react';
import { STAGE_STYLES, formatRelativeHours, getInitials } from '../utils/formatters';
import StudentTimelinePanel from './StudentTimelinePanel';
import FollowUpsView from './FollowUpsView';

const STAGES = ['New', 'Contacted', 'Campus Visit', 'Offered', 'Enrolled'];

export default function CounsellorView({
  api,
  activeUser,
  activeTab,
  onSelectTab,
  refreshNonce,
  onPerimeterBlocked,
  onTriggerProxy,
  onOpenSimulateForLead,
  onCopyBlocked,
  onNotify,
  onBadgesUpdate,
  onRefreshAll,
}) {
  const [leads, setLeads] = useState([]);
  const [stageCounts, setStageCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [stageFilter, setStageFilter] = useState('');
  const [search, setSearch] = useState('');

  const [selectedLeadId, setSelectedLeadId] = useState(null);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadLeads = async () => {
    setLoading(true);
    try {
      const data = await api.getLeads({ stage: stageFilter, search });
      const fetched = data.leads || [];
      setLeads(fetched);
      setStageCounts(data.stageCounts || {});
      if (!stageFilter && !search) {
        onBadgesUpdate?.({ leadsCount: fetched.length });
      }

      if (fetched.length > 0) {
        const stillExists = fetched.some((l) => l.id === selectedLeadId);
        if (!stillExists) {
          setSelectedLeadId(fetched[0].id);
        }
      } else {
        setSelectedLeadId(null);
        setSelectedDetail(null);
      }
    } catch (err) {
      if (err.name === 'PerimeterBlockedError') {
        onPerimeterBlocked(err.payload);
      } else {
        onNotify('error', err.message || 'Failed to load leads');
      }
    } finally {
      setLoading(false);
    }
  };

  const loadDetail = async (id) => {
    if (!id) return;
    setDetailLoading(true);
    try {
      const data = await api.getLeadDetail(id);
      setSelectedDetail(data);
    } catch (err) {
      if (err.name === 'PerimeterBlockedError') {
        onPerimeterBlocked(err.payload);
      } else {
        onNotify('error', err.message || 'Failed to load student dossier');
      }
    } finally {
      setDetailLoading(false);
    }
  };

  useEffect(() => {
    loadLeads();
  }, [activeUser?.id, stageFilter, refreshNonce]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadLeads();
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (selectedLeadId && activeTab !== 'followups') {
      loadDetail(selectedLeadId);
    }
  }, [selectedLeadId, activeUser?.id, refreshNonce, activeTab]);

  const handleStageChange = async (leadId, nextStage) => {
    try {
      await api.updateLeadStage(leadId, nextStage);
      onNotify('success', `Moved lead ${leadId} to ${nextStage}.`);
      await Promise.all([loadLeads(), loadDetail(leadId)]);
    } catch (err) {
      if (err.name === 'PerimeterBlockedError') onPerimeterBlocked(err.payload);
      else onNotify('error', err.message || 'Failed to update stage');
    }
  };

  const handleCreateNote = async (payload) => {
    const res = await api.createNote(payload);
    if (res.redactionReport?.piiRedactedCount > 0) {
      onNotify(
        'info',
        `Note saved — ${res.redactionReport.piiRedactedCount} raw PII item(s) scrubbed locally.`
      );
    } else {
      onNotify('success', payload.followUpAt ? 'Note & follow-up reminder saved.' : 'Note saved.');
    }
    await loadDetail(payload.leadId);
    onRefreshAll?.();
    return res;
  };

  const handleToggleNoteComplete = async (noteId, completed) => {
    await api.toggleNoteComplete(noteId, completed);
    if (selectedLeadId) await loadDetail(selectedLeadId);
    onRefreshAll?.();
  };

  if (activeTab === 'followups') {
    return (
      <FollowUpsView
        api={api}
        refreshNonce={refreshNonce}
        onPerimeterBlocked={onPerimeterBlocked}
        onTriggerProxy={onTriggerProxy}
        onOpenLead={(id) => {
          setSelectedLeadId(id);
          onSelectTab('leads');
        }}
        onNotify={onNotify}
        onStatsChange={onBadgesUpdate}
      />
    );
  }

  const slaBreachedCount = leads.filter((l) => l.sla?.breached).length;
  const visitsCount = leads.filter((l) => l.stage === 'Campus Visit').length;
  const offeredEnrolledCount = leads.filter((l) => l.stage === 'Offered' || l.stage === 'Enrolled').length;

  return (
    <div className="space-y-5">
      {/* Clean Calm KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-xs font-medium text-slate-500">My Assigned Leads</div>
          <div className="text-2xl font-bold text-slate-950 mt-1">{leads.length}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Private to your desk</div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-xs font-medium text-slate-500">Needs Attention</div>
          <div className={`text-2xl font-bold mt-1 ${slaBreachedCount > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
            {slaBreachedCount}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Overdue SLA response</div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-xs font-medium text-slate-500">Campus Visits</div>
          <div className="text-2xl font-bold text-slate-950 mt-1">{visitsCount}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Active tours &amp; walk-ins</div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-xs font-medium text-slate-500">Offered &amp; Enrolled</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">{offeredEnrolledCount}</div>
          <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
            100% consent verified
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setStageFilter('')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
              stageFilter === ''
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
            }`}
          >
            All ({leads.length})
          </button>
          {STAGES.map((stage) => (
            <button
              key={stage}
              type="button"
              onClick={() => setStageFilter(stage)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                stageFilter === stage
                  ? 'bg-slate-900 text-white border-slate-900 font-semibold'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
              }`}
            >
              {stage} {stageCounts[stage] !== undefined ? `(${stageCounts[stage]})` : ''}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student, city, course..."
              className="pl-9 pr-3.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 w-56 sm:w-64 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
            />
          </div>
          <button
            type="button"
            onClick={loadLeads}
            title="Refresh"
            className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Main Content: Split Lead Workspace OR Pipeline Board */}
      {activeTab === 'pipeline' ? (
        <div className="space-y-5">
          <div className="pii-protected grid grid-cols-1 md:grid-cols-5 gap-3">
            {STAGES.map((stage) => {
              const stageLeads = leads.filter((l) => l.stage === stage);
              return (
                <div
                  key={stage}
                  className="bg-slate-100/70 border border-slate-200/80 rounded-2xl flex flex-col"
                >
                  <div className="px-3.5 py-2.5 border-b border-slate-200/70 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">{stage}</span>
                    <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-white text-slate-600 border border-slate-200/80">
                      {stageLeads.length}
                    </span>
                  </div>
                  <div className="p-2.5 space-y-2.5 min-h-[260px]">
                    {stageLeads.map((lead) => (
                      <div
                        key={lead.id}
                        onClick={() => setSelectedLeadId(lead.id)}
                        className={`p-3 rounded-xl border bg-white cursor-pointer transition-all shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${
                          lead.id === selectedLeadId
                            ? 'border-blue-500 ring-2 ring-blue-500/15'
                            : 'border-slate-200/80 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900 truncate">
                            {lead.fullName}
                          </span>
                          {lead.sla?.breached && (
                            <span
                              className="w-2 h-2 rounded-full bg-rose-500 shrink-0"
                              title={lead.sla.label}
                            />
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                          {lead.programInterest}
                        </div>
                        <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-mono text-slate-400">
                          <span>{lead.maskedPhone}</span>
                          <span>{lead.city}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {selectedDetail?.lead && (
            <StudentTimelinePanel
              lead={selectedDetail.lead}
              timeline={selectedDetail.timeline}
              notes={selectedDetail.notes || []}
              loading={detailLoading}
              onTriggerProxy={onTriggerProxy}
              onChangeStage={handleStageChange}
              onOpenSimulateForLead={onOpenSimulateForLead}
              onCopyBlocked={onCopyBlocked}
              onCreateNote={handleCreateNote}
              onToggleNoteComplete={handleToggleNoteComplete}
            />
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Clean Lead List */}
          <div
            onCopy={(e) => {
              e.preventDefault();
              onCopyBlocked?.(selectedLeadId);
            }}
            className="pii-protected lg:col-span-5 xl:col-span-4 bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.03)] overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                Students ({leads.length})
              </span>
              <span className="text-[11px] text-slate-400">Protected list</span>
            </div>

            {loading ? (
              <div className="p-8 text-center text-xs text-slate-500">Loading students...</div>
            ) : leads.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No students match your current filter.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[720px] overflow-y-auto">
                {leads.map((lead) => {
                  const selected = lead.id === selectedLeadId;
                  return (
                    <div
                      key={lead.id}
                      onClick={() => setSelectedLeadId(lead.id)}
                      className={`p-3.5 cursor-pointer transition-all relative ${
                        selected ? 'bg-blue-50/50' : 'bg-white hover:bg-slate-50/80'
                      }`}
                    >
                      {selected && (
                        <div className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-blue-600" />
                      )}

                      <div className="flex items-start gap-3">
                        <div
                          className={`w-9 h-9 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                            selected
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {getInitials(lead.fullName)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-950 truncate">
                              {lead.fullName}
                            </span>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${
                                STAGE_STYLES[lead.stage] || 'bg-slate-100 text-slate-700 border-slate-200'
                              }`}
                            >
                              {lead.stage}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 truncate mt-0.5">
                            {lead.programInterest}
                          </div>
                          <div className="mt-2 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-mono text-slate-600">
                              {lead.maskedPhone}
                            </span>
                            <div
                              className="flex items-center gap-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => onTriggerProxy(lead, 'CALL')}
                                title="Call via Masked Proxy"
                                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-900 text-slate-700 hover:text-white transition-colors cursor-pointer"
                              >
                                <Phone className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onTriggerProxy(lead, 'WHATSAPP')}
                                title="WhatsApp Template Proxy"
                                className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white transition-colors cursor-pointer"
                              >
                                <MessageSquare className="w-3 h-3" />
                              </button>
                            </div>
                          </div>

                          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                            <span className="inline-flex items-center gap-1 truncate">
                              <MapPin className="w-3 h-3 shrink-0" />
                              {lead.city} • {formatRelativeHours(lead.lastInteractionAt)}
                            </span>
                            {lead.sla?.breached && (
                              <span className="inline-flex items-center gap-1 font-semibold text-rose-600 shrink-0">
                                <AlertTriangle className="w-3 h-3" />
                                SLA Due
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

          {/* Right: Student Dossier */}
          <div className="lg:col-span-7 xl:col-span-8">
            <StudentTimelinePanel
              lead={selectedDetail?.lead}
              timeline={selectedDetail?.timeline}
              notes={selectedDetail?.notes || []}
              loading={detailLoading}
              onTriggerProxy={onTriggerProxy}
              onChangeStage={handleStageChange}
              onOpenSimulateForLead={onOpenSimulateForLead}
              onCopyBlocked={onCopyBlocked}
              onCreateNote={handleCreateNote}
              onToggleNoteComplete={handleToggleNoteComplete}
            />
          </div>
        </div>
      )}
    </div>
  );
}
