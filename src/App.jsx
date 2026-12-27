import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ShieldAlert, CheckCircle2, Info, X, UserPlus, Radio } from 'lucide-react';
import { createApiClient } from './api/client';
import { getOrCreateBrowserDeviceToken } from './utils/deviceIdentity';
import LoginView from './components/LoginView';
import AppSidebar from './components/AppSidebar';
import AppHeader from './components/AppHeader';
import SecurityLabDrawer from './components/SecurityLabDrawer';
import SecurityWatermark from './components/SecurityWatermark';
import AccessBlockedView from './components/AccessBlockedView';
import CounsellorView from './components/CounsellorView';
import TeamLeadView from './components/TeamLeadView';
import ManagerView from './components/ManagerView';
import ActionProxyModal from './components/ActionProxyModal';
import SimulateEventDrawer from './components/SimulateEventDrawer';

const SESSION_STORAGE_KEY = 'educrm_session_token';

function defaultTabForRole(role) {
  if (role === 'TEAM_LEAD') return 'queue';
  if (role === 'MANAGER') return 'overview';
  return 'leads';
}

function getPageMeta(role, tab, user) {
  if (role === 'COUNSELLOR') {
    if (tab === 'pipeline') {
      return { title: 'Pipeline Board', subtitle: 'Track and advance your assigned applicants across stages' };
    }
    if (tab === 'followups') {
      return { title: 'Follow-ups & Reminders', subtitle: 'Stay on top of scheduled callbacks and next steps' };
    }
    return {
      title: 'My Leads',
      subtitle: `${user?.department || 'Admissions Desk'} • Masked contacts with one-click Call & WhatsApp`,
    };
  }
  if (role === 'TEAM_LEAD') {
    if (tab === 'followups') {
      return { title: 'Campus Follow-ups', subtitle: 'All scheduled counsellor follow-up reminders across campus' };
    }
    if (tab === 'workload') {
      return { title: 'Workload & SLA Health', subtitle: 'Monitor counsellor capacity, round-robin order, and SLA status' };
    }
    return {
      title: 'Campus Queue & Allocation',
      subtitle: 'Assign incoming applicants, enforce DPDP consent, and resolve overdue SLAs',
    };
  }
  if (tab === 'devices') {
    return {
      title: 'Devices & Live Sessions',
      subtitle: 'Monitor registered laptops/browsers, track active logins, and revoke access instantly',
    };
  }
  if (tab === 'security') {
    return {
      title: 'Security & Audit Governance',
      subtitle: 'Red-flagged exfiltration alerts and SHA-256 tamper-evident audit ledger',
    };
  }
  if (tab === 'all-leads') {
    return {
      title: 'All Campus Leads',
      subtitle: 'Masked institutional lead directory with full dossier inspection',
    };
  }
  return {
    title: 'Executive Overview',
    subtitle: 'Admissions conversion funnel, counsellor performance, and DPDP posture',
  };
}

