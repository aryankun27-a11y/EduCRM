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
      <div className="space-y-4">
        <div className="swiss-card rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E5E3DC]">
          <div className="px-5 py-4">
            <div className="text-2xl font-extrabold font-mono text-[#14532D]">
              {devSummary.activeDevices ?? 0}
            </div>
            <div className="text-xs text-[#6E6C66] mt-1">Active Workstations</div>
          </div>
          <div className="px-5 py-4">
            <div className="text-2xl font-extrabold font-mono text-[#141413]">
              {devSummary.selfEnrolledCount ?? 0}
            </div>
            <div className="text-xs text-[#6E6C66] mt-1">Self-Enrolled Browsers</div>
          </div>
          <div className="px-5 py-4">
            <div className="text-2xl font-extrabold font-mono text-[#141413]">
              {devSummary.activeSessionsCount ?? 0}
            </div>
            <div className="text-xs text-[#6E6C66] mt-1">Live Active Sessions</div>
          </div>
          <div className="px-5 py-4">
            <div className="flex items-center justify-between">
              <span className="text-2xl font-extrabold font-mono text-[#B91C1C]">
                {devSummary.revokedDevices ?? 0}
              </span>
              <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]">
                HTTP 403
              </span>
            </div>
            <div className="text-xs text-[#6E6C66] mt-1">Revoked Devices</div>
          </div>
        </div>

        {/* Live Active Sessions */}
        <div className="swiss-card rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5E3DC] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#ECF5EE] border border-[#D2E0D6] text-[#166534] flex items-center justify-center">
                <Radio className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#141413]">
                  Live Active Sessions ({activeSessions.length})
                </h2>
                <p className="text-[11px] text-[#6E6C66]">
                  Every currently signed-in staff account and its verified browser workstation
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadManagerConsole}
              className="px-3 py-1.5 rounded-lg border border-[#E5E3DC] bg-white hover:bg-[#F7F6F2] text-xs font-semibold text-[#6E6C66] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E3DC] bg-[#FAF9F6] text-[11px] font-semibold text-[#6E6C66]">
                  <th className="py-3 px-4">Signed-In Staff</th>
                  <th className="py-3 px-4">Device &amp; Browser</th>
                  <th className="py-3 px-4">IP Address</th>
                  <th className="py-3 px-4">Signed In</th>
                  <th className="py-3 px-4 text-right">Session Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEAE4] text-xs">
                {activeSessions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[#6E6C66]">
                      No active staff sessions.
                    </td>
                  </tr>
                ) : (
                  activeSessions.map((s) => (
                    <tr key={s.sessionId} className="hover:bg-[#FAF9F6]">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#141413]">{s.userName}</span>
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#F4F3EE] text-[#6E6C66] border border-[#E5E3DC]">
                            {ROLE_LABELS[s.userRole] || s.userRole}
                          </span>
                          {s.isCurrentSession && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#ECF5EE] text-[#14532D] border border-[#C7DEC9]">
                              This Session
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-[#6E6C66] mt-0.5">{s.userEmail}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#141413]">{s.deviceName}</div>
                        <div className="text-[11px] font-mono text-[#6E6C66]">
                          {s.deviceToken} • {s.browserSummary}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#141413]">{s.ipAddress}</td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#6E6C66]">
                        {formatIstShortTime(s.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          disabled={deviceActionBusy === s.sessionId}
                          onClick={() => handleForceRevokeSession(s)}
                          className="px-2.5 py-1.5 rounded-md border border-[#E5E3DC] hover:border-[#FECACA] bg-white hover:bg-[#FEF2F2] text-[#141413] hover:text-[#B91C1C] text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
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

        {/* Registered Device Registry */}
        <div className="swiss-card rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5E3DC] flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#F4F3EE] border border-[#E5E3DC] text-[#141413] flex items-center justify-center">
              <MonitorSmartphone className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#141413]">
                Registered Device Registry ({devicesList.length})
              </h2>
              <p className="text-[11px] text-[#6E6C66]">
                Revoking a device terminates all active sessions immediately and blocks future logins with HTTP 403
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E3DC] bg-[#FAF9F6] text-[11px] font-semibold text-[#6E6C66]">
                  <th className="py-3 px-4">Device &amp; ID</th>
                  <th className="py-3 px-4">System &amp; Location</th>
                  <th className="py-3 px-4">Last Logged-In User</th>
                  <th className="py-3 px-4">Last Seen &amp; IP</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Access Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEAE4] text-xs">
                {devicesList.map((dev) => (
                  <tr
                    key={dev.deviceToken}
                    className={
                      dev.status === 'REVOKED'
                        ? 'bg-[#FEF2F2]/40 hover:bg-[#FEF2F2]/60'
                        : dev.isCurrentDevice
                          ? 'bg-[#F2F6F3]/60 hover:bg-[#F2F6F3]'
                          : 'hover:bg-[#FAF9F6]'
                    }
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <Laptop className="w-4 h-4 text-[#6E6C66] shrink-0" />
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-[#141413]">{dev.assetTag}</span>
                            {dev.enrollmentMethod === 'ENROLLMENT_CODE' && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#ECF5EE] text-[#14532D] border border-[#C7DEC9]">
                                Self-Enrolled
                              </span>
                            )}
                            {dev.isCurrentDevice && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#166534] text-white">
                                This Browser
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-mono text-[#6E6C66] mt-0.5">
                            {dev.deviceToken}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-[#141413] font-medium">{dev.hostname}</div>
                      <div className="text-[11px] text-[#6E6C66]">
                        {dev.campusZone}
                        {dev.screenInfo ? ` • ${dev.screenInfo}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      {dev.lastUserName ? (
                        <div>
                          <div className="font-semibold text-[#141413]">{dev.lastUserName}</div>
                          {dev.lastUserEmail && (
                            <div className="text-[11px] font-mono text-[#6E6C66]">
                              {dev.lastUserEmail}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-[#6E6C66]">No login yet</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-mono text-[11px] text-[#141413]">{dev.lastIp}</div>
                      <div className="text-[11px] text-[#6E6C66]">
                        {formatRelativeHours(dev.lastSeenAt)}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-[10px] font-mono font-semibold px-2.5 py-0.5 rounded-full border ${
                          dev.status === 'ACTIVE'
                            ? 'bg-[#ECF5EE] text-[#14532D] border-[#C7DEC9]'
                            : 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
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
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                          dev.status === 'ACTIVE'
                            ? 'bg-white hover:bg-[#B91C1C] text-[#B91C1C] hover:text-white border-[#FECACA] hover:border-[#B91C1C]'
                            : 'bg-white hover:bg-[#166534] text-[#14532D] hover:text-white border-[#C7DEC9] hover:border-[#166534]'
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
      <div className="space-y-4">
        <div className="swiss-card rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5E3DC] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#141413]">Campus Leads Directory ({leads.length})</h2>
              <p className="text-xs text-[#6E6C66]">All contact details remain masked server-side even for Directors.</p>
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#6E6C66] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={leadSearch}
                onChange={(e) => setLeadSearch(e.target.value)}
                placeholder="Search student, city, course..."
                className="pl-9 pr-3.5 py-1.5 rounded-lg border border-[#E5E3DC] bg-white text-xs text-[#141413] w-60 focus:outline-none focus:border-[#166534]"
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
                <tr className="border-b border-[#E5E3DC] bg-[#FAF9F6] text-[11px] font-semibold text-[#6E6C66]">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Masked Contact</th>
                  <th className="py-3 px-4">Stage</th>
                  <th className="py-3 px-4">Counsellor</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEAE4] text-xs">
                {leads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-[#FAF9F6]">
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
                    <td className="py-3 px-4 text-[#141413]">{lead.assignedCounsellorName}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openInspect(lead.id)}
                        className="px-2.5 py-1.5 rounded-md border border-[#E5E3DC] bg-white hover:bg-[#166534] hover:border-[#166534] text-[#141413] hover:text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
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
              <span className="text-xs font-semibold text-[#6E6C66]">Student Dossier</span>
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
      </div>
    );
  }

  // === TAB: SECURITY & AUDIT ===
  if (activeTab === 'security') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-3 py-1.5 rounded-full bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] font-semibold">
              Blocked Exports: {posture.blockedExports ?? 0}
            </span>
            <span className="px-3 py-1.5 rounded-full bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] font-semibold">
              Off-Network Blocks: {posture.blockedNetworkAttempts ?? 0}
            </span>
            <span className="px-3 py-1.5 rounded-full bg-[#ECF5EE] text-[#14532D] border border-[#C7DEC9] font-semibold">
              Active Devices: {posture.activeDevices ?? 0} ({posture.revokedDevices ?? 0} revoked)
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleVerifyHashChain}
              disabled={verifyingChain}
              className="px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              {verifyingChain ? 'Verifying SHA-256...' : 'Verify SHA-256 Audit Chain'}
            </button>
            <button
              type="button"
              onClick={loadManagerConsole}
              className="p-2 rounded-lg border border-[#E5E3DC] bg-white hover:bg-[#F7F6F2] text-[#6E6C66] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {chainVerification && (
          <div
            className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
              chainVerification.valid
                ? 'swiss-vault text-[#14532D]'
                : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
            }`}
          >
            <div className="flex items-center gap-3 text-xs">
              {chainVerification.valid ? (
                <CheckCircle2 className="w-5 h-5 text-[#166534] shrink-0" />
              ) : (
                <XCircle className="w-5 h-5 text-[#B91C1C] shrink-0" />
              )}
              <div>
                <div className="font-bold">
                  {chainVerification.valid
                    ? `Audit Chain Verified — ${chainVerification.verifiedCount}/${chainVerification.totalEntries} immutable records intact`
                    : `Tampering detected at sequence #${chainVerification.brokenAtSeq}`}
                </div>
                <div className="font-mono text-[11px] mt-0.5 text-[#6E6C66]">
                  SQLite UPDATE/DELETE triggers active • Head SHA-256: {chainVerification.latestHash?.slice(0, 32)}...
                </div>
              </div>
            </div>
            <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-full bg-white border border-[#C7DEC9] text-[#14532D]">
              TAMPER-EVIDENT
            </span>
          </div>
        )}

        {/* Red-Flagged Security Incidents */}
        <div className="swiss-card rounded-xl border-[#FECACA] overflow-hidden">
          <div className="px-5 py-3.5 bg-[#FEF2F2] border-b border-[#FECACA] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#B91C1C]" />
              <h2 className="text-xs font-bold text-[#991B1B]">
                Red-Flagged Security Incidents ({redFlags.length})
              </h2>
            </div>
            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-white text-[#B91C1C] border border-[#FECACA]">
              CRITICAL
            </span>
          </div>
          <div className="divide-y divide-[#FECACA]/60 max-h-[300px] overflow-y-auto">
            {redFlags.length === 0 ? (
              <div className="p-6 text-xs text-[#6E6C66] text-center">
                No critical security alerts recorded.
              </div>
            ) : (
              redFlags.map((alert) => (
                <div key={alert.id} className="px-5 py-3 hover:bg-[#FEF2F2]/40 transition-colors">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-mono font-bold text-[#B91C1C]">{alert.action}</span>
                    <span className="text-[11px] font-mono text-[#6E6C66]">
                      {formatIstShortTime(alert.timestamp)}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-[#141413]">
                    <strong>{alert.userName}</strong> ({alert.role}) —{' '}
                    <span className="font-mono text-[11px] text-[#6E6C66]">{alert.endpoint}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-0.5 text-[11px] font-mono text-[#6E6C66]">
                    <span>IP: <strong className="text-[#B91C1C]">{alert.ipAddress}</strong></span>
                    <span>Device: <strong className="text-[#B91C1C]">{alert.deviceId}</strong></span>
                    <span>HTTP {alert.httpStatus}</span>
                    <span>{alert.id}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Immutable Audit Ledger */}
        <div className="swiss-card rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5E3DC] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#ECF5EE] border border-[#D2E0D6] text-[#166534] flex items-center justify-center">
                <Lock className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#141413]">
                  Immutable Audit Ledger ({auditEntries.length} / {auditData?.summary?.total ?? 0})
                </h2>
                <p className="text-[11px] text-[#6E6C66]">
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
                className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer border ${
                  !redFlagsOnly && severityFilter === ''
                    ? 'bg-[#166534] text-white border-[#166534]'
                    : 'bg-white text-[#6E6C66] border-[#E5E3DC] hover:text-[#141413]'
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
                className={`px-3 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1 cursor-pointer border ${
                  redFlagsOnly
                    ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                    : 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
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
                  className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer border ${
                    !redFlagsOnly && severityFilter === sev
                      ? 'bg-[#166534] text-white border-[#166534]'
                      : 'bg-white text-[#6E6C66] border-[#E5E3DC] hover:text-[#141413]'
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
                <tr className="border-b border-[#E5E3DC] bg-[#FAF9F6] text-[11px] font-semibold text-[#6E6C66]">
                  <th className="py-2.5 px-4">ID</th>
                  <th className="py-2.5 px-4">Timestamp</th>
                  <th className="py-2.5 px-4">Actor</th>
                  <th className="py-2.5 px-4">Device / IP</th>
                  <th className="py-2.5 px-4">Action</th>
                  <th className="py-2.5 px-4">Severity</th>
                  <th className="py-2.5 px-4">Hash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEAE4] text-xs">
                {auditEntries.map((entry) => (
                  <tr
                    key={entry.id}
                    className={
                      entry.severity === 'CRITICAL'
                        ? 'bg-[#FEF2F2]/40 hover:bg-[#FEF2F2]/70'
                        : 'hover:bg-[#FAF9F6]'
                    }
                  >
                    <td className="py-2.5 px-4 font-mono font-semibold text-[#141413] whitespace-nowrap">
                      {entry.id}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-[#6E6C66] whitespace-nowrap">
                      {formatIstShortTime(entry.timestamp)}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-semibold text-[#141413]">{entry.userName}</div>
                      <div className="text-[10px] text-[#6E6C66]">{entry.role}</div>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] whitespace-nowrap">
                      <div className={entry.severity === 'CRITICAL' ? 'text-[#B91C1C] font-semibold' : 'text-[#141413]'}>
                        {entry.deviceId}
                      </div>
                      <div className="text-[#6E6C66]">{entry.ipAddress}</div>
                    </td>
                    <td className="py-2.5 px-4">
                      <div
                        className={`font-mono font-semibold text-[11px] ${
                          entry.severity === 'CRITICAL' ? 'text-[#B91C1C]' : 'text-[#141413]'
                        }`}
                      >
                        {entry.action}
                      </div>
                      <div className="text-[10px] font-mono text-[#6E6C66]">
                        {entry.endpoint} • {entry.httpStatus}
                      </div>
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full border ${
                          entry.severity === 'CRITICAL'
                            ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                            : 'bg-[#F4F3EE] text-[#6E6C66] border-[#E5E3DC]'
                        }`}
                      >
                        {entry.severity}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[10px] text-[#6E6C66]" title={entry.entryHash}>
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

  // === DEFAULT TAB: SWISS EXECUTIVE OVERVIEW ===
  const totalBlocked = (posture.blockedExports || 0) + (posture.blockedNetworkAttempts || 0);
  const totalDevices = Math.max(
    1,
    devSummary.totalDevices || (posture.activeDevices || 0) + (posture.revokedDevices || 0)
  );
  const activeDevicePct = Math.round(
    ((devSummary.activeDevices ?? posture.activeDevices ?? 0) / totalDevices) * 100
  );

  return (
    <div className="space-y-4">
      {/* Unified Swiss 4-Column Executive KPI Ledger */}
      <div className="swiss-card rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E5E3DC]">
        <div className="px-5 py-4">
          <div className="flex items-center justify-between">
            <span className="text-2xl font-extrabold font-mono text-[#141413]">
              {kpis.totalLeads ?? '—'}
            </span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F4F3EE] text-[#6E6C66] border border-[#E5E3DC]">
              {kpis.unassignedCount ?? 0} Queue
            </span>
          </div>
          <div className="text-xs text-[#6E6C66] mt-1.5">Total Admissions Pipeline</div>
        </div>

        <div className="px-5 py-4">
          <div className="flex items-center justify-between">
            <span className="text-2xl font-extrabold font-mono text-[#14532D]">
              {kpis.enrolledCount ?? 0}
            </span>
            <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-[#ECF5EE] text-[#14532D] border border-[#C7DEC9]">
              {kpis.overallConversionPct ?? 0}% Conv
            </span>
          </div>
          <div className="text-xs text-[#6E6C66] mt-1.5">Enrolled (2027-28 Intake)</div>
        </div>

        <div className="px-5 py-4">
          <div className="flex items-center justify-between">
            <span className="text-2xl font-extrabold font-mono text-[#141413]">
              {kpis.totalPiiTokensRedacted ?? 0}
            </span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#ECF5EE] text-[#14532D] border border-[#C7DEC9]">
              0 Ext AI
            </span>
          </div>
          <div className="text-xs text-[#6E6C66] mt-1.5">PII Tokens Scrubbed Locally</div>
        </div>

        <div className="px-5 py-4">
          <div className="flex items-center justify-between">
            <span className="text-2xl font-extrabold font-mono text-[#B91C1C]">{totalBlocked}</span>
            <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]">
              HTTP 403
            </span>
          </div>
          <div className="text-xs text-[#6E6C66] mt-1.5">
            Blocked Threats ({posture.blockedExports ?? 0} exports • {posture.blockedNetworkAttempts ?? 0} perimeter)
          </div>
        </div>
      </div>

      {/* Charts Grid: Alpine Pine Tonal Conversion Funnel + 7-Channel Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 swiss-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#E5E3DC]">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#166534]" />
              <h2 className="text-sm font-bold text-[#141413]">Admissions Conversion Funnel</h2>
            </div>
            <span className="text-[11px] font-mono text-[#6E6C66]">Cumulative Stage Reach</span>
          </div>
          <VisualConversionFunnel funnel={funnel} />
        </div>

        <div className="lg:col-span-5 swiss-card rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#E5E3DC]">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#166534]" />
              <h2 className="text-sm font-bold text-[#141413]">7-Channel Activity Mix</h2>
            </div>
            <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-[#ECF5EE] text-[#14532D] border border-[#C7DEC9]">
              Redacted • Local
            </span>
          </div>
          <ChannelDonutChart channelCounts={channelCounts} />
        </div>
      </div>

      {/* Bottom Row: Counsellor Scorecard + Light Alpine DPDP Gauge & Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 swiss-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-3 pb-3 border-b border-[#E5E3DC]">
            <h2 className="text-sm font-bold text-[#141413]">Counsellor Performance &amp; SLA Health</h2>
            <span className="text-[11px] font-mono text-[#6E6C66]">4h 1st-resp • 48h follow-up</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E5E3DC] text-[11px] font-semibold text-[#6E6C66]">
                  <th className="py-2 pr-3">Counsellor</th>
                  <th className="py-2 px-2 text-right">Assigned</th>
                  <th className="py-2 px-2 text-right">Visits</th>
                  <th className="py-2 px-2 text-right">Enrolled</th>
                  <th className="py-2 px-2 text-right">Conv %</th>
                  <th className="py-2 pl-3 text-right">SLA Compliance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEAE4]">
                {counsellorPerf.map((c) => (
                  <tr key={c.id} className="hover:bg-[#FAF9F6]">
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-md bg-[#F4F3EE] border border-[#E5E3DC] text-[#141413] text-[11px] font-bold flex items-center justify-center shrink-0">
                          {getInitials(c.name)}
                        </div>
                        <div>
                          <div className="font-bold text-[#141413]">{c.name}</div>
                          <div className="text-[10px] font-mono text-[#6E6C66]">{c.employeeCode}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-2 text-right font-mono">{c.assigned}</td>
                    <td className="py-3 px-2 text-right font-mono">{c.visits}</td>
                    <td className="py-3 px-2 text-right font-mono font-bold text-[#14532D]">
                      {c.enrolled}
                    </td>
                    <td className="py-3 px-2 text-right font-mono">{c.conversionPct}%</td>
                    <td className="py-3 pl-3">
                      <div className="flex items-center justify-end gap-2">
                        <div className="w-20 h-1.5 rounded-full bg-[#ECEAE4] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              c.slaCompliancePct < 80 ? 'bg-[#B91C1C]' : 'bg-[#166534]'
                            }`}
                            style={{ width: `${c.slaCompliancePct}%` }}
                          />
                        </div>
                        <span
                          className={`font-mono font-bold w-9 text-right ${
                            c.slaCompliancePct < 80 ? 'text-[#B91C1C]' : 'text-[#14532D]'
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

        <div className="lg:col-span-5 space-y-4">
          {/* Light Alpine Vault DPDP & Fleet Health Card */}
          <div className="rounded-xl swiss-vault p-4 flex items-center justify-between gap-4">
            <div className="space-y-2 flex-1 min-w-0">
              <div className="text-[10px] font-mono uppercase tracking-wider font-bold text-[#166534]">
                DPDP &amp; Workstation Posture
              </div>
              <div className="text-sm font-bold text-[#141413]">
                {devSummary.activeDevices ?? posture.activeDevices ?? 0} Active Workstations
              </div>
              <div className="text-[11px] text-[#6E6C66]">
                {devSummary.activeSessionsCount ?? 0} live session(s) • {activeDevicePct}% fleet trusted
              </div>
              <div className="h-1.5 rounded-full bg-[#D2E0D6] overflow-hidden">
                <div
                  className="h-full bg-[#166534] rounded-full"
                  style={{ width: `${activeDevicePct}%` }}
                />
              </div>
            </div>
            <div className="text-center">
              <CircularGauge value={kpis.dpdpConsentPct ?? 100} size={68} strokeWidth={6} />
              <div className="text-[10px] font-mono text-[#6E6C66] mt-1">DPDP s.6</div>
            </div>
          </div>

          {/* Latest Security Incidents */}
          <div className="swiss-card rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-bold text-[#141413] flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-[#B91C1C]" />
                Latest Critical Alerts
              </h2>
              <span className="text-[10px] font-mono font-bold text-[#B91C1C]">
                {redFlags.length} total
              </span>
            </div>
            <div className="space-y-2">
              {redFlags.slice(0, 3).map((alert) => (
                <div
                  key={alert.id}
                  className="rounded-lg bg-[#FEF2F2]/60 border border-[#FECACA] p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-[#B91C1C] text-[11px]">
                      {alert.action}
                    </span>
                    <span className="text-[10px] font-mono text-[#6E6C66]">
                      {formatIstShortTime(alert.timestamp)}
                    </span>
                  </div>
                  <div className="text-[#141413] mt-0.5 flex items-center justify-between gap-2 text-[11px]">
                    <span className="truncate">{alert.userName}</span>
                    <span className="font-mono text-[#6E6C66] shrink-0">{alert.ipAddress}</span>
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
