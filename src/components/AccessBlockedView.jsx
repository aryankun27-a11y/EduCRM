import React from 'react';
import { ShieldAlert, XCircle, CheckCircle2, ArrowLeft, FileWarning, Lock } from 'lucide-react';
import { formatIstShortTime } from '../utils/formatters';

export default function AccessBlockedView({
  blockPayload,
  onReturnToOffice,
  onViewInManagerAudit,
  isAuthenticated = true,
}) {
  const ipCheck = blockPayload?.checks?.ipAllowlist;
  const deviceCheck = blockPayload?.checks?.deviceRegistry;

  return (
    <main className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-2xl bg-white border border-rose-200 rounded-2xl overflow-hidden shadow-xl">
        {/* Top Crimson Banner */}
        <div className="bg-rose-600 text-white px-6 py-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-rose-100">
                HTTP 403 Forbidden • Zero-Trust Perimeter Gate
              </div>
              <h1 className="text-lg font-bold tracking-tight mt-0.5">
                {blockPayload?.title || 'Access Blocked — Unverified Network or Device'}
              </h1>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-rose-800/70 text-xs font-mono font-bold shrink-0">
            BLOCKED
          </span>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          <div className="bg-rose-50/70 border border-rose-200/80 rounded-xl p-4 text-sm text-rose-950">
            <p className="font-semibold text-xs uppercase tracking-wider text-rose-700">
              Why Access Was Blocked
            </p>
            <p className="mt-1.5 text-sm text-rose-900 leading-relaxed">
              {blockPayload?.message ||
                'Student records are only accessible from authorized campus IP subnets and MDM-registered office workstations.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* IP Check */}
            <div
              className={`border rounded-xl p-4 ${
                ipCheck?.passed
                  ? 'border-emerald-200 bg-emerald-50/40'
                  : 'border-rose-200 bg-rose-50/30'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-700">Office Subnet CIDR</span>
                {ipCheck?.passed ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="w-4 h-4" /> Pass
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700">
                    <XCircle className="w-4 h-4" /> Blocked
                  </span>
                )}
              </div>
              <div className="space-y-1 text-xs font-mono text-slate-600">
                <div>
                  Observed: <strong className="text-slate-950">{ipCheck?.observedIp || '49.36.142.88'}</strong>
                </div>
                <div className="text-[11px] text-slate-400">
                  Allowed: {(ipCheck?.allowedCidrs || ['10.24.0.0/16']).join(', ')}
                </div>
              </div>
            </div>

            {/* Device Check */}
            <div
              className={`border rounded-xl p-4 ${
                deviceCheck?.passed
                  ? 'border-emerald-200 bg-emerald-50/40'
                  : 'border-rose-200 bg-rose-50/30'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-700">Campus Device Registry</span>
                {deviceCheck?.passed ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="w-4 h-4" /> Pass
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700">
                    <XCircle className="w-4 h-4" /> Unregistered
                  </span>
                )}
              </div>
              <div className="space-y-1 text-xs font-mono text-slate-600">
                <div>
                  Token: <strong className="text-slate-950">{deviceCheck?.observedToken || 'DEV-UNKNOWN-EXT'}</strong>
                </div>
                <div className="text-[11px] text-rose-700 font-semibold">
                  Status: {deviceCheck?.status || 'UNREGISTERED'}
                </div>
              </div>
            </div>
          </div>

          {/* Immutable Audit Proof */}
          <div className="bg-slate-900 text-slate-100 rounded-xl p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300 mb-2.5">
              <FileWarning className="w-4 h-4" />
              Immutable Security Incident Logged
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
              <div>
                <div className="text-slate-400 text-[10px]">AUDIT ID</div>
                <div className="text-white font-bold mt-0.5">{blockPayload?.auditId || 'AUD-RECORDED'}</div>
              </div>
              <div>
                <div className="text-slate-400 text-[10px]">CODE</div>
                <div className="text-rose-400 font-bold mt-0.5 truncate">
                  {blockPayload?.code || 'BLOCKED_OFF_NETWORK'}
                </div>
              </div>
              <div>
                <div className="text-slate-400 text-[10px]">TIMESTAMP</div>
                <div className="text-slate-200 mt-0.5">{formatIstShortTime(blockPayload?.timestamp)}</div>
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center gap-2 text-[11px] text-slate-400">
              <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              Zero student records were queried or returned.
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={onReturnToOffice}
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              {!isAuthenticated
                ? 'Back to Login & Register This Device'
                : blockPayload?.code === 'BLOCKED_UNREGISTERED_DEVICE' || blockPayload?.code === 'BLOCKED_REVOKED_DEVICE'
                  ? 'Sign Out & Return to Login'
                  : 'Return to Verified Office Network'}
            </button>
            {isAuthenticated && onViewInManagerAudit && (
              <button
                type="button"
                onClick={onViewInManagerAudit}
                className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold cursor-pointer"
              >
                Inspect Alert in Manager Console →
              </button>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
