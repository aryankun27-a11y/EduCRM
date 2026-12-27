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
  TrendingUp,
} from 'lucide-react';
import {
  ROLE_LABELS,
  STAGE_STYLES,
  formatIstShortTime,
  formatRelativeHours,
  getInitials,
} from '../utils/formatters';
import StudentTimelinePanel from './StudentTimelinePanel';
import {
  ChannelDonutChart,
  CircularGauge,
  VisualConversionFunnel,
} from './AnalyticsCharts';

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
  const devSummary = devicesData?.summary || {};
  const redFlags = auditData?.redFlagAlerts || [];
  const auditEntries = auditData?.entries || [];

  // === TAB: DEVICES & LIVE SESSIONS ===
  if (activeTab === 'devices') {
    const devicesList = devicesData?.devices || [];
    const activeSessions = devicesData?.activeSessions || [];

    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="crm-card rounded-2xl p-4">
            <div className="text-xs font-medium text-stone-500">Active Workstations</div>
            <div className="text-2xl font-extrabold text-emerald-700 mt-1">
              {devSummary.activeDevices ?? 0}
            </div>
            <div className="text-[11px] text-stone-400 mt-0.5">Authorized for login</div>
          </div>
          <div className="crm-card rounded-2xl p-4">
            <div className="text-xs font-medium text-stone-500">Self-Enrolled Browsers</div>
            <div className="text-2xl font-extrabold text-teal-700 mt-1">
              {devSummary.selfEnrolledCount ?? 0}
            </div>
            <div className="text-[11px] text-stone-400 mt-0.5">Enrolled via Campus Code</div>
          </div>
          <div className="crm-card rounded-2xl p-4">
            <div className="text-xs font-medium text-stone-500">Live Active Sessions</div>
            <div className="text-2xl font-extrabold text-[#0C111D] mt-1">
              {devSummary.activeSessionsCount ?? 0}
            </div>
            <div className="text-[11px] text-stone-400 mt-0.5">Signed-in right now</div>
          </div>
          <div className="crm-card rounded-2xl p-4 border-rose-200">
            <div className="text-xs font-medium text-rose-600">Revoked Devices</div>
            <div className="text-2xl font-extrabold text-rose-600 mt-1">
              {devSummary.revokedDevices ?? 0}
            </div>
            <div className="text-[11px] text-rose-400 mt-0.5">Blocked with HTTP 403</div>
          </div>
        </div>

        {/* Live Active Sessions */}
        <div className="crm-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#ECEAE4] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/70 flex items-center justify-center">
                <Radio className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#0C111D]">
                  Live Active Sessions ({activeSessions.length})
                </h2>
                <p className="text-[11px] text-stone-500">
                  Real-time view of every signed-in staff member and their exact workstation
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadManagerConsole}
              className="px-3 py-1.5 rounded-xl border border-[#E2DFD7] bg-white hover:bg-[#FAF9F6] text-xs font-semibold text-stone-600 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#ECEAE4] bg-[#FAF9F6] text-[11px] font-semibold text-stone-400">
                  <th className="py-3 px-4">Signed-In Staff</th>
                  <th className="py-3 px-4">Device &amp; Browser</th>
                  <th className="py-3 px-4">IP Address</th>
                  <th className="py-3 px-4">Signed In</th>
                  <th className="py-3 px-4 text-right">Session Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EEE8] text-xs">
                {activeSessions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-stone-400">
                      No active staff sessions.
                    </td>
                  </tr>
                ) : (
                  activeSessions.map((s) => (
                    <tr key={s.sessionId} className="hover:bg-[#FAF9F6]">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#0C111D]">{s.userName}</span>
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#F2F0EA] text-stone-600">
                            {ROLE_LABELS[s.userRole] || s.userRole}
                          </span>
                          {s.isCurrentSession && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200/80">
                              This Session
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-stone-400 mt-0.5">{s.userEmail}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#0C111D]">{s.deviceName}</div>
                        <div className="text-[11px] font-mono text-stone-400">
                          {s.deviceToken} • {s.browserSummary}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-stone-700">{s.ipAddress}</td>
                      <td className="py-3 px-4 text-[11px] text-stone-500">
                        {formatIstShortTime(s.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          disabled={deviceActionBusy === s.sessionId}
                          onClick={() => handleForceRevokeSession(s)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#E2DFD7] hover:border-rose-300 bg-white hover:bg-rose-50 text-stone-700 hover:text-rose-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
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

        {/* Registered Devices Registry */}
        <div className="crm-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#ECEAE4] flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#0C111D] text-emerald-400 flex items-center justify-center">
              <MonitorSmartphone className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#0C111D]">
                Registered Device Registry ({devicesList.length})
              </h2>
              <p className="text-[11px] text-stone-500">
                Revoking any device terminates its sessions immediately and blocks access with HTTP 403
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#ECEAE4] bg-[#FAF9F6] text-[11px] font-semibold text-stone-400">
                  <th className="py-3 px-4">Device &amp; ID</th>
                  <th className="py-3 px-4">System &amp; Location</th>
                  <th className="py-3 px-4">Last Logged-In User</th>
                  <th className="py-3 px-4">Last Seen &amp; IP</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Access Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EEE8] text-xs">
                {devicesList.map((dev) => (
                  <tr
                    key={dev.deviceToken}
                    className={
                      dev.status === 'REVOKED'
                        ? 'bg-rose-50/35 hover:bg-rose-50/55'
                        : dev.isCurrentDevice
                          ? 'bg-teal-50/35 hover:bg-teal-50/55'
                          : 'hover:bg-[#FAF9F6]'
                    }
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <Laptop className="w-4 h-4 text-stone-400 shrink-0" />
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-[#0C111D]">{dev.assetTag}</span>
                            {dev.enrollmentMethod === 'ENROLLMENT_CODE' && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200/80">
                                Self-Enrolled
                              </span>
                            )}
                            {dev.isCurrentDevice && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#0C111D] text-white">
                                This Browser
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-mono text-stone-400 mt-0.5">
                            {dev.deviceToken}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-[#0C111D] font-medium">{dev.hostname}</div>
                      <div className="text-[11px] text-stone-400">
                        {dev.campusZone}
                        {dev.screenInfo ? ` • ${dev.screenInfo}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      {dev.lastUserName ? (
                        <div>
                          <div className="font-semibold text-[#0C111D]">{dev.lastUserName}</div>
                          {dev.lastUserEmail && (
                            <div className="text-[11px] font-mono text-stone-400">
                              {dev.lastUserEmail}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-stone-400">No login yet</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-mono text-[11px] text-stone-700">{dev.lastIp}</div>
                      <div className="text-[11px] text-stone-400">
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

  // === TAB: ALL CAMPUS LEADS ===
  if (activeTab === 'all-leads') {
    return (
      <div className="space-y-5">
        <div className="crm-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#ECEAE4] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#0C111D]">Campus Leads Directory ({leads.length})</h2>
              <p className="text-xs text-stone-500">All contact details remain masked server-side even for Directors.</p>
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={leadSearch}
                onChange={(e) => setLeadSearch(e.target.value)}
                placeholder="Search student, city, course..."
                className="pl-9 pr-3.5 py-2 rounded-xl border border-[#E2DFD7] bg-[#FAF9F6] focus:bg-white text-xs text-[#0C111D] w-64 focus:outline-none focus:border-teal-700"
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
                <tr className="border-b border-[#ECEAE4] bg-[#FAF9F6] text-[11px] font-semibold text-stone-400">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Masked Contact</th>
                  <th className="py-3 px-4">Stage</th>
                  <th className="py-3 px-4">Counsellor</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EEE8] text-xs">
                {leads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-[#FAF9F6]">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-[#F2F0EA] text-[#0C111D] text-[11px] font-bold flex items-center justify-center shrink-0">
                          {getInitials(lead.fullName)}
                        </div>
                        <div>
                          <div className="font-bold text-[#0C111D]">{lead.fullName}</div>
                          <div className="text-[11px] text-stone-500">
                            {lead.programInterest} • {lead.city}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-stone-700">
                      <div>{lead.maskedPhone}</div>
                      <div className="text-stone-400">{lead.maskedEmail}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                          STAGE_STYLES[lead.stage] || 'bg-stone-100 text-stone-700 border-stone-200'
                        }`}
                      >
                        {lead.stage}
                      </span>
                      <div className="text-[10px] text-stone-400 mt-1">
                        {formatRelativeHours(lead.lastInteractionAt)}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-stone-700">{lead.assignedCounsellorName}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openInspect(lead.id)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#E2DFD7] bg-white hover:bg-[#0C111D] hover:text-white text-stone-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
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
              <span className="text-xs font-semibold text-stone-500">Student Dossier</span>
              <button
                type="button"
                onClick={() => setInspectDetail(null)}
                className="text-xs font-semibold text-stone-500 hover:text-[#0C111D] inline-flex items-center gap-1 cursor-pointer"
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

  // === TAB: SECURITY & AUDIT ===
  if (activeTab === 'security') {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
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
              className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              {verifyingChain ? 'Verifying SHA-256...' : 'Verify SHA-256 Audit Chain'}
            </button>
            <button
              type="button"
              onClick={loadManagerConsole}
              className="p-2 rounded-xl border border-[#E2DFD7] bg-white hover:bg-[#FAF9F6] text-stone-600 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {chainVerification && (
          <div
            className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
              chainVerification.valid
                ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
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

        {/* Red-Flagged Security Incidents */}
        <div className="crm-card rounded-2xl border-rose-200 overflow-hidden">
          <div className="px-5 py-3.5 bg-rose-50/80 border-b border-rose-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              <h2 className="text-xs font-bold text-rose-950">
                Red-Flagged Security Incidents ({redFlags.length})
              </h2>
            </div>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700">
              Critical Alerts
            </span>
          </div>
          <div className="divide-y divide-rose-100/70 max-h-[300px] overflow-y-auto">
            {redFlags.length === 0 ? (
              <div className="p-6 text-xs text-stone-500 text-center">
                No critical security alerts recorded.
              </div>
            ) : (
              redFlags.map((alert) => (
                <div key={alert.id} className="px-5 py-3 hover:bg-rose-50/30 transition-colors">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-mono font-bold text-rose-700">{alert.action}</span>
                    <span className="text-[11px] text-stone-400">
                      {formatIstShortTime(alert.timestamp)}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-stone-800">
                    <strong>{alert.userName}</strong> ({alert.role}) —{' '}
                    <span className="font-mono text-[11px] text-stone-500">{alert.endpoint}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-0.5 text-[11px] font-mono text-stone-500">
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

        {/* Immutable Audit Ledger */}
        <div className="crm-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#ECEAE4] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#0C111D] text-emerald-400 flex items-center justify-center">
                <Lock className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#0C111D]">
                  Immutable Audit Ledger ({auditEntries.length} / {auditData?.summary?.total ?? 0})
                </h2>
                <p className="text-[11px] text-stone-500">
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
                className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                  !redFlagsOnly && severityFilter === ''
                    ? 'bg-[#0C111D] text-white'
                    : 'bg-[#F2F0EA] text-stone-600 hover:text-[#0C111D]'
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
                className={`px-3 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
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
                  className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                    !redFlagsOnly && severityFilter === sev
                      ? 'bg-teal-700 text-white'
                      : 'bg-[#F2F0EA] text-stone-600 hover:text-[#0C111D]'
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
                <tr className="border-b border-[#ECEAE4] bg-[#FAF9F6] text-[11px] font-semibold text-stone-400">
                  <th className="py-2.5 px-4">ID</th>
                  <th className="py-2.5 px-4">Timestamp</th>
                  <th className="py-2.5 px-4">Actor</th>
                  <th className="py-2.5 px-4">Device / IP</th>
                  <th className="py-2.5 px-4">Action</th>
                  <th className="py-2.5 px-4">Severity</th>
                  <th className="py-2.5 px-4">Hash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EEE8] text-xs">
                {auditEntries.map((entry) => (
                  <tr
                    key={entry.id}
                    className={
                      entry.severity === 'CRITICAL'
                        ? 'bg-rose-50/40 hover:bg-rose-50/70'
                        : entry.severity === 'WARN'
                          ? 'bg-amber-50/30 hover:bg-amber-50/50'
                          : 'hover:bg-[#FAF9F6]'
                    }
                  >
                    <td className="py-2.5 px-4 font-mono font-semibold text-stone-700 whitespace-nowrap">
                      {entry.id}
                    </td>
                    <td className="py-2.5 px-4 text-[11px] text-stone-500 whitespace-nowrap">
                      {formatIstShortTime(entry.timestamp)}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-semibold text-[#0C111D]">{entry.userName}</div>
                      <div className="text-[10px] text-stone-400">{entry.role}</div>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] whitespace-nowrap">
                      <div className={entry.severity === 'CRITICAL' ? 'text-rose-700 font-semibold' : 'text-stone-700'}>
                        {entry.deviceId}
                      </div>
                      <div className="text-stone-400">{entry.ipAddress}</div>
                    </td>
                    <td className="py-2.5 px-4">
                      <div
                        className={`font-mono font-semibold text-[11px] ${
                          entry.severity === 'CRITICAL' ? 'text-rose-700' : 'text-[#0C111D]'
                        }`}
                      >
                        {entry.action}
                      </div>
                      <div className="text-[10px] font-mono text-stone-400">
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
                              : 'bg-[#F2F0EA] text-stone-600 border-[#E2DFD7]'
                        }`}
                      >
                        {entry.severity}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[10px] text-stone-400" title={entry.entryHash}>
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

  // === DEFAULT TAB: EXECUTIVE OVERVIEW WITH BESPOKE SVG CHARTS ===
  const totalBlocked = (posture.blockedExports || 0) + (posture.blockedNetworkAttempts || 0);
  const totalDevices = Math.max(1, devSummary.totalDevices || (posture.activeDevices || 0) + (posture.revokedDevices || 0));
  const activeDevicePct = Math.round(((devSummary.activeDevices ?? posture.activeDevices ?? 0) / totalDevices) * 100);

  return (
    <div className="space-y-5">
      {/* Top Executive Row: 4 Metric Cards + Obsidian Security Posture Gauge */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <div className="crm-card rounded-2xl p-4 flex flex-col justify-between">
            <div className="text-xs font-medium text-stone-500">Total Pipeline</div>
            <div className="text-3xl font-extrabold text-[#0C111D] mt-2 tracking-tight">
              {kpis.totalLeads ?? '—'}
            </div>
            <div className="text-[11px] text-stone-400 mt-1">
              {kpis.unassignedCount ?? 0} in intake queue
            </div>
          </div>

          <div className="crm-card rounded-2xl p-4 flex flex-col justify-between">
            <div className="text-xs font-medium text-stone-500">Enrolled</div>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="text-3xl font-extrabold text-emerald-700 tracking-tight">
                {kpis.enrolledCount ?? 0}
              </span>
              <span className="text-xs font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700">
                {kpis.overallConversionPct ?? 0}%
              </span>
            </div>
            <div className="text-[11px] text-stone-400 mt-1 inline-flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-emerald-600" />
              2027-28 Cycle
            </div>
          </div>

          <div className="crm-card rounded-2xl p-4 flex flex-col justify-between">
            <div className="text-xs font-medium text-stone-500">PII Auto-Scrubbed</div>
            <div className="text-3xl font-extrabold text-teal-700 mt-2 tracking-tight">
              {kpis.totalPiiTokensRedacted ?? 0}
            </div>
            <div className="text-[11px] text-stone-400 mt-1">0 bytes sent to ext AI</div>
          </div>

          <div className="crm-card rounded-2xl p-4 border-rose-200/80 flex flex-col justify-between">
            <div className="text-xs font-medium text-rose-600">Threats Blocked</div>
            <div className="text-3xl font-extrabold text-rose-600 mt-2 tracking-tight">
              {totalBlocked}
            </div>
            <div className="text-[11px] text-rose-400 mt-1">
              {posture.blockedExports ?? 0} exports • {posture.blockedNetworkAttempts ?? 0} perimeter
            </div>
          </div>
        </div>

        {/* Obsidian Security & Device Health Gauge Card */}
        <div className="lg:col-span-4 rounded-2xl bg-[#0C111D] text-white p-5 border border-white/10 shadow-md flex items-center justify-between gap-4 relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-10 w-36 h-36 rounded-full bg-emerald-500/15 blur-2xl"
          />
          <div className="relative z-10 min-w-0 space-y-2.5 flex-1">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-300 font-semibold">
                DPDP &amp; Device Posture
              </span>
            </div>
            <div>
              <div className="text-sm font-bold text-white">Zero-Leak Compliance</div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {devSummary.activeDevices ?? posture.activeDevices ?? 0} active devices •{' '}
                {devSummary.activeSessionsCount ?? 0} live session(s)
              </div>
            </div>
            {/* Device Health Split Bar */}
            <div>
              <div className="flex justify-between text-[10px] font-mono text-slate-400 mb-1">
                <span>Trusted Fleet</span>
                <span className="text-emerald-300">{activeDevicePct}% Active</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-teal-400 to-emerald-400 rounded-full transition-all duration-500"
                  style={{ width: `${activeDevicePct}%` }}
                />
              </div>
            </div>
          </div>
          <div className="relative z-10 text-center">
            <CircularGauge value={kpis.dpdpConsentPct ?? 100} size={74} strokeWidth={7} color="#34D399" />
            <div className="text-[10px] font-mono text-slate-400 mt-1">DPDP s.6</div>
          </div>
        </div>
      </div>

      {/* Charts Grid: Visual Tapered Funnel + Interactive 7-Channel SVG Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 crm-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-teal-700" />
              <h2 className="text-sm font-bold text-[#0C111D]">Admissions Conversion Funnel</h2>
            </div>
            <span className="text-[11px] font-mono text-stone-400">Cumulative Stage Reach</span>
          </div>
          <VisualConversionFunnel funnel={funnel} />
        </div>

        <div className="lg:col-span-5 crm-card rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-teal-700" />
              <h2 className="text-sm font-bold text-[#0C111D]">7-Channel Activity Mix</h2>
            </div>
            <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70">
              Redacted • Local
            </span>
          </div>
          <ChannelDonutChart channelCounts={channelCounts} />
        </div>
      </div>

      {/* Bottom Row: Counsellor Scorecard + Recent Critical Incidents */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 crm-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-[#0C111D]">Counsellor Performance &amp; SLA Health</h2>
            <span className="text-[11px] text-stone-400">4h 1st-response • 48h follow-up</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#ECEAE4] text-[11px] font-semibold text-stone-400">
                  <th className="py-2 pr-3">Counsellor</th>
                  <th className="py-2 px-2 text-right">Assigned</th>
                  <th className="py-2 px-2 text-right">Visits</th>
                  <th className="py-2 px-2 text-right">Enrolled</th>
                  <th className="py-2 px-2 text-right">Conv %</th>
                  <th className="py-2 pl-3 text-right">SLA Compliance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EEE8]">
                {counsellorPerf.map((c) => (
                  <tr key={c.id} className="hover:bg-[#FAF9F6]">
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-[#F2F0EA] text-[#0C111D] text-[11px] font-bold flex items-center justify-center shrink-0">
                          {getInitials(c.name)}
                        </div>
                        <div>
                          <div className="font-bold text-[#0C111D]">{c.name}</div>
                          <div className="text-[10px] font-mono text-stone-400">{c.employeeCode}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-2 text-right font-mono">{c.assigned}</td>
                    <td className="py-3 px-2 text-right font-mono">{c.visits}</td>
                    <td className="py-3 px-2 text-right font-mono font-bold text-emerald-700">
                      {c.enrolled}
                    </td>
                    <td className="py-3 px-2 text-right font-mono">{c.conversionPct}%</td>
                    <td className="py-3 pl-3">
                      <div className="flex items-center justify-end gap-2">
                        <div className="w-20 h-1.5 rounded-full bg-[#ECEAE4] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              c.slaCompliancePct < 80 ? 'bg-rose-500' : 'bg-emerald-500'
                            }`}
                            style={{ width: `${c.slaCompliancePct}%` }}
                          />
                        </div>
                        <span
                          className={`font-mono font-bold w-9 text-right ${
                            c.slaCompliancePct < 80 ? 'text-rose-600' : 'text-emerald-700'
                          }`}
                        >
                          {c.slaCompliancePct}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 crm-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3.5">
            <h2 className="text-sm font-bold text-[#0C111D] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              Latest Security Alerts
            </h2>
            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700">
              {redFlags.length} critical
            </span>
          </div>
          <div className="space-y-2.5">
            {redFlags.slice(0, 4).map((alert) => (
              <div
                key={alert.id}
                className="rounded-xl bg-rose-50/55 border border-rose-200/70 p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-rose-700 text-[11px]">
                    {alert.action}
                  </span>
                  <span className="text-[10px] text-stone-400">
                    {formatIstShortTime(alert.timestamp)}
                  </span>
                </div>
                <div className="text-stone-700 mt-1 flex items-center justify-between gap-2">
                  <span className="font-medium truncate">{alert.userName}</span>
                  <span className="font-mono text-[11px] text-stone-500 shrink-0">{alert.ipAddress}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
