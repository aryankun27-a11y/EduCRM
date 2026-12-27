import React, { useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Laptop,
  KeyRound,
  Cpu,
  Fingerprint,
  PhoneForwarded,
} from 'lucide-react';
import {
  detectBrowserMetadata,
  setBrowserDeviceToken,
} from '../utils/deviceIdentity';

const PREVIEW_SCENARIOS = [
  {
    channel: 'WhatsApp Inbound',
    rawLabel: 'Raw Applicant Payload (Server Vault Only)',
    rawText: 'Call +91 98451 29310 or email aarav.sharma2027@gmail.com',
    maskedText: 'Call [REDACTED-PHONE] or email [REDACTED-EMAIL]',
    tag: 'SCHOLARSHIP_INQUIRY',
    auditHash: '9f84a2c1...e71b',
  },
  {
    channel: 'Voice Proxy Bridge',
    rawLabel: 'Outbound Call Dispatch (In-Memory Only)',
    rawText: 'Dialing +91 97390 44218 via Campus SIP Relay',
    maskedText: 'Connected → +91 ••••• ••218 (Proxy: SIP-BRG-49210)',
    tag: 'OFFER_ACCEPTANCE',
    auditHash: '3d19b8e4...c902',
  },
  {
    channel: 'Counsellor Note Guard',
    rawLabel: 'Accidental Aadhaar / Mobile Typed in Note',
    rawText: 'Verified Aadhaar 4512 8890 1234, father 9845011842',
    maskedText: 'Verified [REDACTED-AADHAAR], father [REDACTED-PHONE]',
    tag: 'DOCUMENT_SUBMISSION',
    auditHash: '7a60f10d...b44e',
  },
];

