import React, { useEffect, useState } from 'react';
import {
  Search,
  Phone,
  MessageSquare,
  Smartphone,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  MapPin,
  ArrowRight,
  Flame,
} from 'lucide-react';
import {
  PRIORITY_STYLES,
  STAGE_BAR_COLORS,
  STAGE_STYLES,
  formatRelativeHours,
  getInitials,
} from '../utils/formatters';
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
  const [quickFilter, setQuickFilter] = useState('ALL'); // ALL | HIGH | SLA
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
      onNotify('success', `Moved ${leadId} → ${nextStage}`);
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

  const filteredLeads = leads.filter((l) => {
    if (quickFilter === 'HIGH') return l.priority === 'HIGH';
    if (quickFilter === 'SLA') return Boolean(l.sla?.breached);
    return true;
  });

  const slaBreachedCount = leads.filter((l) => l.sla?.breached).length;
  const highPriorityCount = leads.filter((l) => l.priority === 'HIGH').length;
  const visitsCount = leads.filter((l) => l.stage === 'Campus Visit').length;
  const offeredEnrolledCount = leads.filter((l) => l.stage === 'Offered' || l.stage === 'Enrolled').length;

  return (
    <div className="space-y-4">
      {/* Compact Executive KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="crm-card rounded-2xl px-4 py-3.5 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium text-stone-500">My Pipeline</div>
            <div className="text-2xl font-extrabold text-[#0C111D] mt-0.5">{leads.length}</div>
          </div>
          <span className="text-[10px] font-mono px-2 py-1 rounded-lg bg-[#F6F5F1] text-stone-600 border border-[#E7E5DF]">
            {highPriorityCount} high
          </span>
        </div>

        <button
          type="button"
          onClick={() => setQuickFilter(quickFilter === 'SLA' ? 'ALL' : 'SLA')}
          className={`crm-card rounded-2xl px-4 py-3.5 flex items-center justify-between text-left transition-all cursor-pointer ${
            quickFilter === 'SLA' ? 'ring-2 ring-rose-500/30 border-rose-300' : ''
          }`}
        >
          <div>
            <div className="text-[11px] font-medium text-stone-500">SLA Action Needed</div>
            <div className={`text-2xl font-extrabold mt-0.5 ${slaBreachedCount > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
              {slaBreachedCount}
            </div>
          </div>
          <span className="text-[10px] font-semibold px-2 py-1 rounded-lg bg-rose-50 text-rose-700">
            {quickFilter === 'SLA' ? 'Filtered' : 'Filter'}
          </span>
        </button>

        <div className="crm-card rounded-2xl px-4 py-3.5 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium text-stone-500">Campus Visits</div>
            <div className="text-2xl font-extrabold text-amber-700 mt-0.5">{visitsCount}</div>
          </div>
          <span className="text-[10px] font-mono px-2 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200/70">
            Active
          </span>
        </div>

        <div className="crm-card rounded-2xl px-4 py-3.5 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium text-stone-500">Offered &amp; Enrolled</div>
            <div className="text-2xl font-extrabold text-emerald-700 mt-0.5">{offeredEnrolledCount}</div>
          </div>
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="w-3 h-3" />
            DPDP OK
          </span>
        </div>
      </div>

      {/* Compact Toolbar: Stage Pills + Priority Toggle + Search */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {activeTab !== 'pipeline' && (
            <>
              <button
                type="button"
                onClick={() => setStageFilter('')}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  stageFilter === ''
                    ? 'bg-[#0C111D] text-white border-[#0C111D]'
                    : 'bg-white text-stone-600 border-[#E2DFD7] hover:border-stone-400'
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
                      ? 'bg-[#0C111D] text-white border-[#0C111D] font-semibold'
                      : 'bg-white text-stone-600 border-[#E2DFD7] hover:border-stone-400'
                  }`}
                >
                  {stage} {stageCounts[stage] !== undefined ? `(${stageCounts[stage]})` : ''}
                </button>
              ))}
            </>
          )}

          <div className="inline-flex rounded-full bg-white border border-[#E2DFD7] p-0.5 ml-0.5">
            <button
              type="button"
              onClick={() => setQuickFilter('ALL')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                quickFilter === 'ALL' ? 'bg-[#0C111D] text-white' : 'text-stone-500 hover:text-[#0C111D]'
              }`}
            >
              All Priority
            </button>
            <button
              type="button"
              onClick={() => setQuickFilter('HIGH')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                quickFilter === 'HIGH' ? 'bg-rose-600 text-white' : 'text-rose-700 hover:bg-rose-50'
              }`}
            >
              <Flame className="w-3 h-3" />
              High ({highPriorityCount})
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, city, exam..."
              className="pl-9 pr-3.5 py-1.5 rounded-xl border border-[#E2DFD7] bg-white text-xs text-[#0C111D] w-52 sm:w-60 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
            />
          </div>
          <button
            type="button"
            onClick={loadLeads}
            title="Refresh"
            className="p-2 rounded-xl border border-[#E2DFD7] bg-white hover:bg-[#FAF9F6] text-stone-500 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* === SLEEK INTERACTIVE PIPELINE BOARD === */}
      {activeTab === 'pipeline' ? (
        <div className="space-y-5">
          <div className="pii-protected grid grid-cols-1 md:grid-cols-5 gap-3.5">
            {STAGES.map((stage, stageIdx) => {
              const stageLeads = filteredLeads.filter((l) => l.stage === stage);
              const nextStage = stageIdx < STAGES.length - 1 ? STAGES[stageIdx + 1] : null;
              const stageColor = STAGE_BAR_COLORS[stage] || '#0F766E';
              const sharePct =
                filteredLeads.length > 0
                  ? Math.round((stageLeads.length / filteredLeads.length) * 100)
                  : 0;

              return (
                <div
                  key={stage}
                  className="bg-[#EFECE5]/75 border border-[#E4E1D9] rounded-2xl flex flex-col overflow-hidden"
                >
                  {/* Column Accent Top Bar + Progress */}
                  <div className="h-1 w-full" style={{ backgroundColor: stageColor }} />
                  <div className="px-3.5 py-3 bg-white/80 border-b border-[#E7E5DF]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#0C111D]">{stage}</span>
                      <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#F6F5F1] text-[#0C111D] border border-[#E7E5DF]">
                        {stageLeads.length}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-[#ECEAE4] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${Math.max(sharePct, stageLeads.length > 0 ? 12 : 0)}%`, backgroundColor: stageColor }}
                        />
                      </div>
                      <span className="text-[10px] font-mono text-stone-400">{sharePct}%</span>
                    </div>
                  </div>

                  {/* Interactive Stage Cards */}
                  <div className="p-2.5 space-y-2.5 min-h-[280px] flex-1">
                    {stageLeads.length === 0 ? (
                      <div className="h-24 rounded-xl border border-dashed border-[#D9D5CC] flex items-center justify-center text-[11px] text-stone-400">
                        Empty stage
                      </div>
                    ) : (
                      stageLeads.map((lead) => {
                        const prio = PRIORITY_STYLES[lead.priority] || PRIORITY_STYLES.MEDIUM;
                        const isSelected = lead.id === selectedLeadId;
                        return (
                          <div
                            key={lead.id}
                            onClick={() => setSelectedLeadId(lead.id)}
                            className={`relative rounded-xl border bg-white p-3 pl-3.5 cursor-pointer transition-all overflow-hidden shadow-[0_1px_2px_rgba(12,17,29,0.04)] ${
                              isSelected
                                ? 'border-teal-600 ring-2 ring-teal-600/15'
                                : 'border-[#E7E5DF] hover:border-stone-300 hover:-translate-y-0.5'
                            }`}
                          >
                            {/* Left Priority Color Stripe */}
                            <div className={`absolute left-0 top-0 bottom-0 w-1 ${prio.stripe}`} />

                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-[#0C111D] truncate">
                                  {lead.fullName}
                                </div>
                                <div className="text-[11px] text-stone-500 truncate mt-0.5">
                                  {lead.programInterest}
                                </div>
                              </div>
                              {lead.sla?.breached && (
                                <span
                                  className="w-2 h-2 rounded-full bg-rose-500 shrink-0 mt-1 animate-pulse"
                                  title={lead.sla.label}
                                />
                              )}
                            </div>

                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded border ${prio.badge}`}>
                                {prio.label}
                              </span>
                              <span className="text-[10px] text-stone-500 truncate max-w-[125px]">
                                {lead.entranceExam}
                              </span>
                            </div>

                            <div className="mt-2.5 pt-2 border-t border-[#F0EEE8] flex items-center justify-between gap-1.5">
                              <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                                <button
                                  type="button"
                                  onClick={() => onTriggerProxy(lead, 'CALL')}
                                  title="Masked Call"
                                  className="p-1.5 rounded-lg bg-[#F6F5F1] hover:bg-[#0C111D] text-stone-700 hover:text-white transition-colors cursor-pointer"
                                >
                                  <Phone className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onTriggerProxy(lead, 'WHATSAPP')}
                                  title="WhatsApp Proxy"
                                  className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white transition-colors cursor-pointer"
                                >
                                  <MessageSquare className="w-3 h-3" />
                                </button>
                              </div>

                              {nextStage ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleStageChange(lead.id, nextStage);
                                  }}
                                  title={`Advance to ${nextStage}`}
                                  className="px-2 py-1 rounded-lg bg-[#F6F5F1] hover:bg-teal-700 text-stone-700 hover:text-white text-[10px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                  Advance
                                  <ArrowRight className="w-2.5 h-2.5" />
                                </button>
                              ) : (
                                <span className="text-[10px] font-bold text-emerald-700 inline-flex items-center gap-0.5">
                                  <CheckCircle2 className="w-3 h-3" /> Done
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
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
        /* === COMPACT, HIGH-SIGNAL SPLIT COUNSELLOR WORKSPACE === */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left: Compact Priority-Coded Lead List */}
          <div
            onCopy={(e) => {
              e.preventDefault();
              onCopyBlocked?.(selectedLeadId);
            }}
            className="pii-protected lg:col-span-5 xl:col-span-4 crm-card rounded-2xl overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-[#ECEAE4] bg-[#FAF9F6] flex items-center justify-between">
              <span className="text-xs font-bold text-[#0C111D]">
                Assigned Students ({filteredLeads.length})
              </span>
              <span className="text-[10px] font-mono text-stone-400">Priority Coded</span>
            </div>

            {loading ? (
              <div className="p-8 text-center text-xs text-stone-400">Loading students...</div>
            ) : filteredLeads.length === 0 ? (
              <div className="p-8 text-center text-xs text-stone-400">
                No students match your current filter.
              </div>
            ) : (
              <div className="divide-y divide-[#F0EEE8] max-h-[720px] overflow-y-auto">
                {filteredLeads.map((lead) => {
                  const selected = lead.id === selectedLeadId;
                  const prio = PRIORITY_STYLES[lead.priority] || PRIORITY_STYLES.MEDIUM;
                  return (
                    <div
                      key={lead.id}
                      onClick={() => setSelectedLeadId(lead.id)}
                      className={`group p-3 pl-4 cursor-pointer transition-all relative ${
                        selected ? 'bg-teal-50/55' : 'bg-white hover:bg-[#FAF9F6]'
                      }`}
                    >
                      {/* Priority Color Edge */}
                      <div
                        className={`absolute left-0 top-0 bottom-0 transition-all ${
                          selected ? 'w-1.5 bg-teal-700' : `w-1 ${prio.stripe}`
                        }`}
                      />

                      <div className="flex items-start gap-2.5">
                        <div
                          className={`w-8 h-8 rounded-lg text-[11px] font-bold flex items-center justify-center shrink-0 ${
                            selected
                              ? 'bg-[#0C111D] text-white'
                              : 'bg-[#F2F0EA] text-[#0C111D]'
                          }`}
                        >
                          {getInitials(lead.fullName)}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-[13px] font-bold text-[#0C111D] truncate">
                                {lead.fullName}
                              </span>
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${prio.dot}`}
                                title={`${prio.label} Priority`}
                              />
                            </div>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${
                                STAGE_STYLES[lead.stage] || 'bg-stone-100 text-stone-700 border-stone-200'
                              }`}
                            >
                              {lead.stage}
                            </span>
                          </div>

                          <div className="text-[11px] text-stone-500 truncate mt-0.5">
                            {lead.programInterest}
                          </div>

                          <div className="mt-2 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-mono text-stone-600">
                              {lead.maskedPhone}
                            </span>

                            {/* Fast 1-Click Inline Action Strip */}
                            <div
                              className="flex items-center gap-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => onTriggerProxy(lead, 'CALL')}
                                title="Call via Masked Proxy"
                                className="p-1.5 rounded-lg bg-[#F2F0EA] hover:bg-[#0C111D] text-stone-700 hover:text-white transition-colors cursor-pointer"
                              >
                                <Phone className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onTriggerProxy(lead, 'WHATSAPP')}
                                title="WhatsApp Proxy"
                                className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white transition-colors cursor-pointer"
                              >
                                <MessageSquare className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onTriggerProxy(lead, 'SMS')}
                                title="DLT SMS Proxy"
                                className="p-1.5 rounded-lg bg-teal-50 hover:bg-teal-700 text-teal-700 hover:text-white transition-colors cursor-pointer"
                              >
                                <Smartphone className="w-3 h-3" />
                              </button>
                            </div>
                          </div>

                          <div className="mt-1.5 flex items-center justify-between text-[10px] text-stone-400">
                            <span className="inline-flex items-center gap-1 truncate">
                              <MapPin className="w-2.5 h-2.5 shrink-0" />
                              {lead.city} • {formatRelativeHours(lead.lastInteractionAt)}
                            </span>
                            {lead.sla?.breached && (
                              <span className="inline-flex items-center gap-0.5 font-bold text-rose-600 shrink-0">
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

          {/* Right: Elevated Student Dossier */}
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
