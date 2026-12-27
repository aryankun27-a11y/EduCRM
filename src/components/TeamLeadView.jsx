import React, { useEffect, useState } from 'react';
import {
  Shuffle,
  UserPlus,
  AlertTriangle,
  Eye,
  X,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { STAGE_STYLES, formatRelativeHours, getInitials } from '../utils/formatters';
import StudentTimelinePanel from './StudentTimelinePanel';
import FollowUpsView from './FollowUpsView';

const INDIAN_PROGRAMS = [
  'B.Tech Computer Science',
  'B.Tech AI & Data Science',
  'B.Tech Electronics & VLSI',
  'MBA Finance & FinTech',
  'BBA Business Analytics',
  'BA LLB (Hons)',
  'B.Des Interaction Design',
  'B.Sc Biotechnology',
  'M.Tech Robotics',
  'MCA Cloud Systems',
];

export default function TeamLeadView({
  api,
  activeTab,
  onSelectTab,
  refreshNonce,
  onPerimeterBlocked,
  onTriggerProxy,
  onOpenSimulateForLead,
  onCopyBlocked,
  onNotify,
  onBadgesUpdate,
  captureModalTrigger,
}) {
  const [overview, setOverview] = useState(null);
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [queueFilter, setQueueFilter] = useState('ALL'); // ALL | UNASSIGNED | SLA_BREACH
  const [counsellorFilter, setCounsellorFilter] = useState('');
  const [allocating, setAllocating] = useState(false);

  const [captureOpen, setCaptureOpen] = useState(false);
  const [captureForm, setCaptureForm] = useState({
    fullName: '',
    phoneRaw: '+91 98',
    emailRaw: '',
    guardianName: '',
    guardianPhoneRaw: '',
    city: 'Pune',
    state: 'Maharashtra',
    programInterest: 'B.Tech Computer Science',
    degreeLevel: 'UG',
    entranceExam: 'JEE Main 93.5%ile',
    source: 'Campus Walk-in',
    priority: 'HIGH',
    autoAssignRoundRobin: true,
    dpdpConsentGranted: true,
  });
  const [capturing, setCapturing] = useState(false);

  const [inspectDetail, setInspectDetail] = useState(null);
  const [inspectLoading, setInspectLoading] = useState(false);

  useEffect(() => {
    if (captureModalTrigger > 0) setCaptureOpen(true);
  }, [captureModalTrigger]);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [ov, leadsRes] = await Promise.all([
        api.getTeamOverview(),
        api.getLeads({
          unassignedOnly: queueFilter === 'UNASSIGNED',
          slaBreachedOnly: queueFilter === 'SLA_BREACH',
          counsellorId: queueFilter === 'ALL' ? counsellorFilter : '',
        }),
      ]);
      setOverview(ov);
      setLeads(leadsRes.leads || []);
      onBadgesUpdate?.({ unassignedCount: ov.unassignedCount || 0 });
    } catch (err) {
      if (err.name === 'PerimeterBlockedError') onPerimeterBlocked(err.payload);
      else onNotify('error', err.message || 'Failed to load team queue');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'workload') {
      setQueueFilter('SLA_BREACH');
    } else if (activeTab === 'queue' && queueFilter === 'SLA_BREACH') {
      setQueueFilter('ALL');
    }
  }, [activeTab]);

  useEffect(() => {
    loadAll();
  }, [queueFilter, counsellorFilter, refreshNonce]);

  const handleRunRoundRobin = async () => {
    setAllocating(true);
    try {
      const res = await api.runRoundRobin();
      if (res.allocatedCount === 0) {
        onNotify('info', 'No unassigned leads waiting in queue.');
      } else {
        const summary = res.allocations.map((a) => `${a.leadId} → ${a.assignedToCode}`).join(', ');
        onNotify('success', `Allocated ${res.allocatedCount} leads evenly (${summary}).`);
      }
      await loadAll();
    } catch (err) {
      if (err.name === 'PerimeterBlockedError') onPerimeterBlocked(err.payload);
      else onNotify('error', err.message || 'Round-robin allocation failed');
    } finally {
      setAllocating(false);
    }
  };

  const handleReassign = async (leadId, toCounsellorId) => {
    if (!toCounsellorId) return;
    try {
      const res = await api.reassignLead(leadId, toCounsellorId, 'Team Lead rebalance');
      onNotify('success', `Assigned ${leadId} to ${res.lead.assignedCounsellorName}.`);
      await loadAll();
      if (inspectDetail?.lead?.id === leadId) {
        const detail = await api.getLeadDetail(leadId);
        setInspectDetail(detail);
      }
    } catch (err) {
      if (err.name === 'PerimeterBlockedError') onPerimeterBlocked(err.payload);
      else onNotify('error', err.message || 'Reassignment failed');
    }
  };

  const handleCaptureSubmit = async (e) => {
    e.preventDefault();
    setCapturing(true);
    try {
      const res = await api.captureLead(captureForm);
      onNotify(
        'success',
        `Captured ${res.lead.fullName} (${res.lead.maskedPhone}) • Assigned to ${res.lead.assignedCounsellorName}`
      );
      setCaptureOpen(false);
      setCaptureForm((prev) => ({
        ...prev,
        fullName: '',
        phoneRaw: '+91 98',
        emailRaw: '',
        guardianName: '',
        guardianPhoneRaw: '',
      }));
      await loadAll();
    } catch (err) {
      if (err.name === 'PerimeterBlockedError') onPerimeterBlocked(err.payload);
      else onNotify('error', err.message || 'Lead capture failed');
    } finally {
      setCapturing(false);
    }
  };

  const openInspect = async (leadId) => {
    setInspectLoading(true);
    try {
      const detail = await api.getLeadDetail(leadId);
      setInspectDetail(detail);
    } catch (err) {
      if (err.name === 'PerimeterBlockedError') onPerimeterBlocked(err.payload);
      else onNotify('error', err.message || 'Could not load student dossier');
    } finally {
      setInspectLoading(false);
    }
  };

  const handleStageChange = async (leadId, nextStage) => {
    try {
      await api.updateLeadStage(leadId, nextStage);
      onNotify('success', `Updated ${leadId} stage to ${nextStage}.`);
      const detail = await api.getLeadDetail(leadId);
      setInspectDetail(detail);
      await loadAll();
    } catch (err) {
      if (err.name === 'PerimeterBlockedError') onPerimeterBlocked(err.payload);
      else onNotify('error', err.message || 'Stage update failed');
    }
  };

  const handleCreateNote = async (payload) => {
    const res = await api.createNote(payload);
    onNotify('success', 'Note saved (auto-redacted locally).');
    const detail = await api.getLeadDetail(payload.leadId);
    setInspectDetail(detail);
    return res;
  };

  const handleToggleNoteComplete = async (noteId, completed) => {
    await api.toggleNoteComplete(noteId, completed);
    if (inspectDetail?.lead?.id) {
      const detail = await api.getLeadDetail(inspectDetail.lead.id);
      setInspectDetail(detail);
    }
  };

  if (activeTab === 'followups') {
    return (
      <FollowUpsView
        api={api}
        refreshNonce={refreshNonce}
        onPerimeterBlocked={onPerimeterBlocked}
        onTriggerProxy={onTriggerProxy}
        onOpenLead={(id) => {
          onSelectTab('queue');
          openInspect(id);
        }}
        onNotify={onNotify}
        onStatsChange={onBadgesUpdate}
      />
    );
  }

  const counsellors = overview?.counsellors || [];

  return (
    <div className="space-y-4">
      {/* Intake Queue Control + Counsellor Workload Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
        <div className="rounded-xl swiss-vault p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#141413]">Intake Queue</span>
            <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-white text-[#14532D] border border-[#C7DEC9]">
              Next: {overview?.nextRoundRobinCounsellor?.employee_code || '—'}
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-6">
            <div>
              <div className="text-2xl font-extrabold font-mono text-[#141413]">
                {overview?.unassignedCount ?? '—'}
              </div>
              <div className="text-[11px] text-[#6E6C66]">Unassigned</div>
            </div>
            <div>
              <div className="text-2xl font-extrabold font-mono text-[#B91C1C]">
                {overview?.totalSlaBreaches ?? '—'}
              </div>
              <div className="text-[11px] text-[#6E6C66]">SLA Breaches</div>
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-[#D2E0D6] flex items-center gap-2">
            <button
              type="button"
              disabled={allocating || (overview?.unassignedCount || 0) === 0}
              onClick={handleRunRoundRobin}
              className="flex-1 py-1.5 px-2.5 rounded-md bg-[#166534] hover:bg-[#14532D] disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              {allocating ? 'Assigning...' : 'Round-Robin'}
            </button>
            <button
              type="button"
              onClick={() => setCaptureOpen(true)}
              className="py-1.5 px-2.5 rounded-md bg-white hover:bg-[#F7F6F2] border border-[#D2E0D6] text-[#141413] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              New
            </button>
          </div>
        </div>

        {counsellors.map((c) => (
          <div
            key={c.id}
            className={`swiss-card rounded-xl p-4 ${
              c.isNextRoundRobin ? 'border-[#166534]' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-md bg-[#F4F3EE] border border-[#E5E3DC] text-[#141413] text-xs font-bold flex items-center justify-center shrink-0">
                  {getInitials(c.name)}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#141413] truncate">{c.name}</div>
                  <div className="text-[11px] text-[#6E6C66] truncate">{c.department}</div>
                </div>
              </div>
              {c.isNextRoundRobin && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#ECF5EE] text-[#14532D] border border-[#C7DEC9] shrink-0">
                  Next
                </span>
              )}
            </div>
            <div className="mt-3.5 grid grid-cols-3 gap-2 text-center bg-[#F7F6F2] rounded-lg p-2 border border-[#E5E3DC]">
              <div>
                <div className="text-sm font-extrabold font-mono text-[#141413]">{c.assignedCount}</div>
                <div className="text-[10px] text-[#6E6C66]">Assigned</div>
              </div>
              <div>
                <div className={`text-sm font-extrabold font-mono ${c.slaBreachedCount > 0 ? 'text-[#B91C1C]' : 'text-[#14532D]'}`}>
                  {c.slaBreachedCount}
                </div>
                <div className="text-[10px] text-[#6E6C66]">SLA Due</div>
              </div>
              <div>
                <div className="text-sm font-extrabold font-mono text-[#14532D]">{c.enrolledCount}</div>
                <div className="text-[10px] text-[#6E6C66]">Enrolled</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Campus Queue Table */}
      <div className="swiss-card rounded-xl overflow-hidden">
        <div className="px-4 py-3.5 border-b border-[#E5E3DC] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setQueueFilter('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                queueFilter === 'ALL'
                  ? 'bg-[#166534] text-white border-[#166534]'
                  : 'bg-white text-[#6E6C66] border-[#E5E3DC]'
              }`}
            >
              All Leads ({overview?.totalLeads ?? leads.length})
            </button>
            <button
              type="button"
              onClick={() => setQueueFilter('UNASSIGNED')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                queueFilter === 'UNASSIGNED'
                  ? 'bg-[#166534] text-white border-[#166534]'
                  : 'bg-white text-[#141413] border-[#E5E3DC]'
              }`}
            >
              Unassigned ({overview?.unassignedCount ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setQueueFilter('SLA_BREACH')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border inline-flex items-center gap-1 transition-colors cursor-pointer ${
                queueFilter === 'SLA_BREACH'
                  ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                  : 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              SLA Breached ({overview?.totalSlaBreaches ?? 0})
            </button>
          </div>

          <div className="flex items-center gap-2">
            {queueFilter === 'ALL' && (
              <select
                value={counsellorFilter}
                onChange={(e) => setCounsellorFilter(e.target.value)}
                className="rounded-lg border border-[#E5E3DC] bg-white px-3 py-1.5 text-xs text-[#141413]"
              >
                <option value="">All Counsellors</option>
                {counsellors.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={loadAll}
              className="p-2 rounded-lg border border-[#E5E3DC] bg-white hover:bg-[#F7F6F2] text-[#6E6C66] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div
          onCopy={(e) => {
            e.preventDefault();
            onCopyBlocked?.(null);
          }}
          className="pii-protected overflow-x-auto"
        >
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E5E3DC] bg-[#FAF9F6] text-[11px] font-semibold text-[#6E6C66]">
                <th className="py-3 px-4">Student &amp; Program</th>
                <th className="py-3 px-4">Masked Contact</th>
                <th className="py-3 px-4">Stage</th>
                <th className="py-3 px-4">SLA Health</th>
                <th className="py-3 px-4">Owner</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEAE4] text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#6E6C66]">
                    Loading campus queue...
                  </td>
                </tr>
              ) : leads.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#6E6C66]">
                    No students in this view.
                  </td>
                </tr>
              ) : (
                leads.map((lead) => (
                  <tr
                    key={lead.id}
                    className={`hover:bg-[#FAF9F6] transition-colors ${lead.sla?.breached ? 'bg-[#FEF2F2]/25' : ''}`}
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-md bg-[#F4F3EE] border border-[#E5E3DC] text-[#141413] text-[11px] font-bold flex items-center justify-center shrink-0">
                          {getInitials(lead.fullName)}
                        </div>
                        <div>
                          <div className="font-bold text-[#141413]">{lead.fullName}</div>
                          <div className="text-[11px] text-[#6E6C66]">
                            {lead.programInterest} • {lead.city}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#141413]">
                      <div>{lead.maskedPhone}</div>
                      <div className="text-[#6E6C66]">{lead.maskedEmail}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                          STAGE_STYLES[lead.stage] || 'bg-[#F4F3EE] text-[#141413] border-[#E5E3DC]'
                        }`}
                      >
                        {lead.stage}
                      </span>
                      <div className="text-[10px] text-[#6E6C66] mt-1">
                        {formatRelativeHours(lead.lastInteractionAt)}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      {lead.sla?.breached ? (
                        <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]">
                          <AlertTriangle className="w-3 h-3" />
                          {lead.sla.type === 'FIRST_RESPONSE_BREACH' ? '> 4h First Resp' : '> 48h Follow-up'}
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-[#14532D]">Healthy</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={lead.assignedCounsellorId || ''}
                        onChange={(e) => handleReassign(lead.id, e.target.value)}
                        className={`rounded-md border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                          !lead.assignedCounsellorId
                            ? 'border-[#166534] bg-[#F2F6F3] text-[#14532D] font-semibold'
                            : 'border-[#E5E3DC] bg-white text-[#141413]'
                        }`}
                      >
                        <option value="" disabled>
                          Unassigned
                        </option>
                        {counsellors.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openInspect(lead.id)}
                        className="px-2.5 py-1.5 rounded-md border border-[#E5E3DC] bg-white hover:bg-[#166534] hover:border-[#166534] text-[#141413] hover:text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Dossier
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Selected Dossier Inspector */}
      {(inspectDetail || inspectLoading) && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#6E6C66]">Selected Student Dossier</span>
            <button
              type="button"
              onClick={() => setInspectDetail(null)}
              className="text-xs font-semibold text-[#6E6C66] hover:text-[#141413] inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> Close
            </button>
          </div>
          <StudentTimelinePanel
            lead={inspectDetail?.lead}
            timeline={inspectDetail?.timeline}
            notes={inspectDetail?.notes || []}
            loading={inspectLoading}
            onTriggerProxy={onTriggerProxy}
            onChangeStage={handleStageChange}
            onOpenSimulateForLead={onOpenSimulateForLead}
            onCopyBlocked={onCopyBlocked}
            onCreateNote={handleCreateNote}
            onToggleNoteComplete={handleToggleNoteComplete}
          />
        </div>
      )}

      {/* Lead Capture Modal */}
      {captureOpen && (
        <div className="fixed inset-0 z-50 bg-[#141413]/30 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5E3DC] rounded-xl w-full max-w-xl overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-[#E5E3DC] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#ECF5EE] border border-[#D2E0D6] text-[#166534] flex items-center justify-center">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#141413]">Add Prospective Student</h3>
                  <p className="text-[11px] text-[#6E6C66]">
                    Contacts are stored server-side and immediately masked on display.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCaptureOpen(false)}
                className="p-1.5 rounded-lg text-[#6E6C66] hover:text-[#141413] hover:bg-[#F4F3EE] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCaptureSubmit} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-semibold text-[#141413] mb-1">Student Full Name *</label>
                  <input
                    required
                    value={captureForm.fullName}
                    onChange={(e) => setCaptureForm({ ...captureForm, fullName: e.target.value })}
                    placeholder="e.g., Vedant Deshmukh"
                    className="w-full rounded-lg border border-[#E5E3DC] px-3 py-2 focus:outline-none focus:border-[#166534]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#141413] mb-1">Mobile Number (Server-Only) *</label>
                  <input
                    required
                    value={captureForm.phoneRaw}
                    onChange={(e) => setCaptureForm({ ...captureForm, phoneRaw: e.target.value })}
                    placeholder="+91 98450 12345"
                    className="w-full rounded-lg border border-[#E5E3DC] px-3 py-2 font-mono focus:outline-none focus:border-[#166534]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#141413] mb-1">Email Address (Server-Only) *</label>
                  <input
                    required
                    type="email"
                    value={captureForm.emailRaw}
                    onChange={(e) => setCaptureForm({ ...captureForm, emailRaw: e.target.value })}
                    placeholder="student@gmail.com"
                    className="w-full rounded-lg border border-[#E5E3DC] px-3 py-2 font-mono focus:outline-none focus:border-[#166534]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#141413] mb-1">Program Interest *</label>
                  <select
                    value={captureForm.programInterest}
                    onChange={(e) => setCaptureForm({ ...captureForm, programInterest: e.target.value })}
                    className="w-full rounded-lg border border-[#E5E3DC] px-3 py-2 bg-white"
                  >
                    {INDIAN_PROGRAMS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#141413] mb-1">City *</label>
                  <input
                    required
                    value={captureForm.city}
                    onChange={(e) => setCaptureForm({ ...captureForm, city: e.target.value })}
                    className="w-full rounded-lg border border-[#E5E3DC] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#141413] mb-1">State *</label>
                  <input
                    required
                    value={captureForm.state}
                    onChange={(e) => setCaptureForm({ ...captureForm, state: e.target.value })}
                    className="w-full rounded-lg border border-[#E5E3DC] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#141413] mb-1">Entrance Exam / Score</label>
                  <input
                    value={captureForm.entranceExam}
                    onChange={(e) => setCaptureForm({ ...captureForm, entranceExam: e.target.value })}
                    className="w-full rounded-lg border border-[#E5E3DC] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#141413] mb-1">Lead Source</label>
                  <select
                    value={captureForm.source}
                    onChange={(e) => setCaptureForm({ ...captureForm, source: e.target.value })}
                    className="w-full rounded-lg border border-[#E5E3DC] px-3 py-2 bg-white"
                  >
                    <option value="Campus Walk-in">Campus Walk-in</option>
                    <option value="Website Inquiry">Website Inquiry</option>
                    <option value="WhatsApp Bot">WhatsApp Bot</option>
                    <option value="Education Fair">Education Fair</option>
                    <option value="Inbound Call">Inbound Call</option>
                    <option value="Referral">Referral</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 text-[#141413] font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={captureForm.autoAssignRoundRobin}
                  onChange={(e) =>
                    setCaptureForm({ ...captureForm, autoAssignRoundRobin: e.target.checked })
                  }
                  className="accent-[#166534] rounded"
                />
                Auto-assign immediately using Round-Robin
              </label>

              <label className="swiss-vault rounded-lg p-3.5 flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  required
                  checked={captureForm.dpdpConsentGranted}
                  onChange={(e) =>
                    setCaptureForm({ ...captureForm, dpdpConsentGranted: e.target.checked })
                  }
                  className="accent-[#166534] mt-0.5"
                />
                <span className="text-[#14532D]">
                  <strong className="inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#166534]" />
                    DPDP Act Section 6 Consent Confirmed *
                  </strong>
                  <span className="block text-[11px] text-[#6E6C66] mt-0.5">
                    Applicant / guardian provided verifiable consent strictly for 2027-28 admissions counselling.
                  </span>
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E3DC]">
                <button
                  type="button"
                  onClick={() => setCaptureOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#E5E3DC] text-[#6E6C66] font-semibold hover:bg-[#F7F6F2] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={capturing}
                  className="px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white font-semibold cursor-pointer"
                >
                  {capturing ? 'Saving...' : 'Save Student Lead'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
