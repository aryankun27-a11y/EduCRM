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
      onNotify('success', `Moved ${leadId} to ${nextStage}.`);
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
      {/* Unified Swiss 4-Column KPI Ledger */}
      <div className="swiss-card rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E5E3DC] overflow-hidden">
        <div className="px-5 py-4">
          <div className="flex items-center justify-between">
            <span className="text-2xl font-extrabold font-mono tracking-tight text-[#141413]">
              {leads.length}
            </span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F4F3EE] text-[#6E6C66] border border-[#E5E3DC]">
              {highPriorityCount} High
            </span>
          </div>
          <div className="text-xs text-[#6E6C66] mt-1.5">Assigned Pipeline</div>
        </div>

        <button
          type="button"
          onClick={() => setQuickFilter(quickFilter === 'SLA' ? 'ALL' : 'SLA')}
          className={`px-5 py-4 text-left transition-colors cursor-pointer ${
            quickFilter === 'SLA' ? 'bg-[#FEF2F2]/60' : 'hover:bg-[#FAF9F6]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-2xl font-extrabold font-mono tracking-tight ${
                slaBreachedCount > 0 ? 'text-[#B91C1C]' : 'text-[#141413]'
              }`}
            >
              {slaBreachedCount}
            </span>
            <span
              className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full border ${
                slaBreachedCount > 0
                  ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                  : 'bg-[#ECF5EE] text-[#14532D] border-[#C7DEC9]'
              }`}
            >
              {quickFilter === 'SLA' ? 'Filtered' : slaBreachedCount > 0 ? 'Action Due' : 'Healthy'}
            </span>
          </div>
          <div className="text-xs text-[#6E6C66] mt-1.5">SLA Breaches</div>
        </button>

        <div className="px-5 py-4">
          <div className="flex items-center justify-between">
            <span className="text-2xl font-extrabold font-mono tracking-tight text-[#141413]">
              {visitsCount}
            </span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F4F3EE] text-[#6E6C66] border border-[#E5E3DC]">
              On-Campus
            </span>
          </div>
          <div className="text-xs text-[#6E6C66] mt-1.5">Active Campus Visits</div>
        </div>

        <div className="px-5 py-4">
          <div className="flex items-center justify-between">
            <span className="text-2xl font-extrabold font-mono tracking-tight text-[#141413]">
              {offeredEnrolledCount}
            </span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#ECF5EE] text-[#14532D] border border-[#C7DEC9]">
              100% DPDP
            </span>
          </div>
          <div className="text-xs text-[#6E6C66] mt-1.5">Offered &amp; Enrolled</div>
        </div>
      </div>

      {/* Disciplined Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {activeTab !== 'pipeline' && (
            <>
              <button
                type="button"
                onClick={() => setStageFilter('')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  stageFilter === ''
                    ? 'bg-[#166534] text-white border-[#166534]'
                    : 'bg-white text-[#6E6C66] border-[#E5E3DC] hover:text-[#141413]'
                }`}
              >
                All ({leads.length})
              </button>
              {STAGES.map((stage) => (
                <button
                  key={stage}
                  type="button"
                  onClick={() => setStageFilter(stage)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    stageFilter === stage
                      ? 'bg-[#166534] text-white border-[#166534] font-semibold'
                      : 'bg-white text-[#6E6C66] border-[#E5E3DC] hover:text-[#141413]'
                  }`}
                >
                  {stage} {stageCounts[stage] !== undefined ? `(${stageCounts[stage]})` : ''}
                </button>
              ))}
            </>
          )}

          <div className="inline-flex rounded-lg bg-white border border-[#E5E3DC] p-0.5">
            <button
              type="button"
              onClick={() => setQuickFilter('ALL')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                quickFilter === 'ALL'
                  ? 'bg-[#F2F6F3] text-[#14532D]'
                  : 'text-[#6E6C66] hover:text-[#141413]'
              }`}
            >
              All Priority
            </button>
            <button
              type="button"
              onClick={() => setQuickFilter('HIGH')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                quickFilter === 'HIGH'
                  ? 'bg-[#166534] text-white'
                  : 'text-[#141413] hover:bg-[#F7F6F2]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  quickFilter === 'HIGH' ? 'bg-white' : 'bg-[#166534]'
                }`}
              />
              High ({highPriorityCount})
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#6E6C66] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, city, exam..."
              className="pl-9 pr-3.5 py-1.5 rounded-lg border border-[#E5E3DC] bg-white text-xs text-[#141413] placeholder:text-[#A19F99] w-52 sm:w-60 focus:outline-none focus:border-[#166534]"
            />
          </div>
          <button
            type="button"
            onClick={loadLeads}
            title="Refresh"
            className="p-2 rounded-lg border border-[#E5E3DC] bg-white hover:bg-[#F7F6F2] text-[#6E6C66] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* === SWISS PIPELINE BOARD === */}
      {activeTab === 'pipeline' ? (
        <div className="space-y-5">
          <div className="pii-protected grid grid-cols-1 md:grid-cols-5 gap-3">
            {STAGES.map((stage, stageIdx) => {
              const stageLeads = filteredLeads.filter((l) => l.stage === stage);
              const nextStage = stageIdx < STAGES.length - 1 ? STAGES[stageIdx + 1] : null;
              const stageColor = STAGE_BAR_COLORS[stage] || '#166534';
              const sharePct =
                filteredLeads.length > 0
                  ? Math.round((stageLeads.length / filteredLeads.length) * 100)
                  : 0;

              return (
                <div
                  key={stage}
                  className="bg-[#F2F1EC] border border-[#E5E3DC] rounded-xl flex flex-col overflow-hidden"
                >
                  <div className="h-[3px] w-full" style={{ backgroundColor: stageColor }} />
                  <div className="px-3.5 py-3 bg-white border-b border-[#E5E3DC]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#141413]">{stage}</span>
                      <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-[#F4F3EE] text-[#141413] border border-[#E5E3DC]">
                        {stageLeads.length}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-[#E5E3DC] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.max(sharePct, stageLeads.length > 0 ? 12 : 0)}%`,
                            backgroundColor: stageColor,
                          }}
                        />
                      </div>
                      <span className="text-[10px] font-mono text-[#6E6C66]">{sharePct}%</span>
                    </div>
                  </div>

                  <div className="p-2.5 space-y-2 min-h-[280px] flex-1">
                    {stageLeads.length === 0 ? (
                      <div className="h-24 rounded-lg border border-dashed border-[#D8D5CC] flex items-center justify-center text-[11px] text-[#6E6C66]">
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
                            className={`relative rounded-lg border bg-white p-3 pl-3.5 cursor-pointer transition-colors overflow-hidden ${
                              isSelected
                                ? 'border-[#166534] bg-[#F2F6F3]/60'
                                : 'border-[#E5E3DC] hover:border-[#B8B4A8]'
                            }`}
                          >
                            <div className={`absolute left-0 top-0 bottom-0 w-[3px] ${prio.stripe}`} />

                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-[#141413] truncate">
                                  {lead.fullName}
                                </div>
                                <div className="text-[11px] text-[#6E6C66] truncate mt-0.5">
                                  {lead.programInterest}
                                </div>
                              </div>
                              {lead.sla?.breached && (
                                <span
                                  className="w-2 h-2 rounded-full bg-[#B91C1C] shrink-0 mt-1"
                                  title={lead.sla.label}
                                />
                              )}
                            </div>

                            <div className="mt-2 flex items-center justify-between text-[10.5px] font-mono text-[#6E6C66]">
                              <span>{lead.maskedPhone}</span>
                              <span>{prio.label}</span>
                            </div>

                            <div className="mt-2.5 pt-2 border-t border-[#ECEAE4] flex items-center justify-between gap-1.5">
                              <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                                <button
                                  type="button"
                                  onClick={() => onTriggerProxy(lead, 'CALL')}
                                  title="Masked Call"
                                  className="p-1.5 rounded-md bg-[#F4F3EE] hover:bg-[#166534] text-[#141413] hover:text-white transition-colors cursor-pointer"
                                >
                                  <Phone className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onTriggerProxy(lead, 'WHATSAPP')}
                                  title="WhatsApp Proxy"
                                  className="p-1.5 rounded-md bg-[#F4F3EE] hover:bg-[#166534] text-[#141413] hover:text-white transition-colors cursor-pointer"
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
                                  className="px-2 py-1 rounded-md border border-[#E5E3DC] bg-white hover:bg-[#166534] hover:border-[#166534] text-[#141413] hover:text-white text-[10px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                  Advance
                                  <ArrowRight className="w-2.5 h-2.5" />
                                </button>
                              ) : (
                                <span className="text-[10px] font-semibold text-[#166534] inline-flex items-center gap-0.5">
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
        /* === SWISS SPLIT COUNSELLOR WORKSPACE (MATCHING SWISS-01-ALPINE-PAPER) === */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left: Student Queue */}
          <div
            onCopy={(e) => {
              e.preventDefault();
              onCopyBlocked?.(selectedLeadId);
            }}
            className="pii-protected lg:col-span-5 xl:col-span-4 swiss-card rounded-xl overflow-hidden"
          >
            <div className="px-4 py-3.5 border-b border-[#E5E3DC] flex items-center justify-between">
              <div>
                <div className="text-sm font-bold text-[#141413]">
                  Student Queue ({filteredLeads.length})
                </div>
                <div className="text-[11px] text-[#6E6C66]">Sorted by urgency &amp; recent activity</div>
              </div>
              <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-[#F4F3EE] text-[#6E6C66] border border-[#E5E3DC]">
                MASKED
              </span>
            </div>

            {loading ? (
              <div className="p-8 text-center text-xs text-[#6E6C66]">Loading students...</div>
            ) : filteredLeads.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#6E6C66]">
                No students match your current filter.
              </div>
            ) : (
              <div className="p-2.5 space-y-2 max-h-[720px] overflow-y-auto">
                {filteredLeads.map((lead) => {
                  const selected = lead.id === selectedLeadId;
                  const prio = PRIORITY_STYLES[lead.priority] || PRIORITY_STYLES.MEDIUM;
                  return (
                    <div
                      key={lead.id}
                      onClick={() => setSelectedLeadId(lead.id)}
                      className={`p-3 rounded-lg border cursor-pointer transition-colors relative overflow-hidden ${
                        selected
                          ? 'bg-[#F2F6F3] border-[#166534]'
                          : 'bg-white border-[#E5E3DC] hover:bg-[#FAF9F6]'
                      }`}
                    >
                      {selected && (
                        <div className="absolute left-0 top-0 bottom-0 w-[3px] bg-[#166534]" />
                      )}

                      <div className="flex items-start gap-2.5">
                        <div
                          className={`w-8 h-8 rounded-md text-[11px] font-bold flex items-center justify-center shrink-0 border ${
                            selected
                              ? 'bg-[#166534] text-white border-[#166534]'
                              : 'bg-[#F4F3EE] text-[#141413] border-[#E5E3DC]'
                          }`}
                        >
                          {getInitials(lead.fullName)}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[13px] font-bold text-[#141413] truncate">
                              {lead.fullName}
                            </span>
                            {lead.sla?.breached ? (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] shrink-0">
                                SLA Overdue
                              </span>
                            ) : (
                              <span
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${
                                  STAGE_STYLES[lead.stage] || 'bg-[#F4F3EE] text-[#141413] border-[#E5E3DC]'
                                }`}
                              >
                                {lead.stage}
                              </span>
                            )}
                          </div>

                          <div className="text-[11px] text-[#6E6C66] truncate mt-0.5">
                            {lead.programInterest}
                          </div>

                          <div className="mt-2.5 pt-2 border-t border-[#E5E3DC]/70 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-mono font-semibold text-[#141413]">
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
                                className="p-1.5 rounded-md bg-white border border-[#E5E3DC] hover:bg-[#166534] hover:border-[#166534] text-[#141413] hover:text-white transition-colors cursor-pointer"
                              >
                                <Phone className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onTriggerProxy(lead, 'WHATSAPP')}
                                title="WhatsApp Proxy"
                                className="p-1.5 rounded-md bg-white border border-[#E5E3DC] hover:bg-[#166534] hover:border-[#166534] text-[#141413] hover:text-white transition-colors cursor-pointer"
                              >
                                <MessageSquare className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onTriggerProxy(lead, 'SMS')}
                                title="SMS Proxy"
                                className="p-1.5 rounded-md bg-white border border-[#E5E3DC] hover:bg-[#166534] hover:border-[#166534] text-[#141413] hover:text-white transition-colors cursor-pointer"
                              >
                                <Smartphone className="w-3 h-3" />
                              </button>
                            </div>
                          </div>

                          <div className="mt-1.5 flex items-center justify-between text-[10.5px] text-[#6E6C66]">
                            <span className="inline-flex items-center gap-1 truncate">
                              <MapPin className="w-2.5 h-2.5 shrink-0" />
                              {lead.city} • {formatRelativeHours(lead.lastInteractionAt)}
                            </span>
                            {lead.priority === 'HIGH' && (
                              <span className="inline-flex items-center gap-1 font-medium text-[#14532D] shrink-0">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#166534]" />
                                High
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
