import React, { useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  PhoneForwarded,
  AlertCircle,
  CheckCircle2,
  Laptop,
  KeyRound,
  MonitorSmartphone,
} from 'lucide-react';
import {
  detectBrowserMetadata,
  setBrowserDeviceToken,
} from '../utils/deviceIdentity';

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
    observedIp: '10.24.16.42',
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
        {
          'X-Device-Token': browserDeviceToken,
        }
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
        `Device "${res.device?.assetTag}" (${enrolledToken}) is now registered and monitored. Sign in with your Gmail account.`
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
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col lg:flex-row">
      {/* Left Institutional Brand & Security Narrative Panel */}
      <div className="lg:w-[46%] xl:w-[48%] bg-white border-b lg:border-b-0 lg:border-r border-slate-200/80 px-8 py-10 lg:px-14 lg:py-14 flex flex-col justify-between relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />

        <div className="relative z-10">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-900 flex items-center justify-center shadow-sm">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold tracking-tight text-slate-950">EduCRM</span>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                  DPDP Act 2023
                </span>
              </div>
              <p className="text-xs text-slate-500">Zero-Leak Admissions Platform</p>
            </div>
          </div>

          {/* Core Headline */}
          <div className="mt-12 max-w-md">
            <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-slate-950 leading-[1.15]">
              Admissions CRM built so student data can never leak.
            </h1>
            <p className="mt-4 text-sm text-slate-600 leading-relaxed">
              Every login is bound to a verified campus workstation, raw student phone numbers and emails never reach the browser, and all activity is cryptographically audited.
            </p>
          </div>

          {/* 3 Clean Security Pillars */}
          <div className="mt-10 space-y-5 max-w-md">
            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4 text-blue-700" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Zero raw PII in the browser</h2>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  Contacts stay masked server-side (<span className="font-mono text-slate-700">+91 ••••• ••310</span>) and bulk exports are blocked automatically.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center shrink-0">
                <PhoneForwarded className="w-4 h-4 text-emerald-700" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">One-click Action Proxy</h2>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  Call, WhatsApp, SMS, and Email applicants directly without copying or exposing personal contact numbers.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200/80 flex items-center justify-center shrink-0">
                <MonitorSmartphone className="w-4 h-4 text-slate-700" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Device-bound access &amp; monitoring</h2>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  Every browser must enroll with an institutional code and can be monitored or revoked live by the Admissions Director.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Live Device Trust Card */}
        <div className="relative z-10 mt-12 pt-5 border-t border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs">
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  deviceStatus.loading
                    ? 'bg-slate-300'
                    : isRegistered
                      ? 'bg-emerald-500'
                      : isRevoked
                        ? 'bg-rose-600'
                        : 'bg-amber-500'
                }`}
              />
              <div>
                <div className="font-semibold text-slate-800">
                  {deviceStatus.loading
                    ? 'Checking workstation registration...'
                    : isRegistered
                      ? `Verified Device: ${deviceStatus.device?.assetTag || browserDeviceToken}`
                      : isRevoked
                        ? 'Device Revoked by Administrator'
                        : 'Unregistered Workstation Detected'}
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
                className="text-xs font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
              >
                Register Device →
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Right Authentication / Device Enrollment Column */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-[430px]">
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_8px_30px_rgba(15,23,42,0.04)] p-7 sm:p-8">
            {/* Clean Mode Switcher (Sign In vs Register Device) */}
            <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 mb-6">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setMode('LOGIN');
                }}
                className={`py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  mode === 'LOGIN'
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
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
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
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
                  <div className="font-semibold">Workstation Access Revoked</div>
                  <p className="text-rose-700 mt-0.5">
                    This browser (<span className="font-mono">{browserDeviceToken}</span>) was revoked by your Admissions Director and cannot sign in until re-approved.
                  </p>
                </div>
              </div>
            )}

            {mode === 'LOGIN' && !deviceStatus.loading && !isRegistered && !isRevoked && (
              <div className="mb-5 rounded-xl bg-amber-50/80 border border-amber-200 px-3.5 py-3 flex items-start justify-between gap-3 text-xs text-amber-950">
                <div className="flex items-start gap-2">
                  <Laptop className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">Device not yet registered</div>
                    <p className="text-amber-800/90 mt-0.5">
                      Register this browser with your Campus Enrollment Code to log in, or try signing in to verify the 403 block.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setMode('ENROLL');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold shrink-0 cursor-pointer"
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
                  <h2 className="text-xl font-bold tracking-tight text-slate-950">
                    Sign in to EduCRM
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Use your authorized institutional Gmail account and password.
                  </p>
                </div>

                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Gmail Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="login-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@gmail.com"
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/40 focus:bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 bg-slate-50/40 focus:bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                  >
                    {submitting ? 'Verifying device & session...' : 'Sign in'}
                    {!submitting && <ArrowRight className="w-4 h-4" />}
                  </button>
                </form>
              </>
            ) : (
              <>
                <div className="mb-5">
                  <h2 className="text-xl font-bold tracking-tight text-slate-950">
                    Register This Workstation
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Enroll this browser so it is authorized and monitored in the institutional device registry.
                  </p>
                </div>

                {/* Detected Hardware / Browser Profile */}
                <div className="mb-4 rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Assigned Device ID</span>
                    <span className="font-mono font-semibold text-slate-900">{browserDeviceToken}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Detected System</span>
                    <span className="font-medium text-slate-800">{meta.browserSummary}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Display &amp; Zone</span>
                    <span className="font-mono text-[11px] text-slate-600">{meta.screenInfo}</span>
                  </div>
                </div>

                <form onSubmit={handleEnrollSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="device-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Device Name
                    </label>
                    <div className="relative">
                      <Laptop className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="device-name"
                        type="text"
                        required
                        value={deviceName}
                        onChange={(e) => setDeviceName(e.target.value)}
                        placeholder="e.g., Admissions Desk Laptop"
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/40 focus:bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="campus-zone" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Department / Location
                    </label>
                    <input
                      id="campus-zone"
                      type="text"
                      value={campusZone}
                      onChange={(e) => setCampusZone(e.target.value)}
                      placeholder="e.g., Block A • Admissions Cell"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/40 focus:bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                    />
                  </div>

                  <div>
                    <label htmlFor="enroll-code" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Campus Enrollment Code
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="enroll-code"
                        type="text"
                        required
                        value={enrollmentCode}
                        onChange={(e) => setEnrollmentCode(e.target.value)}
                        placeholder="Enter institutional enrollment code"
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/40 focus:bg-white text-sm font-mono uppercase text-slate-900 placeholder:normal-case placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={enrolling || isRevoked}
                    className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                  >
                    {enrolling ? 'Registering workstation...' : 'Register & Verify Device'}
                    {!enrolling && <ShieldCheck className="w-4 h-4" />}
                  </button>
                </form>
              </>
            )}
          </div>

          <p className="text-center text-[11px] text-slate-400 mt-5">
            EduCRM Zero-Trust Security • Authorized Campus Workstations Only
          </p>
        </div>
      </div>
    </div>
  );
}
