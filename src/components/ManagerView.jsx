import React, { useEffect, useState } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Lock,
  RefreshCw,
  BarChart3,
  FileWarning,
  Cpu,
  Search,
  Eye,
  X,
  MonitorSmartphone,
  Laptop,
  Ban,
  RotateCcw,
  LogOut,
  Radio,
} from 'lucide-react';
import {
  CHANNEL_LABELS,
  ROLE_LABELS,
  STAGE_STYLES,
  formatIstShortTime,
  formatRelativeHours,
  getInitials,
} from '../utils/formatters';
import StudentTimelinePanel from './StudentTimelinePanel';

export default function ManagerView({
  api,
  activeTab,
  refreshNonce,
  onPerimeterBlocked,
  onTriggerProxy,
  onOpenSimulateForLead,
  onCopyBlocked,
  onNotify,
  onBadgesUpdate,
}) {
  const [analytics, setAnalytics] = useState(null);
  const [auditData, setAuditData] = useState(null);
  const [devicesData, setDevicesData] = useState(null);
  const [deviceActionBusy, setDeviceActionBusy] = useState('');
  const [leads, setLeads] = useState([]);
  const [leadSearch, setLeadSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [severityFilter, setSeverityFilter] = useState('');
  const [redFlagsOnly, setRedFlagsOnly] = useState(false);
  const [chainVerification, setChainVerification] = useState(null);
  const [verifyingChain, setVerifyingChain] = useState(false);

  const [inspectDetail, setInspectDetail] = useState(null);
  const [inspectLoading, setInspectLoading] = useState(false);

  const loadManagerConsole = async () => {
    setLoading(true);
    try {
      const [anRes, audRes, devRes, leadsRes] = await Promise.all([
        api.getAnalytics(),
        api.getAuditLogs({ severity: severityFilter, redFlagsOnly }),
        api.getDevices(),
        activeTab === 'all-leads' ? api.getLeads({ search: leadSearch }) : Promise.resolve(null),
      ]);
      setAnalytics(anRes);
      setAuditData(audRes);
      setDevicesData(devRes);
      if (leadsRes) setLeads(leadsRes.leads || []);
      onBadgesUpdate?.({
        criticalAlerts: audRes?.redFlagAlerts?.length || 0,
        activeSessions: devRes?.summary?.activeSessionsCount || 0,
      });
    } catch (err) {
      if (err.name === 'PerimeterBlockedError') onPerimeterBlocked(err.payload);
      else onNotify('error', err.message || 'Failed to load Manager Console');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadManagerConsole();
  }, [severityFilter, redFlagsOnly, refreshNonce, activeTab]);

  useEffect(() => {
    if (activeTab !== 'all-leads') return;
    const t = setTimeout(() => {
      api
        .getLeads({ search: leadSearch })
        .then((res) => setLeads(res.leads || []))
        .catch(() => {});
    }, 250);
    return () => clearTimeout(t);
  }, [leadSearch, activeTab]);

  const handleVerifyHashChain = async () => {
    setVerifyingChain(true);
    try {
      const res = await api.verifyAuditChain();
      setChainVerification(res);
      if (res.valid) {
        onNotify(
          'success',
          `SHA-256 Audit Chain verified: ${res.verifiedCount}/${res.totalEntries} records intact.`
        );
      } else {
        onNotify('error', `Audit tampering detected at entry #${res.brokenAtSeq}!`);
      }
    } catch (err) {
      if (err.name === 'PerimeterBlockedError') onPerimeterBlocked(err.payload);
      else onNotify('error', err.message || 'Chain verification failed');
    } finally {
      setVerifyingChain(false);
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
    await api.updateLeadStage(leadId, nextStage);
    onNotify('success', `Updated ${leadId} stage to ${nextStage}.`);
    const [detail, leadsRes] = await Promise.all([
      api.getLeadDetail(leadId),
      api.getLeads({ search: leadSearch }),
    ]);
    setInspectDetail(detail);
    setLeads(leadsRes.leads || []);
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

  const handleToggleDeviceStatus = async (dev) => {
    const nextStatus = dev.status === 'ACTIVE' ? 'REVOKED' : 'ACTIVE';
    setDeviceActionBusy(dev.deviceToken);
    try {
      const res = await api.updateDeviceStatus(dev.deviceToken, nextStatus);
      if (nextStatus === 'REVOKED') {
        onNotify(
          'security',
          `Revoked device "${dev.assetTag}" (${dev.deviceToken})`,
          `${res.revokedSessionsCount || 0} active session(s) terminated immediately • Audit ${res.auditId}`
        );
      } else {
        onNotify(
          'success',
          `Re-approved device "${dev.assetTag}" (${dev.deviceToken}) • Audit ${res.auditId}`
        );
      }
      await loadManagerConsole();
    } catch (err) {
      if (err.name === 'PerimeterBlockedError') onPerimeterBlocked(err.payload);
      else onNotify('error', err.message || 'Could not update device status');
    } finally {
      setDeviceActionBusy('');
    }
  };

  const handleForceRevokeSession = async (session) => {
    setDeviceActionBusy(session.sessionId);
    try {
      const res = await api.revokeSession(session.sessionId);
      onNotify(
        'info',
        `Signed out ${session.userName} on ${session.deviceName} • Audit ${res.auditId}`
      );
      await loadManagerConsole();
    } catch (err) {
      if (err.name === 'PerimeterBlockedError') onPerimeterBlocked(err.payload);
      else onNotify('error', err.message || 'Could not revoke session');
    } finally {
      setDeviceActionBusy('');
    }
  };

  const kpis = analytics?.kpis || {};
  const funnel = analytics?.funnel || [];
  const counsellorPerf = analytics?.counsellorPerformance || [];
  const channelCounts = analytics?.channelCounts || [];
  const posture = analytics?.securityPosture || {};
  const redFlags = auditData?.redFlagAlerts || [];
  const auditEntries = auditData?.entries || [];
  const maxChannelCount = Math.max(1, ...channelCounts.map((c) => c.count));

  if (activeTab === 'devices') {
    const devSummary = devicesData?.summary || {};
    const devicesList = devicesData?.devices || [];
    const activeSessions = devicesData?.activeSessions || [];

    return (
      <div className="space-y-5">
        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="text-xs font-medium text-slate-500">Active Workstations</div>
            <div className="text-2xl font-bold text-emerald-600 mt-1">
              {devSummary.activeDevices ?? 0}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">Authorized for login</div>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="text-xs font-medium text-slate-500">Self-Enrolled Browsers</div>
            <div className="text-2xl font-bold text-blue-600 mt-1">
              {devSummary.selfEnrolledCount ?? 0}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">Registered via Enrollment Code</div>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="text-xs font-medium text-slate-500">Live Active Sessions</div>
            <div className="text-2xl font-bold text-slate-950 mt-1">
              {devSummary.activeSessionsCount ?? 0}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">Signed-in right now</div>
          </div>
          <div className="bg-white border border-rose-200/80 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="text-xs font-medium text-rose-600">Revoked Devices</div>
            <div className="text-2xl font-bold text-rose-600 mt-1">
              {devSummary.revokedDevices ?? 0}
            </div>
            <div className="text-[11px] text-rose-400 mt-0.5">Blocked with HTTP 403</div>
          </div>
        </div>

        {/* Live Active Sessions Table */}
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.03)] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Radio className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-950">
                  Live Active Sessions ({activeSessions.length})
                </h2>
                <p className="text-[11px] text-slate-500">
                  Real-time view of every staff account currently signed in and which device they are using
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadManagerConsole}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-600 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50 text-[11px] font-semibold text-slate-400">
                  <th className="py-3 px-4">Signed-In Staff</th>
                  <th className="py-3 px-4">Device &amp; Browser</th>
                  <th className="py-3 px-4">IP Address</th>
                  <th className="py-3 px-4">Signed In</th>
                  <th className="py-3 px-4 text-right">Session Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {activeSessions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      No active staff sessions.
                    </td>
                  </tr>
                ) : (
                  activeSessions.map((s) => (
                    <tr key={s.sessionId} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-950">{s.userName}</span>
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                            {ROLE_LABELS[s.userRole] || s.userRole}
                          </span>
                          {s.isCurrentSession && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
                              This Session
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400 mt-0.5">{s.userEmail}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-800">{s.deviceName}</div>
                        <div className="text-[11px] font-mono text-slate-400">
                          {s.deviceToken} • {s.browserSummary}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-700">{s.ipAddress}</td>
                      <td className="py-3 px-4 text-[11px] text-slate-500">
                        {formatIstShortTime(s.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          disabled={deviceActionBusy === s.sessionId}
                          onClick={() => handleForceRevokeSession(s)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-rose-300 bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <LogOut className="w-3 h-3" />
                          Force Sign Out
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Registered Devices Registry Table */}
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.03)] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center">
                <MonitorSmartphone className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-950">
                  Registered Device Registry ({devicesList.length})
                </h2>
                <p className="text-[11px] text-slate-500">
                  Revoking any device terminates its sessions immediately and blocks future access with HTTP 403
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50 text-[11px] font-semibold text-slate-400">
                  <th className="py-3 px-4">Device &amp; ID</th>
                  <th className="py-3 px-4">System &amp; Location</th>
                  <th className="py-3 px-4">Last Logged-In User</th>
                  <th className="py-3 px-4">Last Seen &amp; IP</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Access Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {devicesList.map((dev) => (
                  <tr
                    key={dev.deviceToken}
                    className={
                      dev.status === 'REVOKED'
                        ? 'bg-rose-50/30 hover:bg-rose-50/50'
                        : dev.isCurrentDevice
                          ? 'bg-blue-50/30 hover:bg-blue-50/50'
                          : 'hover:bg-slate-50/80'
                    }
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <Laptop className="w-4 h-4 text-slate-400 shrink-0" />
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-slate-950">{dev.assetTag}</span>
                            {dev.enrollmentMethod === 'ENROLLMENT_CODE' && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/70">
                                Self-Enrolled
                              </span>
                            )}
                            {dev.isCurrentDevice && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-900 text-white">
                                This Browser
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                            {dev.deviceToken}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-800 font-medium">{dev.hostname}</div>
                      <div className="text-[11px] text-slate-400">
                        {dev.campusZone}
                        {dev.screenInfo ? ` • ${dev.screenInfo}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      {dev.lastUserName ? (
                        <div>
                          <div className="font-medium text-slate-800">{dev.lastUserName}</div>
                          {dev.lastUserEmail && (
                            <div className="text-[11px] font-mono text-slate-400">
                              {dev.lastUserEmail}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">No login yet</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-mono text-[11px] text-slate-700">{dev.lastIp}</div>
                      <div className="text-[11px] text-slate-400">
                        {formatRelativeHours(dev.lastSeenAt)}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${
                          dev.status === 'ACTIVE'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-rose-100 text-rose-700 border-rose-200'
                        }`}
                      >
                        {dev.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        disabled={deviceActionBusy === dev.deviceToken}
                        onClick={() => handleToggleDeviceStatus(dev)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                          dev.status === 'ACTIVE'
                            ? 'bg-white hover:bg-rose-600 text-rose-700 hover:text-white border-rose-200 hover:border-rose-600'
                            : 'bg-white hover:bg-emerald-600 text-emerald-700 hover:text-white border-emerald-200 hover:border-emerald-600'
                        }`}
                      >
                        {dev.status === 'ACTIVE' ? (
                          <>
                            <Ban className="w-3.5 h-3.5" />
                            Revoke
                          </>
                        ) : (
                          <>
                            <RotateCcw className="w-3.5 h-3.5" />
                            Re-Approve
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'all-leads') {
    return (
      <div className="space-y-5">
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.03)] overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Campus Leads Directory ({leads.length})</h2>
              <p className="text-xs text-slate-500">All contact fields stay masked server-side even for Directors.</p>
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={leadSearch}
                onChange={(e) => setLeadSearch(e.target.value)}
                placeholder="Search student, city, course..."
                className="pl-9 pr-3.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 w-60 focus:outline-none focus:border-blue-600"
              />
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
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Masked Contact</th>
                  <th className="py-3 px-4">Stage</th>
                  <th className="py-3 px-4">Counsellor</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {leads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-slate-50/80">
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
                    <td className="py-3 px-4 text-slate-700">{lead.assignedCounsellorName}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openInspect(lead.id)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {(inspectDetail || inspectLoading) && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Student Dossier</span>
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
      </div>
    );
  }

  if (activeTab === 'security') {
    return (
      <div className="space-y-5">
        {/* Top Action Strip + Chain Verification */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="px-3 py-1.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-semibold">
              Blocked Exports: {posture.blockedExports ?? 0}
            </span>
            <span className="px-3 py-1.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-semibold">
              Off-Network Blocks: {posture.blockedNetworkAttempts ?? 0}
            </span>
            <span className="px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
              Active Devices: {posture.activeDevices ?? 0} ({posture.revokedDevices ?? 0} revoked)
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleVerifyHashChain}
              disabled={verifyingChain}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              {verifyingChain ? 'Verifying SHA-256...' : 'Verify SHA-256 Audit Chain'}
            </button>
            <button
              type="button"
              onClick={loadManagerConsole}
              className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Verification Proof Card */}
        {chainVerification && (
          <div
            className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
              chainVerification.valid
                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                : 'bg-rose-50 border-rose-300 text-rose-950'
            }`}
          >
            <div className="flex items-center gap-3 text-xs">
              {chainVerification.valid ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
              )}
              <div>
                <div className="font-bold">
                  {chainVerification.valid
                    ? `Audit Chain Verified — ${chainVerification.verifiedCount}/${chainVerification.totalEntries} immutable records intact`
                    : `Tampering detected at sequence #${chainVerification.brokenAtSeq}`}
                </div>
                <div className="font-mono text-[11px] mt-0.5 text-emerald-800/80">
                  SQLite UPDATE/DELETE triggers active • Head SHA-256: {chainVerification.latestHash?.slice(0, 32)}...
                </div>
              </div>
            </div>
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white border border-emerald-200 text-emerald-700">
              Tamper-Evident
            </span>
          </div>
        )}

        {/* Red-Flagged Security Alerts */}
        <div className="bg-white border border-rose-200 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.03)] overflow-hidden">
          <div className="px-5 py-3.5 bg-rose-50/70 border-b border-rose-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              <h2 className="text-xs font-bold text-rose-950">
                Red-Flagged Security Incidents ({redFlags.length})
              </h2>
            </div>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
              Critical Alerts
            </span>
          </div>
          <div className="divide-y divide-rose-100/70 max-h-[300px] overflow-y-auto">
            {redFlags.length === 0 ? (
              <div className="p-6 text-xs text-slate-500 text-center">
                No critical security alerts recorded.
              </div>
            ) : (
              redFlags.map((alert) => (
                <div key={alert.id} className="px-5 py-3 hover:bg-rose-50/30 transition-colors">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-mono font-bold text-rose-700">{alert.action}</span>
                    <span className="text-[11px] text-slate-400">
                      {formatIstShortTime(alert.timestamp)}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-800">
                    <strong>{alert.userName}</strong> ({alert.role}) —{' '}
                    <span className="font-mono text-[11px] text-slate-500">{alert.endpoint}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-0.5 text-[11px] font-mono text-slate-500">
                    <span>IP: <strong className="text-rose-700">{alert.ipAddress}</strong></span>
                    <span>Device: <strong className="text-rose-700">{alert.deviceId}</strong></span>
                    <span>HTTP {alert.httpStatus}</span>
                    <span>{alert.id}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Immutable Audit Ledger Table */}
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.03)] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-slate-900 text-emerald-400 flex items-center justify-center">
                <Lock className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-950">
                  Immutable Audit Ledger ({auditEntries.length} / {auditData?.summary?.total ?? 0})
                </h2>
                <p className="text-[11px] text-slate-500">
                  Append-only SQLite triggers with sequential SHA-256 hash chaining
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setRedFlagsOnly(false);
                  setSeverityFilter('');
                }}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                  !redFlagsOnly && severityFilter === ''
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => {
                  setRedFlagsOnly(true);
                  setSeverityFilter('');
                }}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                  redFlagsOnly
                    ? 'bg-rose-600 text-white'
                    : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                }`}
              >
                <FileWarning className="w-3 h-3" />
                Red Flags
              </button>
              {['CRITICAL', 'WARN', 'INFO'].map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => {
                    setRedFlagsOnly(false);
                    setSeverityFilter(sev);
                  }}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                    !redFlagsOnly && severityFilter === sev
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {sev}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50 text-[11px] font-semibold text-slate-400">
                  <th className="py-2.5 px-4">ID</th>
                  <th className="py-2.5 px-4">Timestamp</th>
                  <th className="py-2.5 px-4">Actor</th>
                  <th className="py-2.5 px-4">Device / IP</th>
                  <th className="py-2.5 px-4">Action</th>
                  <th className="py-2.5 px-4">Severity</th>
                  <th className="py-2.5 px-4">Hash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {auditEntries.map((entry) => (
                  <tr
                    key={entry.id}
                    className={
                      entry.severity === 'CRITICAL'
                        ? 'bg-rose-50/40 hover:bg-rose-50/70'
                        : entry.severity === 'WARN'
                          ? 'bg-amber-50/30 hover:bg-amber-50/50'
                          : 'hover:bg-slate-50/80'
                    }
                  >
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-700 whitespace-nowrap">
                      {entry.id}
                    </td>
                    <td className="py-2.5 px-4 text-[11px] text-slate-500 whitespace-nowrap">
                      {formatIstShortTime(entry.timestamp)}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-semibold text-slate-900">{entry.userName}</div>
                      <div className="text-[10px] text-slate-400">{entry.role}</div>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] whitespace-nowrap">
                      <div className={entry.severity === 'CRITICAL' ? 'text-rose-700 font-semibold' : 'text-slate-700'}>
                        {entry.deviceId}
                      </div>
                      <div className="text-slate-400">{entry.ipAddress}</div>
                    </td>
                    <td className="py-2.5 px-4">
                      <div
                        className={`font-mono font-semibold text-[11px] ${
                          entry.severity === 'CRITICAL' ? 'text-rose-700' : 'text-slate-800'
                        }`}
                      >
                        {entry.action}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400">
                        {entry.endpoint} • {entry.httpStatus}
                      </div>
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                          entry.severity === 'CRITICAL'
                            ? 'bg-rose-100 text-rose-700 border-rose-200'
                            : entry.severity === 'WARN'
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {entry.severity}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[10px] text-slate-400" title={entry.entryHash}>
                      {entry.entryHash?.slice(0, 12)}…
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // Default: Overview Tab (Clean Executive Dashboard)
  return (
    <div className="space-y-5">
      {/* Executive KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-xs font-medium text-slate-500">Total Pipeline</div>
          <div className="text-2xl font-bold text-slate-950 mt-1">{kpis.totalLeads ?? '—'}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">{kpis.unassignedCount ?? 0} unassigned</div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-xs font-medium text-slate-500">Enrolled</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">
            {kpis.enrolledCount ?? 0}{' '}
            <span className="text-sm font-semibold text-slate-400">({kpis.overallConversionPct ?? 0}%)</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">2027-28 Intake</div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-xs font-medium text-slate-500">DPDP Consent</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">{kpis.dpdpConsentPct ?? 100}%</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Section 6 verified</div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-xs font-medium text-slate-500">PII Auto-Scrubbed</div>
          <div className="text-2xl font-bold text-blue-600 mt-1">
            {kpis.totalPiiTokensRedacted ?? 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">0 bytes sent to ext AI</div>
        </div>
        <div className="bg-white border border-rose-200/80 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-xs font-medium text-rose-600">Blocked Exports</div>
          <div className="text-2xl font-bold text-rose-600 mt-1">{posture.blockedExports ?? 0}</div>
          <div className="text-[11px] text-rose-400 mt-0.5">Prevented exfiltration</div>
        </div>
        <div className="bg-white border border-rose-200/80 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-xs font-medium text-rose-600">Off-Network Blocks</div>
          <div className="text-2xl font-bold text-rose-600 mt-1">
            {posture.blockedNetworkAttempts ?? 0}
          </div>
          <div className="text-[11px] text-rose-400 mt-0.5">Perimeter protected</div>
        </div>
      </div>

      {/* Funnel + Channel Mix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-slate-600" />
              <h2 className="text-sm font-bold text-slate-900">Admissions Conversion Funnel</h2>
            </div>
            <span className="text-xs text-slate-400">New → Enrolled</span>
          </div>

          <div className="space-y-3.5">
            {funnel.map((step, idx) => (
              <div key={step.stage} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <span className="font-semibold text-slate-900">{step.stage}</span>
                    <span className="text-[11px] text-slate-400">({step.currentCount} current)</span>
                  </div>
                  <div className="text-xs">
                    <strong className="text-slate-900">{step.reachedCount}</strong>{' '}
                    <span className="text-slate-400">({step.overallPct}%)</span>
                  </div>
                </div>
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      step.stage === 'Enrolled' ? 'bg-emerald-500' : 'bg-slate-800'
                    }`}
                    style={{ width: `${Math.max(step.overallPct, 5)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Counsellor Scorecard */}
          <div className="mt-6 pt-5 border-t border-slate-100">
            <h3 className="text-xs font-bold text-slate-800 mb-3">Counsellor Scorecard</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-400">
                    <th className="py-2 pr-3">Counsellor</th>
                    <th className="py-2 px-2 text-right">Assigned</th>
                    <th className="py-2 px-2 text-right">Visits</th>
                    <th className="py-2 px-2 text-right">Enrolled</th>
                    <th className="py-2 px-2 text-right">Conv %</th>
                    <th className="py-2 pl-2 text-right">SLA %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {counsellorPerf.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2.5 pr-3">
                        <span className="font-semibold text-slate-900">{c.name}</span>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono">{c.assigned}</td>
                      <td className="py-2.5 px-2 text-right font-mono">{c.visits}</td>
                      <td className="py-2.5 px-2 text-right font-mono font-bold text-emerald-600">
                        {c.enrolled}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono">{c.conversionPct}%</td>
                      <td
                        className={`py-2.5 pl-2 text-right font-mono font-bold ${
                          c.slaCompliancePct < 80 ? 'text-rose-600' : 'text-emerald-600'
                        }`}
                      >
                        {c.slaCompliancePct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right: Channel Mix + Recent Security Summary */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-slate-600" />
                <h2 className="text-sm font-bold text-slate-900">7-Channel Activity Mix</h2>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                Redacted • Local
              </span>
            </div>
            <div className="space-y-3">
              {channelCounts.map((c) => (
                <div key={c.channel} className="flex items-center gap-3 text-xs">
                  <span className="w-24 text-slate-600 font-medium shrink-0">
                    {CHANNEL_LABELS[c.channel] || c.channel}
                  </span>
                  <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full"
                      style={{ width: `${Math.round((c.count / maxChannelCount) * 100)}%` }}
                    />
                  </div>
                  <span className="w-7 text-right font-mono font-semibold text-slate-800">
                    {c.count}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-600" />
                Latest Security Alerts
              </h2>
              <span className="text-[11px] font-semibold text-rose-600">{redFlags.length} total</span>
            </div>
            <div className="space-y-2.5">
              {redFlags.slice(0, 3).map((alert) => (
                <div
                  key={alert.id}
                  className="rounded-xl bg-rose-50/50 border border-rose-100 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-rose-700 text-[11px]">
                      {alert.action}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {formatIstShortTime(alert.timestamp)}
                    </span>
                  </div>
                  <div className="text-slate-700 mt-0.5">
                    {alert.userName} • <span className="font-mono text-[11px]">{alert.ipAddress}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
