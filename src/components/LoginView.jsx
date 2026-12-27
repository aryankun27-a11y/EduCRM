import React, { useEffect, useMemo, useState } from 'react';
import {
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
        `Workstation "${res.device?.assetTag}" (${enrolledToken}) is registered and active. Sign in below.`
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
    <div className="min-h-screen bg-[#F7F6F2] text-[#141413] flex flex-col justify-between px-4 py-10 sm:py-14">
      {/* Top Minimal Brand Header */}
      <div className="w-full max-w-[440px] mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#ECF5EE] border border-[#166534]/30 flex items-center justify-center text-[#166534]">
            <Lock className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-extrabold tracking-tight text-[#141413] leading-none">
              EduCRM
            </div>
            <div className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#6E6C66] mt-0.5 leading-none">
              DPDP Zero-Trust
            </div>
          </div>
        </div>
        <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-white border border-[#E5E3DC] text-[#6E6C66]">
          Admissions Portal
        </span>
      </div>

      {/* Centered Swiss Editorial Card */}
      <main className="w-full max-w-[440px] mx-auto my-8">
        <div className="swiss-card rounded-xl p-7 sm:p-8">
          {/* Segmented Switcher */}
          <div className="grid grid-cols-2 rounded-lg bg-[#F4F3EE] p-1 mb-6 border border-[#E5E3DC]">
            <button
              type="button"
              onClick={() => {
                setError('');
                setMode('LOGIN');
              }}
              className={`py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'LOGIN'
                  ? 'bg-white text-[#141413] border border-[#E5E3DC]'
                  : 'text-[#6E6C66] hover:text-[#141413] border border-transparent'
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
              className={`py-2 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                mode === 'ENROLL'
                  ? 'bg-white text-[#141413] border border-[#E5E3DC]'
                  : 'text-[#6E6C66] hover:text-[#141413] border border-transparent'
              }`}
            >
              <Laptop className="w-3.5 h-3.5" />
              Register Device
              {!deviceStatus.loading && !isRegistered && !isRevoked && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#166534]" />
              )}
            </button>
          </div>

          {enrollSuccess && (
            <div className="mb-5 rounded-lg swiss-vault px-3.5 py-3 flex items-start gap-2.5 text-xs text-[#14532D]">
              <CheckCircle2 className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" />
              <span>{enrollSuccess}</span>
            </div>
          )}

          {isRevoked && (
            <div className="mb-5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-3 flex items-start gap-2.5 text-xs text-[#991B1B]">
              <ShieldAlert className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Workstation Revoked</div>
                <p className="mt-0.5 text-[#B91C1C]">
                  Device <span className="font-mono">{browserDeviceToken}</span> was revoked by the Admissions Director and is blocked until re-approved.
                </p>
              </div>
            </div>
          )}

          {mode === 'LOGIN' && !deviceStatus.loading && !isRegistered && !isRevoked && (
            <div className="mb-5 rounded-lg bg-[#F7F6F2] border border-[#E5E3DC] px-3.5 py-3 flex items-start justify-between gap-3 text-xs">
              <div className="flex items-start gap-2">
                <Laptop className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-[#141413]">Workstation not registered</div>
                  <p className="text-[#6E6C66] mt-0.5">
                    Enroll this browser with your Campus Enrollment Code before signing in.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setMode('ENROLL');
                }}
                className="px-2.5 py-1 rounded-md bg-[#166534] hover:bg-[#14532D] text-white text-[11px] font-semibold shrink-0 cursor-pointer"
              >
                Register
              </button>
            </div>
          )}

          {error && (
            <div className="mb-5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5 flex items-start gap-2 text-xs text-[#B91C1C]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {mode === 'LOGIN' ? (
            <>
              <div className="mb-5">
                <h1 className="text-xl font-bold tracking-tight text-[#141413]">
                  Sign in to EduCRM
                </h1>
                <p className="text-xs text-[#6E6C66] mt-1">
                  Enter your authorized Gmail account and password.
                </p>
              </div>

              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label htmlFor="login-email" className="block text-xs font-semibold text-[#141413] mb-1.5">
                    Gmail Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#6E6C66] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@gmail.com"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-[#E5E3DC] bg-white text-sm text-[#141413] placeholder:text-[#A19F99] focus:outline-none focus:border-[#166534] transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="login-password" className="block text-xs font-semibold text-[#141413] mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#6E6C66] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-[#E5E3DC] bg-white text-sm text-[#141413] placeholder:text-[#A19F99] focus:outline-none focus:border-[#166534] transition-colors"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6E6C66] hover:text-[#141413] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#166534] hover:bg-[#14532D] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {submitting ? 'Verifying session...' : 'Sign in'}
                  {!submitting && <ArrowRight className="w-4 h-4" />}
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="mb-5">
                <h1 className="text-xl font-bold tracking-tight text-[#141413]">
                  Register This Workstation
                </h1>
                <p className="text-xs text-[#6E6C66] mt-1">
                  Enroll this browser in the institutional device registry.
                </p>
              </div>

              <div className="mb-4 rounded-lg bg-[#F7F6F2] border border-[#E5E3DC] p-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[#6E6C66]">Device ID</span>
                  <span className="font-mono font-semibold text-[#141413]">{browserDeviceToken}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#6E6C66]">System</span>
                  <span className="font-medium text-[#141413]">{meta.browserSummary}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#6E6C66]">Display</span>
                  <span className="font-mono text-[11px] text-[#6E6C66]">{meta.screenInfo}</span>
                </div>
              </div>

              <form onSubmit={handleEnrollSubmit} className="space-y-4">
                <div>
                  <label htmlFor="device-name" className="block text-xs font-semibold text-[#141413] mb-1.5">
                    Device Name
                  </label>
                  <div className="relative">
                    <Laptop className="w-4 h-4 text-[#6E6C66] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="device-name"
                      type="text"
                      required
                      value={deviceName}
                      onChange={(e) => setDeviceName(e.target.value)}
                      placeholder="e.g., Admissions Desk Laptop"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-[#E5E3DC] bg-white text-sm text-[#141413] focus:outline-none focus:border-[#166534]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="campus-zone" className="block text-xs font-semibold text-[#141413] mb-1.5">
                    Department / Location
                  </label>
                  <input
                    id="campus-zone"
                    type="text"
                    value={campusZone}
                    onChange={(e) => setCampusZone(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E3DC] bg-white text-sm text-[#141413] focus:outline-none focus:border-[#166534]"
                  />
                </div>

                <div>
                  <label htmlFor="enroll-code" className="block text-xs font-semibold text-[#141413] mb-1.5">
                    Campus Enrollment Code
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#6E6C66] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="enroll-code"
                      type="text"
                      required
                      value={enrollmentCode}
                      onChange={(e) => setEnrollmentCode(e.target.value)}
                      placeholder="Enter institutional enrollment code"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-[#E5E3DC] bg-white text-sm font-mono uppercase text-[#141413] placeholder:normal-case placeholder:font-sans placeholder:text-[#A19F99] focus:outline-none focus:border-[#166534]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={enrolling || isRevoked}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#166534] hover:bg-[#14532D] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {enrolling ? 'Registering workstation...' : 'Register & Verify Device'}
                </button>
              </form>
            </>
          )}
        </div>

        {/* Quiet Static Workstation Trust Bar Below Card */}
        <div className="mt-4 swiss-card rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                deviceStatus.loading
                  ? 'bg-[#C9C6BC]'
                  : isRegistered
                    ? 'bg-[#166534]'
                    : isRevoked
                      ? 'bg-[#B91C1C]'
                      : 'bg-[#6E6C66]'
              }`}
            />
            <div className="min-w-0">
              <div className="font-semibold text-[#141413] truncate">
                {deviceStatus.loading
                  ? 'Checking workstation status...'
                  : isRegistered
                    ? `Verified: ${deviceStatus.device?.assetTag || browserDeviceToken}`
                    : isRevoked
                      ? 'Workstation Revoked'
                      : 'Unregistered Workstation'}
              </div>
              <div className="text-[11px] font-mono text-[#6E6C66] truncate">
                {browserDeviceToken} • {meta.browserSummary}
              </div>
            </div>
          </div>

          <span
            className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full shrink-0 border ${
              isRegistered
                ? 'bg-[#ECF5EE] text-[#14532D] border-[#C7DEC9]'
                : isRevoked
                  ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                  : 'bg-[#F4F3EE] text-[#6E6C66] border-[#E5E3DC]'
            }`}
          >
            {isRegistered ? 'ACTIVE' : isRevoked ? 'REVOKED' : 'UNENROLLED'}
          </span>
        </div>
      </main>

      {/* Quiet Institutional Footer */}
      <footer className="w-full max-w-[440px] mx-auto text-center text-[11px] text-[#6E6C66]">
        Zero raw student PII in browser • DPDP Act 2023 safeguards enforced
      </footer>
    </div>
  );
}