export default function App() {
  const [browserDeviceToken, setBrowserDeviceToken] = useState(() =>
    getOrCreateBrowserDeviceToken()
  );
  const [sessionToken, setSessionToken] = useState(() => sessionStorage.getItem(SESSION_STORAGE_KEY) || '');
  const [authChecking, setAuthChecking] = useState(Boolean(sessionStorage.getItem(SESSION_STORAGE_KEY)));
  const [activeUser, setActiveUser] = useState(null);
  const [observedIp, setObservedIp] = useState('');
  const [demoContext, setDemoContext] = useState(null);
  const [networkMode, setNetworkMode] = useState('OFFICE'); // 'OFFICE' | 'OFF_NETWORK'
  const [blockedPayload, setBlockedPayload] = useState(null);
  const [activeTab, setActiveTab] = useState('leads');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [securityLabOpen, setSecurityLabOpen] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [badges, setBadges] = useState({});
  const [captureModalTrigger, setCaptureModalTrigger] = useState(0);

  // Action-Only Proxy modal
  const [proxyTemplates, setProxyTemplates] = useState({});
  const [proxyModal, setProxyModal] = useState({ open: false, lead: null, channel: null });

  // Unified Omnichannel Event Simulator drawer
  const [simDrawerOpen, setSimDrawerOpen] = useState(false);
  const [simLeadsIndex, setSimLeadsIndex] = useState([]);
  const [simDefaultLeadId, setSimDefaultLeadId] = useState('');

  // Clean toast notification
  const [toast, setToast] = useState(null);
  const [exportBusy, setExportBusy] = useState(false);

  const activeIp =
    networkMode === 'OFFICE'
      ? observedIp || activeUser?.defaultOfficeIp || '127.0.0.1'
      : '49.36.142.88';

  const activeDeviceToken =
    networkMode === 'OFFICE'
      ? browserDeviceToken
      : 'DEV-UNKNOWN-EXT';

  const sessionRef = useRef({
    token: sessionToken,
    networkMode,
    deviceToken: activeDeviceToken,
  });
  sessionRef.current = {
    token: sessionToken,
    networkMode,
    deviceToken: activeDeviceToken,
  };

  const handleUnauthorized = useCallback(() => {
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    setSessionToken('');
    setActiveUser(null);
    setBlockedPayload(null);
  }, []);

  const api = useMemo(
    () =>
      createApiClient(
        () => ({
          ...(sessionRef.current.token ? { Authorization: `Bearer ${sessionRef.current.token}` } : {}),
          ...(sessionRef.current.networkMode === 'OFF_NETWORK'
            ? { 'X-Simulated-IP': '49.36.142.88' }
            : {}),
          'X-Device-Token': sessionRef.current.deviceToken,
        }),
        handleUnauthorized
      ),
    [handleUnauthorized]
  );

  const notify = useCallback((type, message, detail = '') => {
    setToast({ type, message, detail, id: Date.now() });
  }, []);

  // Auto-dismiss non-security toasts after 5 seconds
  useEffect(() => {
    if (!toast) return;
    const ms = toast.type === 'security' || toast.type === 'error' ? 7500 : 4500;
    const timer = setTimeout(() => setToast(null), ms);
    return () => clearTimeout(timer);
  }, [toast?.id]);

  // Load non-sensitive demo metadata
  useEffect(() => {
    api
      .getDemoContext()
      .then((ctx) => setDemoContext(ctx))
      .catch(() => {});
  }, [api]);

  // Restore existing Bearer session on page load
  useEffect(() => {
    if (!sessionToken) {
      setAuthChecking(false);
      return;
    }
    api
      .getMe()
      .then((res) => {
        if (res?.authenticated && res?.user) {
          setActiveUser(res.user);
          if (res.observedIp) setObservedIp(res.observedIp);
          setActiveTab(defaultTabForRole(res.user.role));
        } else {
          sessionStorage.removeItem(SESSION_STORAGE_KEY);
          setSessionToken('');
          setActiveUser(null);
        }
      })
      .catch((err) => {
        if (err.name === 'PerimeterBlockedError') {
          setBlockedPayload(err.payload);
        } else {
          sessionStorage.removeItem(SESSION_STORAGE_KEY);
          setSessionToken('');
          setActiveUser(null);
        }
      })
      .finally(() => setAuthChecking(false));
  }, []);

  // Load proxy templates & sidebar reminder counts when signed in on Office Network
  useEffect(() => {
    if (!activeUser || !sessionToken || networkMode !== 'OFFICE') return;

    api
      .getProxyTemplates()
      .then((res) => setProxyTemplates(res.templates || {}))
      .catch(() => {});

    api
      .getUpcomingReminders(false)
      .then((res) => {
        setBadges((prev) => ({
          ...prev,
          pendingFollowUps: res.pendingCount || 0,
          overdueFollowUps: res.overdueCount || 0,
        }));
      })
      .catch(() => {});
  }, [api, activeUser?.id, sessionToken, networkMode, refreshNonce]);

  const handleBadgesUpdate = useCallback((partial) => {
    setBadges((prev) => ({ ...prev, ...partial }));
  }, []);

  const handleLoginSuccess = (res) => {
    const token = res.token;
    const user = res.user;
    const verifiedDeviceToken = res.activeDevice?.deviceToken || browserDeviceToken;
    sessionStorage.setItem(SESSION_STORAGE_KEY, token);
    sessionRef.current = {
      token,
      networkMode: 'OFFICE',
      deviceToken: verifiedDeviceToken,
    };
    setSessionToken(token);
    setActiveUser(user);
    if (res.observedIp) setObservedIp(res.observedIp);
    setNetworkMode('OFFICE');
    setBlockedPayload(null);
    setActiveTab(defaultTabForRole(user.role));
    setBadges({});
    setRefreshNonce((n) => n + 1);
    notify(
      'success',
      `Welcome back, ${user.name}.`,
      `Signed in on ${res.activeDevice?.assetTag || verifiedDeviceToken} • Zero-Leak Shield active`
    );
  };

  const handleLogout = async () => {
    await api.logout();
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    sessionRef.current = {
      token: '',
      networkMode: 'OFFICE',
      deviceToken: browserDeviceToken,
    };
    setSessionToken('');
    setActiveUser(null);
    setBlockedPayload(null);
    setNetworkMode('OFFICE');
    setBadges({});
    notify('info', 'Signed out cleanly. Session revoked on server.');
  };

  const handleSwitchDemoAccount = async (member) => {
    try {
      const res = await api.login(
        { email: member.email, password: 'EduCRM@2027' },
        {
          'X-Device-Token': browserDeviceToken,
        }
      );
      handleLoginSuccess(res);
    } catch (err) {
      if (err.name === 'PerimeterBlockedError') setBlockedPayload(err.payload);
      else notify('error', err.message || 'Could not switch session');
    }
  };

  const handleToggleNetworkMode = async (mode) => {
    setNetworkMode(mode);
    sessionRef.current = {
      token: sessionToken,
      networkMode: mode,
      deviceToken: mode === 'OFFICE' ? browserDeviceToken : 'DEV-UNKNOWN-EXT',
    };

    if (mode === 'OFFICE') {
      setBlockedPayload(null);
      setRefreshNonce((n) => n + 1);
      notify('success', 'Verified Office Network restored.');
    } else if (activeUser && sessionToken) {
      try {
        await api.getLeads();
      } catch (err) {
        if (err.name === 'PerimeterBlockedError') {
          setBlockedPayload(err.payload);
        }
      }
    }
  };

  const handleReturnFromBlocked = () => {
    if (!activeUser) {
      setBlockedPayload(null);
      return;
    }
    if (
      blockedPayload?.code === 'BLOCKED_UNREGISTERED_DEVICE' ||
      blockedPayload?.code === 'BLOCKED_REVOKED_DEVICE'
    ) {
      handleLogout();
      return;
    }
    handleToggleNetworkMode('OFFICE');
  };

  const handleReturnAndViewManagerAudit = async () => {
    const manager = demoContext?.staff?.find((s) => s.role === 'MANAGER');
    setNetworkMode('OFFICE');
    setBlockedPayload(null);
    if (manager && activeUser?.role !== 'MANAGER') {
      await handleSwitchDemoAccount(manager);
      setActiveTab('security');
    } else {
      setActiveTab('security');
      setRefreshNonce((n) => n + 1);
    }
    notify('info', 'Showing newly recorded CRITICAL off-network incident in Security & Audit.');
  };

  const handleAttemptExport = async (format) => {
    setExportBusy(true);
    try {
      const { status, data } = await api.attemptBlockedExport(format);
      if (status === 403) {
        notify(
          'security',
          data.title || `Bulk ${format.toUpperCase()} Export Blocked (HTTP 403)`,
          `Zero-Leak Policy enforced • Audit ID: ${data.auditId}`
        );
        setRefreshNonce((n) => n + 1);
      }
    } catch (err) {
      if (err.name === 'PerimeterBlockedError') setBlockedPayload(err.payload);
      else notify('error', err.message || 'Export check failed');
    } finally {
      setExportBusy(false);
    }
  };

  const handleCopyBlocked = useCallback(
    (leadId) => {
      notify(
        'security',
        'Copying student contact info is blocked',
        'Anti-exfiltration protection is active and this attempt was logged.'
      );
      api.logClientEvent({
        action: 'COPY_ATTEMPT_BLOCKED',
        targetLeadId: leadId || null,
        field: 'MASKED_STUDENT_SURFACE',
      });
    },
    [api, notify]
  );

  const handleOpenSimulateDrawer = async (preferredLeadId = '') => {
    try {
      const res = await api.getGatewayLeadsIndex();
      setSimLeadsIndex(res.leads || []);
      setSimDefaultLeadId(preferredLeadId || res.leads?.[0]?.id || '');
      setSimDrawerOpen(true);
    } catch (err) {
      if (err.name === 'PerimeterBlockedError') setBlockedPayload(err.payload);
      else notify('error', err.message || 'Failed to open event simulator');
    }
  };

  const handleDispatchProxy = async (payload) => {
    const res = await api.dispatchProxyAction(payload);
    setRefreshNonce((n) => n + 1);
    return res;
  };

  const handleIngestEvent = async (payload) => {
    const res = await api.ingestGatewayEvent(payload);
    setRefreshNonce((n) => n + 1);
    return res;
  };

  // 1. Checking existing session
  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <div className="text-center">
          <div className="w-7 h-7 border-2 border-slate-200 border-t-slate-900 rounded-full animate-spin mx-auto" />
          <p className="text-xs text-slate-500 mt-3">Verifying EduCRM campus session...</p>
        </div>
      </div>
    );
  }

  // 2. Genuine HTTP 403 Perimeter Block View
  if (blockedPayload) {
    return (
      <AccessBlockedView
        blockPayload={blockedPayload}
        isAuthenticated={Boolean(activeUser)}
        onReturnToOffice={handleReturnFromBlocked}
        onViewInManagerAudit={
          blockedPayload?.code === 'BLOCKED_UNREGISTERED_DEVICE' ||
          blockedPayload?.code === 'BLOCKED_REVOKED_DEVICE'
            ? null
            : handleReturnAndViewManagerAudit
        }
      />
    );
  }

  // 3. 100% Production Gmail + Password Login & Workstation Enrollment Screen
  if (!activeUser || !sessionToken) {
    return (
      <LoginView
        api={api}
        browserDeviceToken={browserDeviceToken}
        onDeviceTokenUpdated={setBrowserDeviceToken}
        onLoginSuccess={handleLoginSuccess}
        onPerimeterBlocked={setBlockedPayload}
      />
    );
  }

  const pageMeta = getPageMeta(activeUser.role, activeTab, activeUser);
  const staff = demoContext?.staff || [];

  const headerRightSlot =
    activeUser.role === 'TEAM_LEAD' ? (
      <button
        type="button"
        onClick={() => {
          setActiveTab('queue');
          setCaptureModalTrigger((n) => n + 1);
        }}
        className="px-3.5 py-1.5 rounded-full bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
      >
        <UserPlus className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Add Student</span>
      </button>
    ) : (
      <button
        type="button"
        onClick={() => handleOpenSimulateDrawer('')}
        className="px-3.5 py-1.5 rounded-full bg-white hover:bg-teal-50 text-stone-700 hover:text-teal-800 border border-[#E2DFD7] hover:border-teal-300 text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
      >
        <Radio className="w-3.5 h-3.5 text-teal-600" />
        <span className="hidden sm:inline">Simulate Event</span>
      </button>
    );

  return (
    <div className="min-h-screen bg-[#F6F5F1] text-[#0C111D] flex relative">
      {/* Subtle Repeating Security Watermark */}
      <SecurityWatermark
        user={activeUser}
        ip={activeIp}
        deviceToken={activeDeviceToken}
      />

      {/* Left Sidebar Navigation */}
      <AppSidebar
        user={activeUser}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        badges={badges}
        networkMode={networkMode}
        onOpenSecurityLab={() => setSecurityLabOpen(true)}
        onLogout={handleLogout}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      {/* Right Main Column */}
      <div className="flex-1 min-w-0 flex flex-col relative z-10">
        <AppHeader
          title={pageMeta.title}
          subtitle={pageMeta.subtitle}
          networkMode={networkMode}
          onOpenSecurityLab={() => setSecurityLabOpen(true)}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          rightSlot={headerRightSlot}
        />

        <main className="flex-1 px-4 sm:px-6 py-6 max-w-[1440px] w-full mx-auto">
          {activeUser.role === 'COUNSELLOR' && (
            <CounsellorView
              api={api}
              activeUser={activeUser}
              activeTab={activeTab}
              onSelectTab={setActiveTab}
              refreshNonce={refreshNonce}
              onPerimeterBlocked={setBlockedPayload}
              onTriggerProxy={(lead, channel) => setProxyModal({ open: true, lead, channel })}
              onOpenSimulateForLead={(id) => handleOpenSimulateDrawer(id)}
              onCopyBlocked={handleCopyBlocked}
              onNotify={notify}
              onBadgesUpdate={handleBadgesUpdate}
              onRefreshAll={() => setRefreshNonce((n) => n + 1)}
            />
          )}

          {activeUser.role === 'TEAM_LEAD' && (
            <TeamLeadView
              api={api}
              activeTab={activeTab}
              onSelectTab={setActiveTab}
              refreshNonce={refreshNonce}
              onPerimeterBlocked={setBlockedPayload}
              onTriggerProxy={(lead, channel) => setProxyModal({ open: true, lead, channel })}
              onOpenSimulateForLead={(id) => handleOpenSimulateDrawer(id)}
              onCopyBlocked={handleCopyBlocked}
              onNotify={notify}
              onBadgesUpdate={handleBadgesUpdate}
              captureModalTrigger={captureModalTrigger}
            />
          )}

          {activeUser.role === 'MANAGER' && (
            <ManagerView
              api={api}
              activeTab={activeTab}
              refreshNonce={refreshNonce}
              onPerimeterBlocked={setBlockedPayload}
              onTriggerProxy={(lead, channel) => setProxyModal({ open: true, lead, channel })}
              onOpenSimulateForLead={(id) => handleOpenSimulateDrawer(id)}
              onCopyBlocked={handleCopyBlocked}
              onNotify={notify}
              onBadgesUpdate={handleBadgesUpdate}
              onRefreshAll={() => setRefreshNonce((n) => n + 1)}
            />
          )}
        </main>
      </div>

      {/* Clean Floating Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md w-[calc(100%-2.5rem)]">
          <div
            className={`rounded-2xl border shadow-lg px-4 py-3 flex items-start justify-between gap-3 text-xs backdrop-blur-md ${
              toast.type === 'security' || toast.type === 'error'
                ? 'bg-rose-950/95 border-rose-800 text-white'
                : toast.type === 'success'
                  ? 'bg-slate-900/95 border-slate-700 text-white'
                  : 'bg-white/95 border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {toast.type === 'security' || toast.type === 'error' ? (
                <ShieldAlert className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />
              ) : toast.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
              ) : (
                <Info className="w-4 h-4 text-blue-500 mt-0.5 shrink-0" />
              )}
              <div>
                <div className="font-semibold">{toast.message}</div>
                {toast.detail && (
                  <div className="mt-0.5 text-[11px] opacity-80">{toast.detail}</div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="opacity-60 hover:opacity-100 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Slide-Out Security & Demo Lab Drawer */}
      <SecurityLabDrawer
        open={securityLabOpen}
        onClose={() => setSecurityLabOpen(false)}
        activeUser={activeUser}
        staff={staff}
        networkMode={networkMode}
        activeIp={activeIp}
        activeDeviceToken={activeDeviceToken}
        onToggleNetworkMode={handleToggleNetworkMode}
        onAttemptExport={handleAttemptExport}
        exportBusy={exportBusy}
        onOpenSimulateDrawer={() => handleOpenSimulateDrawer('')}
        onSwitchDemoAccount={handleSwitchDemoAccount}
        onLogout={handleLogout}
        isBlocked={Boolean(blockedPayload)}
      />

      {/* Action-Only Proxy Modal */}
      <ActionProxyModal
        open={proxyModal.open}
        lead={proxyModal.lead}
        channel={proxyModal.channel}
        templates={proxyTemplates}
        onClose={() => setProxyModal({ open: false, lead: null, channel: null })}
        onDispatch={handleDispatchProxy}
      />

      {/* Unified Omnichannel Gateway Event Simulator Drawer */}
      <SimulateEventDrawer
        open={simDrawerOpen}
        leadsIndex={simLeadsIndex}
        defaultLeadId={simDefaultLeadId}
        onClose={() => setSimDrawerOpen(false)}
        onIngest={handleIngestEvent}
      />
    </div>
  );
}
