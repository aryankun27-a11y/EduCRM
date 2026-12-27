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
    <main className="min-h-screen bg-[#F7F6F2] flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-2xl swiss-card border-[#FECACA] rounded-xl overflow-hidden">
        {/* Clean Swiss Crimson Header Strip */}
        <div className="bg-[#FEF2F2] border-b border-[#FECACA] px-6 py-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-white border border-[#FECACA] text-[#B91C1C] flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider font-bold text-[#B91C1C]">
                HTTP 403 Forbidden • Zero-Trust Perimeter Gate
              </div>
              <h1 className="text-lg font-bold tracking-tight text-[#141413] mt-0.5">
                {blockPayload?.title || 'Access Blocked — Unverified Network or Device'}
              </h1>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-[#B91C1C] text-white text-[11px] font-mono font-bold shrink-0">
            HTTP 403
          </span>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          <div className="rounded-lg bg-[#FAF9F6] border border-[#E5E3DC] p-4 text-sm text-[#141413]">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#B91C1C]">
              Enforcement Reason
            </p>
            <p className="mt-1.5 text-sm text-[#141413] leading-relaxed">
              {blockPayload?.message ||
                'Student records are only accessible from authorized campus IP subnets and registered workstations.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* IP Check */}
            <div
              className={`border rounded-lg p-4 ${
                ipCheck?.passed
                  ? 'border-[#C7DEC9] bg-[#F2F6F3]'
                  : 'border-[#FECACA] bg-[#FEF2F2]/40'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-[#141413]">Network Subnet Check</span>
                {ipCheck?.passed ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#14532D]">
                    <CheckCircle2 className="w-4 h-4 text-[#166534]" /> Pass
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C]">
                    <XCircle className="w-4 h-4" /> Blocked
                  </span>
                )}
              </div>
              <div className="space-y-1 text-xs font-mono text-[#6E6C66]">
                <div>
                  Observed: <strong className="text-[#141413]">{ipCheck?.observedIp || '49.36.142.88'}</strong>
                </div>
                <div className="text-[11px]">
                  Allowed: {(ipCheck?.allowedCidrs || ['10.24.0.0/16']).join(', ')}
                </div>
              </div>
            </div>

            {/* Device Check */}
            <div
              className={`border rounded-lg p-4 ${
                deviceCheck?.passed
                  ? 'border-[#C7DEC9] bg-[#F2F6F3]'
                  : 'border-[#FECACA] bg-[#FEF2F2]/40'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-[#141413]">Workstation Registry</span>
                {deviceCheck?.passed ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#14532D]">
                    <CheckCircle2 className="w-4 h-4 text-[#166534]" /> Pass
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C]">
                    <XCircle className="w-4 h-4" /> {deviceCheck?.status || 'UNREGISTERED'}
                  </span>
                )}
              </div>
              <div className="space-y-1 text-xs font-mono text-[#6E6C66]">
                <div>
                  Token: <strong className="text-[#141413]">{deviceCheck?.observedToken || 'DEV-UNKNOWN-EXT'}</strong>
                </div>
                <div className="text-[11px] text-[#B91C1C] font-semibold">
                  Status: {deviceCheck?.status || 'UNREGISTERED'}
                </div>
              </div>
            </div>
          </div>

          {/* Immutable Audit Proof (Clean Swiss Inset) */}
          <div className="rounded-lg bg-[#F7F6F2] border border-[#E5E3DC] p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#141413] mb-2.5">
              <FileWarning className="w-4 h-4 text-[#B91C1C]" />
              Immutable Security Incident Logged
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
              <div>
                <div className="text-[#6E6C66] text-[10px]">AUDIT ID</div>
                <div className="text-[#141413] font-bold mt-0.5">{blockPayload?.auditId || 'AUD-RECORDED'}</div>
              </div>
              <div>
                <div className="text-[#6E6C66] text-[10px]">CODE</div>
                <div className="text-[#B91C1C] font-bold mt-0.5 truncate">
                  {blockPayload?.code || 'BLOCKED_OFF_NETWORK'}
                </div>
              </div>
              <div>
                <div className="text-[#6E6C66] text-[10px]">TIMESTAMP</div>
                <div className="text-[#141413] mt-0.5">{formatIstShortTime(blockPayload?.timestamp)}</div>
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-[#E5E3DC] flex items-center gap-2 text-[11px] text-[#6E6C66]">
              <Lock className="w-3.5 h-3.5 text-[#166534] shrink-0" />
              Zero student records were queried or returned.
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={onReturnToOffice}
              className="px-4 py-2.5 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              {!isAuthenticated
                ? 'Back to Login & Register This Device'
                : blockPayload?.code === 'BLOCKED_UNREGISTERED_DEVICE' || blockPayload?.code === 'BLOCKED_REVOKED_DEVICE'
                  ? 'Sign Out & Return to Login'
                  : 'Return to Verified Workstation'}
            </button>
            {isAuthenticated && onViewInManagerAudit && (
              <button
                type="button"
                onClick={onViewInManagerAudit}
                className="px-4 py-2.5 rounded-lg bg-white hover:bg-[#F7F6F2] text-[#141413] border border-[#E5E3DC] text-xs font-semibold cursor-pointer"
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
