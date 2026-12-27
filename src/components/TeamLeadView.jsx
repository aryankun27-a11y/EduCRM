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

  // Lead Capture Modal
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

  // Selected Dossier Inspector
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
    <div className="space-y-5">
      {/* Workload & Allocation Cards (shown on both Workload tab and compactly on Queue tab) */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
        <div className="bg-slate-900 text-white rounded-2xl p-4 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-300">Intake Queue</span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/10 text-emerald-300">
              Next RR: {overview?.nextRoundRobinCounsellor?.employee_code || '—'}
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-6">
            <div>
              <div className="text-2xl font-bold text-amber-300">{overview?.unassignedCount ?? '—'}</div>
              <div className="text-[11px] text-slate-400">Unassigned</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-rose-400">{overview?.totalSlaBreaches ?? '—'}</div>
              <div className="text-[11px] text-slate-400">SLA Breaches</div>
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-white/10 flex items-center gap-2">
            <button
              type="button"
              disabled={allocating || (overview?.unassignedCount || 0) === 0}
              onClick={handleRunRoundRobin}
              className="flex-1 py-1.5 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              {allocating ? 'Assigning...' : 'Auto-Assign'}
            </button>
            <button
              type="button"
              onClick={() => setCaptureOpen(true)}
              className="py-1.5 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              New
            </button>
          </div>
        </div>

        {counsellors.map((c) => (
          <div
            key={c.id}
            className={`bg-white rounded-2xl p-4 border shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${
              c.isNextRoundRobin ? 'border-blue-400 ring-2 ring-blue-500/10' : 'border-slate-200/80'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 text-xs font-bold flex items-center justify-center shrink-0">
                  {getInitials(c.name)}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 truncate">{c.name}</div>
                  <div className="text-[11px] text-slate-400 truncate">{c.department}</div>
                </div>
              </div>
              {c.isNextRoundRobin && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 shrink-0">
                  Next
                </span>
              )}
            </div>
            <div className="mt-3.5 grid grid-cols-3 gap-2 text-center bg-slate-50/90 rounded-xl p-2 border border-slate-100">
              <div>
                <div className="text-sm font-bold text-slate-950">{c.assignedCount}</div>
                <div className="text-[10px] text-slate-500">Assigned</div>
              </div>
              <div>
                <div className={`text-sm font-bold ${c.slaBreachedCount > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                  {c.slaBreachedCount}
                </div>
                <div className="text-[10px] text-slate-500">SLA Due</div>
              </div>
              <div>
                <div className="text-sm font-bold text-emerald-600">{c.enrolledCount}</div>
                <div className="text-[10px] text-slate-500">Enrolled</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Queue Table */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setQueueFilter('ALL')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                queueFilter === 'ALL'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              All Leads ({overview?.totalLeads ?? leads.length})
            </button>
            <button
              type="button"
              onClick={() => setQueueFilter('UNASSIGNED')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                queueFilter === 'UNASSIGNED'
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-white text-amber-700 border-amber-200'
              }`}
            >
              Unassigned ({overview?.unassignedCount ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setQueueFilter('SLA_BREACH')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border inline-flex items-center gap-1 transition-colors cursor-pointer ${
                queueFilter === 'SLA_BREACH'
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-white text-rose-700 border-rose-200'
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
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700"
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
              className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 cursor-pointer"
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
              <tr className="border-b border-slate-100 bg-slate-50/50 text-[11px] font-semibold text-slate-400">
                <th className="py-3 px-4">Student &amp; Program</th>
                <th className="py-3 px-4">Masked Contact</th>
                <th className="py-3 px-4">Stage</th>
                <th className="py-3 px-4">SLA Health</th>
                <th className="py-3 px-4">Owner</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    Loading campus queue...
                  </td>
                </tr>
              ) : leads.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    No students in this view.
                  </td>
                </tr>
              ) : (
                leads.map((lead) => (
                  <tr
                    key={lead.id}
                    className={`hover:bg-slate-50/80 transition-colors ${lead.sla?.breached ? 'bg-rose-50/20' : ''}`}
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold flex items-center justify-center shrink-0">
                          {getInitials(lead.fullName)}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-950">{lead.fullName}</div>
                          <div className="text-[11px] text-slate-500">
                            {lead.programInterest} • {lead.city}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-700">
                      <div>{lead.maskedPhone}</div>
                      <div className="text-slate-400">{lead.maskedEmail}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                          STAGE_STYLES[lead.stage] || 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {lead.stage}
                      </span>
                      <div className="text-[10px] text-slate-400 mt-1">
                        {formatRelativeHours(lead.lastInteractionAt)}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      {lead.sla?.breached ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                          <AlertTriangle className="w-3 h-3" />
                          {lead.sla.type === 'FIRST_RESPONSE_BREACH' ? '> 4h First Resp' : '> 48h Follow-up'}
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-emerald-600">Healthy</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={lead.assignedCounsellorId || ''}
                        onChange={(e) => handleReassign(lead.id, e.target.value)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                          !lead.assignedCounsellorId
                            ? 'border-amber-300 bg-amber-50 text-amber-800'
                            : 'border-slate-200 bg-white text-slate-700'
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
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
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
            <span className="text-xs font-semibold text-slate-500">Selected Student Dossier</span>
            <button
              type="button"
              onClick={() => setInspectDetail(null)}
              className="text-xs font-medium text-slate-500 hover:text-slate-900 inline-flex items-center gap-1 cursor-pointer"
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
        <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-950">Add Prospective Student</h3>
                  <p className="text-[11px] text-slate-500">
                    Contact details are stored server-side and immediately masked on display.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCaptureOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCaptureSubmit} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Student Full Name *</label>
                  <input
                    required
                    value={captureForm.fullName}
                    onChange={(e) => setCaptureForm({ ...captureForm, fullName: e.target.value })}
                    placeholder="e.g., Vedant Deshmukh"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mobile Number (Server-Only) *</label>
                  <input
                    required
                    value={captureForm.phoneRaw}
                    onChange={(e) => setCaptureForm({ ...captureForm, phoneRaw: e.target.value })}
                    placeholder="+91 98450 12345"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email Address (Server-Only) *</label>
                  <input
                    required
                    type="email"
                    value={captureForm.emailRaw}
                    onChange={(e) => setCaptureForm({ ...captureForm, emailRaw: e.target.value })}
                    placeholder="student@gmail.com"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Program Interest *</label>
                  <select
                    value={captureForm.programInterest}
                    onChange={(e) => setCaptureForm({ ...captureForm, programInterest: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
                  >
                    {INDIAN_PROGRAMS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">City *</label>
                  <input
                    required
                    value={captureForm.city}
                    onChange={(e) => setCaptureForm({ ...captureForm, city: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">State *</label>
                  <input
                    required
                    value={captureForm.state}
                    onChange={(e) => setCaptureForm({ ...captureForm, state: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Entrance Exam / Score</label>
                  <input
                    value={captureForm.entranceExam}
                    onChange={(e) => setCaptureForm({ ...captureForm, entranceExam: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Lead Source</label>
                  <select
                    value={captureForm.source}
                    onChange={(e) => setCaptureForm({ ...captureForm, source: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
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

              <label className="flex items-center gap-2 text-slate-700 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={captureForm.autoAssignRoundRobin}
                  onChange={(e) =>
                    setCaptureForm({ ...captureForm, autoAssignRoundRobin: e.target.checked })
                  }
                  className="accent-blue-600 rounded"
                />
                Auto-assign immediately using Round-Robin
              </label>

              <label className="bg-emerald-50/70 border border-emerald-200/80 rounded-xl p-3.5 flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  required
                  checked={captureForm.dpdpConsentGranted}
                  onChange={(e) =>
                    setCaptureForm({ ...captureForm, dpdpConsentGranted: e.target.checked })
                  }
                  className="accent-emerald-600 mt-0.5"
                />
                <span className="text-emerald-950">
                  <strong className="inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    DPDP Act Section 6 Consent Confirmed *
                  </strong>
                  <span className="block text-[11px] text-emerald-800/90 mt-0.5">
                    Applicant / guardian provided verifiable consent strictly for 2027-28 admissions counselling.
                  </span>
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCaptureOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={capturing}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer"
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