function LiveZeroLeakHeroWidget() {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setIdx((prev) => (prev + 1) % PREVIEW_SCENARIOS.length);
    }, 3800);
    return () => clearInterval(timer);
  }, []);

  const scene = PREVIEW_SCENARIOS[idx];

  return (
    <div className="mt-8 rounded-2xl bg-[#11192B]/90 border border-white/10 p-5 shadow-2xl backdrop-blur-md relative overflow-hidden">
      {/* Subtle animated horizontal security scan beam */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 h-[2px] w-1/2 bg-gradient-to-r from-transparent via-emerald-400 to-transparent animate-scan-beam"
      />

      {/* Header bar */}
      <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-white/10">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 animate-pulse-ring" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400" />
          </span>
          <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-emerald-300">
            Zero-Leak Vault Engine • Live
          </span>
        </div>
        <div className="flex items-center gap-1">
          {PREVIEW_SCENARIOS.map((s, i) => (
            <button
              key={s.channel}
              type="button"
              onClick={() => setIdx(i)}
              aria-label={`Preview ${s.channel}`}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                i === idx ? 'w-5 bg-emerald-400' : 'w-1.5 bg-white/20 hover:bg-white/40'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Intercepted vs Browser Output */}
      <div className="mt-4 space-y-3">
        <div className="rounded-xl bg-rose-950/35 border border-rose-400/20 p-3">
          <div className="flex items-center justify-between text-[10px] font-mono text-rose-300/90">
            <span>{scene.rawLabel}</span>
            <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-200">LOCKED ON SERVER</span>
          </div>
          <div className="mt-1.5 font-mono text-xs text-rose-100/80 line-through decoration-rose-400/60">
            {scene.rawText}
          </div>
        </div>

        {/* Filter Pipeline Connector */}
        <div className="flex items-center justify-between px-2 text-[10px] font-mono text-slate-400">
          <span className="inline-flex items-center gap-1 text-emerald-300">
            <Cpu className="w-3 h-3" /> Redacted • Local (0 ext AI)
          </span>
          <span className="inline-flex items-center gap-1 text-slate-300">
            <Fingerprint className="w-3 h-3 text-teal-400" /> SHA-256: {scene.auditHash}
          </span>
        </div>

        <div className="rounded-xl bg-emerald-950/35 border border-emerald-400/25 p-3">
          <div className="flex items-center justify-between text-[10px] font-mono text-emerald-300">
            <span>What Reaches Counsellor Browser ({scene.channel})</span>
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-200">0 RAW PII</span>
          </div>
          <div className="mt-1.5 font-mono text-xs text-white font-medium">
            {scene.maskedText}
          </div>
        </div>
      </div>

      {/* Micro telemetry row */}
      <div className="mt-4 pt-3 border-t border-white/10 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-white/[0.04] py-1.5 px-2">
          <div className="text-[10px] text-slate-400">Raw Client PII</div>
          <div className="text-xs font-mono font-bold text-emerald-300 mt-0.5">0 Bytes</div>
        </div>
        <div className="rounded-lg bg-white/[0.04] py-1.5 px-2">
          <div className="text-[10px] text-slate-400">Bulk Exports</div>
          <div className="text-xs font-mono font-bold text-rose-300 mt-0.5">HTTP 403</div>
        </div>
        <div className="rounded-lg bg-white/[0.04] py-1.5 px-2">
          <div className="text-[10px] text-slate-400">DPDP Max Risk</div>
          <div className="text-xs font-mono font-bold text-amber-300 mt-0.5">₹250 Cr Guard</div>
        </div>
      </div>
    </div>
  );
}

export default function LoginView({
  api,
  browserDeviceToken,
  onDeviceTokenUpdated,
  onLoginSuccess,
  onPerimeterBlocked,
}) {
  const meta = useMemo(() => detectBrowserMetadata(), []);

  const [mode, setMode] = useState('LOGIN'); // 'LOGIN' | 'ENROLL'
  const [deviceStatus, setDeviceStatus] = useState({
    loading: true,
    registered: false,
    status: 'UNREGISTERED',
    device: null,
    observedIp: '127.0.0.1',
  });

  // Login form
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Device Registration form
  const [deviceName, setDeviceName] = useState(meta.defaultDeviceName);
  const [campusZone, setCampusZone] = useState('Admissions Cell • Verified Workstation');
  const [enrollmentCode, setEnrollmentCode] = useState('');
  const [enrolling, setEnrolling] = useState(false);
  const [enrollSuccess, setEnrollSuccess] = useState('');

  const refreshDeviceStatus = async (tokenToCheck = browserDeviceToken) => {
    try {
      const res = await api.getDeviceStatus({
        'X-Device-Token': tokenToCheck,
      });
      setDeviceStatus({
        loading: false,
        registered: Boolean(res.registered),
        status: res.status || 'UNREGISTERED',
        device: res.device || null,
        observedIp: res.observedIp || '127.0.0.1',
      });
    } catch {
      setDeviceStatus((prev) => ({ ...prev, loading: false }));
    }
  };

  useEffect(() => {
    refreshDeviceStatus(browserDeviceToken);
  }, [browserDeviceToken]);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Please enter your authorized Gmail address and password.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await api.login(
        { email: email.trim(), password },
        { 'X-Device-Token': browserDeviceToken }
      );
      onLoginSuccess(res);
    } catch (err) {
      if (err.name === 'PerimeterBlockedError') {
        onPerimeterBlocked(err.payload);
      } else {
        setError(err.message || 'Invalid Gmail address or password.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleEnrollSubmit = async (e) => {
    e.preventDefault();
    if (!enrollmentCode.trim()) {
      setError('Please enter your institutional Campus Enrollment Code.');
      return;
    }
    setEnrolling(true);
    setError('');
    setEnrollSuccess('');
    try {
      const res = await api.enrollDevice({
        deviceToken: browserDeviceToken,
        deviceName: deviceName.trim() || meta.defaultDeviceName,
        campusZone: campusZone.trim() || 'Admissions Workstation',
        enrollmentCode: enrollmentCode.trim(),
        browserInfo: meta.browserSummary,
        screenInfo: meta.screenInfo,
      });
      const enrolledToken = res.device?.deviceToken || browserDeviceToken;
      setBrowserDeviceToken(enrolledToken);
      onDeviceTokenUpdated?.(enrolledToken);
      setEnrollmentCode('');
      setEnrollSuccess(
        `Device "${res.device?.assetTag}" (${enrolledToken}) is registered and monitored. Sign in with your Gmail account.`
      );
      await refreshDeviceStatus(enrolledToken);
      setMode('LOGIN');
    } catch (err) {
      setError(err.message || 'Device enrollment failed.');
    } finally {
      setEnrolling(false);
    }
  };

  const isRevoked = deviceStatus.status === 'REVOKED';
  const isRegistered = deviceStatus.registered;

  return (
    <div className="min-h-screen bg-[#F6F5F1] flex flex-col lg:flex-row">
      {/* Left Deep Obsidian Vault Hero Panel */}
      <div className="lg:w-[50%] xl:w-[52%] bg-[#0C111D] text-white px-7 py-9 sm:px-12 lg:px-14 lg:py-12 flex flex-col justify-between relative overflow-hidden">
        {/* Subtle Architectural Grid + Luminous Jade Radial */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.08) 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -right-28 w-96 h-96 rounded-full bg-teal-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-emerald-500/10 blur-3xl"
        />

        <div className="relative z-10">
          {/* Brand Header */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center shadow-lg shadow-emerald-950/50">
                <ShieldCheck className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-extrabold tracking-tight text-white">EduCRM</span>
                  <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                    DPDP 2023 Ready
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">Zero-Leak Admissions Operating System</p>
              </div>
            </div>
          </div>

          {/* Editorial Headline */}
          <div className="mt-10 max-w-lg">
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-white leading-[1.12]">
              Every applicant connected.{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-300 via-teal-200 to-white">
                Zero student data exposed.
              </span>
            </h1>
            <p className="mt-3.5 text-sm text-slate-300/85 leading-relaxed">
              Built for Indian universities &amp; admissions cells: device-locked logins, server-masked contacts, one-click Call/WhatsApp proxy, and SHA-256 tamper-evident auditing.
            </p>
          </div>

          {/* Live Animated Zero-Leak Preview Widget */}
          <LiveZeroLeakHeroWidget />

          {/* Compact Value Row */}
          <div className="mt-6 flex flex-wrap items-center gap-4 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <PhoneForwarded className="w-3.5 h-3.5 text-emerald-400" />
              Action-Only Proxy
            </span>
            <span className="text-white/20">•</span>
            <span className="inline-flex items-center gap-1.5">
              <Laptop className="w-3.5 h-3.5 text-teal-300" />
              Live Device Kill-Switch
            </span>
            <span className="text-white/20">•</span>
            <span className="inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-amber-300" />
              100% Local PII Scrubbing
            </span>
          </div>
        </div>

        {/* Bottom Workstation Status Strip */}
        <div className="relative z-10 mt-8 pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                deviceStatus.loading
                  ? 'bg-slate-500'
                  : isRegistered
                    ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'
                    : isRevoked
                      ? 'bg-rose-500'
                      : 'bg-amber-400'
              }`}
            />
            <div>
              <div className="font-semibold text-white">
                {deviceStatus.loading
                  ? 'Inspecting workstation identity...'
                  : isRegistered
                    ? `Verified Device: ${deviceStatus.device?.assetTag || browserDeviceToken}`
                    : isRevoked
                      ? 'Workstation Revoked by Director'
                      : 'Unregistered Browser Detected'}
              </div>
              <div className="text-[11px] font-mono text-slate-400">
                {browserDeviceToken} • {meta.browserSummary}
              </div>
            </div>
          </div>

          {!deviceStatus.loading && !isRegistered && !isRevoked && (
            <button
              type="button"
              onClick={() => {
                setError('');
                setMode('ENROLL');
              }}
              className="text-xs font-semibold text-emerald-300 hover:text-emerald-200 cursor-pointer"
            >
              Enroll Now →
            </button>
          )}
        </div>
      </div>

      {/* Right Warm Ivory Authentication Column */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-[432px]">
          <div className="crm-card rounded-2xl p-7 sm:p-8">
            {/* Clean Segmented Switcher */}
            <div className="grid grid-cols-2 rounded-xl bg-[#F2F0EA] p-1 mb-6 border border-[#E7E5DF]">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setMode('LOGIN');
                }}
                className={`py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  mode === 'LOGIN'
                    ? 'bg-white text-[#0C111D] shadow-xs'
                    : 'text-stone-500 hover:text-[#0C111D]'
                }`}
              >
                Staff Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setMode('ENROLL');
                }}
                className={`py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  mode === 'ENROLL'
                    ? 'bg-white text-[#0C111D] shadow-xs'
                    : 'text-stone-500 hover:text-[#0C111D]'
                }`}
              >
                <Laptop className="w-3.5 h-3.5" />
                Register Device
                {!deviceStatus.loading && !isRegistered && !isRevoked && (
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                )}
              </button>
            </div>

            {enrollSuccess && (
              <div className="mb-5 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-3 flex items-start gap-2.5 text-xs text-emerald-900">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{enrollSuccess}</span>
              </div>
            )}

            {isRevoked && (
              <div className="mb-5 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-3 flex items-start gap-2.5 text-xs text-rose-900">
                <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Workstation Revoked</div>
                  <p className="text-rose-700 mt-0.5">
                    Device <span className="font-mono">{browserDeviceToken}</span> was revoked by the Admissions Director and is blocked until re-approved.
                  </p>
                </div>
              </div>
            )}

            {mode === 'LOGIN' && !deviceStatus.loading && !isRegistered && !isRevoked && (
              <div className="mb-5 rounded-xl bg-amber-50/90 border border-amber-200 px-3.5 py-3 flex items-start justify-between gap-3 text-xs text-amber-950">
                <div className="flex items-start gap-2">
                  <Laptop className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">New workstation detected</div>
                    <p className="text-amber-800/90 mt-0.5">
                      Enroll this device first with your Campus Enrollment Code before signing in.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setMode('ENROLL');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#0C111D] hover:bg-slate-800 text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                >
                  Register
                </button>
              </div>
            )}

            {error && (
              <div className="mb-5 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 flex items-start gap-2 text-xs text-rose-800">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {mode === 'LOGIN' ? (
              <>
                <div className="mb-5">
                  <h2 className="text-xl font-extrabold tracking-tight text-[#0C111D]">
                    Welcome back
                  </h2>
                  <p className="text-xs text-stone-500 mt-1">
                    Sign in with your authorized institutional Gmail account.
                  </p>
                </div>

                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="login-email" className="block text-xs font-semibold text-stone-700 mb-1.5">
                      Gmail Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="login-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@gmail.com"
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#E2DFD7] bg-[#FAF9F6] focus:bg-white text-sm text-[#0C111D] placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700 transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="login-password" className="block text-xs font-semibold text-stone-700 mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#E2DFD7] bg-[#FAF9F6] focus:bg-white text-sm text-[#0C111D] placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700 transition-all"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-[#0C111D] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#0C111D] hover:bg-[#192238] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                  >
                    {submitting ? 'Verifying device & session...' : 'Sign in to workspace'}
                    {!submitting && <ArrowRight className="w-4 h-4" />}
                  </button>
                </form>
              </>
            ) : (
              <>
                <div className="mb-5">
                  <h2 className="text-xl font-extrabold tracking-tight text-[#0C111D]">
                    Enroll Workstation
                  </h2>
                  <p className="text-xs text-stone-500 mt-1">
                    Register this browser so your Admissions Director can verify and monitor access.
                  </p>
                </div>

                <div className="mb-4 rounded-xl bg-[#FAF9F6] border border-[#E7E5DF] p-3 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-stone-400">Device ID</span>
                    <span className="font-mono font-semibold text-[#0C111D]">{browserDeviceToken}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-stone-400">System</span>
                    <span className="font-medium text-stone-700">{meta.browserSummary}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-stone-400">Display &amp; Zone</span>
                    <span className="font-mono text-[11px] text-stone-500">{meta.screenInfo}</span>
                  </div>
                </div>

                <form onSubmit={handleEnrollSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="device-name" className="block text-xs font-semibold text-stone-700 mb-1.5">
                      Device Name
                    </label>
                    <div className="relative">
                      <Laptop className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="device-name"
                        type="text"
                        required
                        value={deviceName}
                        onChange={(e) => setDeviceName(e.target.value)}
                        placeholder="e.g., Admissions Desk Laptop"
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#E2DFD7] bg-[#FAF9F6] focus:bg-white text-sm text-[#0C111D] focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="campus-zone" className="block text-xs font-semibold text-stone-700 mb-1.5">
                      Department / Location
                    </label>
                    <input
                      id="campus-zone"
                      type="text"
                      value={campusZone}
                      onChange={(e) => setCampusZone(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] bg-[#FAF9F6] focus:bg-white text-sm text-[#0C111D] focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                    />
                  </div>

                  <div>
                    <label htmlFor="enroll-code" className="block text-xs font-semibold text-stone-700 mb-1.5">
                      Campus Enrollment Code
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="enroll-code"
                        type="text"
                        required
                        value={enrollmentCode}
                        onChange={(e) => setEnrollmentCode(e.target.value)}
                        placeholder="Enter institutional enrollment code"
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#E2DFD7] bg-[#FAF9F6] focus:bg-white text-sm font-mono uppercase text-[#0C111D] placeholder:normal-case placeholder:font-sans placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={enrolling || isRevoked}
                    className="w-full py-2.5 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                  >
                    {enrolling ? 'Registering workstation...' : 'Register & Verify Device'}
                    {!enrolling && <ShieldCheck className="w-4 h-4" />}
                  </button>
                </form>
              </>
            )}
          </div>

          <p className="text-center text-[11px] text-stone-400 mt-5">
            EduCRM Zero-Trust Security • Authorized Campus Workstations Only
          </p>
        </div>
      </div>
    </div>
  );
}
