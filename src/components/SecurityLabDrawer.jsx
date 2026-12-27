import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  ShieldAlert,
  Laptop,
  WifiOff,
  Download,
  Radio,
  Users,
  LogOut,
  Lock,
  CheckCircle2,
  Ban,
} from 'lucide-react';
import { ROLE_LABELS } from '../utils/formatters';

export default function SecurityLabDrawer({
  open,
  onClose,
  activeUser,
  staff,
  networkMode,
  activeIp,
  activeDeviceToken,
  onToggleNetworkMode,
  onAttemptExport,
  exportBusy,
  onOpenSimulateDrawer,
  onSwitchDemoAccount,
  onLogout,
  isBlocked,
}) {
  const [switchingId, setSwitchingId] = useState(null);

  if (!open) return null;

  const handleQuickSwitch = async (member) => {
    if (member.id === activeUser?.id) return;
    setSwitchingId(member.id);
    try {
      await onSwitchDemoAccount(member);
      onClose();
    } finally {
      setSwitchingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-950/30 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-md bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-950">Security &amp; Demo Lab</h2>
              <p className="text-[11px] text-slate-500">
                Live Zero-Trust controls &amp; DPDP stress-test tools
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* 1. Active Session & Zero-Leak Guarantees */}
          <section className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-emerald-600" />
                Live Protection Posture
              </span>
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                  networkMode === 'OFFICE'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                {networkMode === 'OFFICE' ? 'Verified Perimeter' : 'Perimeter Blocked'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="bg-white rounded-lg border border-slate-200/70 p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">Campus IP</div>
                <div className="font-mono font-semibold text-slate-900 mt-0.5">{activeIp}</div>
              </div>
              <div className="bg-white rounded-lg border border-slate-200/70 p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">MDM Device</div>
                <div className="font-mono font-semibold text-slate-900 mt-0.5 truncate">
                  {activeDeviceToken}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {['Zero Raw PII in DOM', 'Copy Guard On', 'Watermark Active', '0 External AI Calls'].map(
                (pill) => (
                  <span
                    key={pill}
                    className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600"
                  >
                    <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                    {pill}
                  </span>
                )
              )}
            </div>
          </section>

          {/* 2. Zero-Trust Network & Device Perimeter Simulator */}
          <section className="space-y-2.5">
            <div>
              <h3 className="text-xs font-bold text-slate-900">1. Network &amp; Device Gate Test</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Switch to an untrusted home IP &amp; unregistered laptop to verify live HTTP 403 blocking.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => {
                  onToggleNetworkMode('OFFICE');
                  onClose();
                }}
                className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                  networkMode === 'OFFICE'
                    ? 'border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500/20'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <Laptop className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-slate-900">Verified Office Network</div>
                  <div className="text-[11px] text-slate-500 font-mono truncate">
                    10.24.0.0/16 • Registered Workstation
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onToggleNetworkMode('OFF_NETWORK');
                  onClose();
                }}
                className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                  networkMode === 'OFF_NETWORK'
                    ? 'border-rose-500 bg-rose-50 ring-1 ring-rose-500/20'
                    : 'border-slate-200 hover:border-rose-300 bg-white'
                }`}
              >
                <div className="w-9 h-9 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                  <WifiOff className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-slate-900">
                    Simulate Off-Network / Unregistered Device
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono truncate">
                    49.36.142.88 • Triggers HTTP 403 + Critical Audit
                  </div>
                </div>
              </button>
            </div>
          </section>

          {/* 3. Anti-Exfiltration Export Test */}
          <section className="space-y-2.5">
            <div>
              <h3 className="text-xs font-bold text-slate-900">2. Anti-Exfiltration Bulk Export Test</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Confirm bulk CSV/JSON downloads are blocked with HTTP 403 and flagged for the Manager.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={exportBusy || isBlocked}
                onClick={() => onAttemptExport('csv')}
                className="px-3 py-2.5 rounded-xl border border-slate-200 hover:border-rose-300 hover:bg-rose-50/70 text-xs font-semibold text-slate-700 hover:text-rose-800 inline-flex items-center justify-center gap-1.5 disabled:opacity-40 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Test CSV (403)
              </button>
              <button
                type="button"
                disabled={exportBusy || isBlocked}
                onClick={() => onAttemptExport('json')}
                className="px-3 py-2.5 rounded-xl border border-slate-200 hover:border-rose-300 hover:bg-rose-50/70 text-xs font-semibold text-slate-700 hover:text-rose-800 inline-flex items-center justify-center gap-1.5 disabled:opacity-40 transition-colors cursor-pointer"
              >
                <Ban className="w-3.5 h-3.5" />
                Test JSON (403)
              </button>
            </div>
          </section>

          {/* 4. Omnichannel Gateway Simulator */}
          <section className="space-y-2.5">
            <div>
              <h3 className="text-xs font-bold text-slate-900">3. Omnichannel Event &amp; PII Leak Simulator</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Fire live WhatsApp, Call, Walk-in, or Email payloads — including raw phone/email/Aadhaar leak stress tests.
              </p>
            </div>
            <button
              type="button"
              disabled={isBlocked}
              onClick={() => {
                onClose();
                onOpenSimulateDrawer();
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Radio className="w-4 h-4" />
              Open Incoming Event Simulator
            </button>
          </section>

          {/* 5. Quick Staff Account Switcher (Authenticated via real login) */}
          {staff?.length > 0 && (
            <section className="space-y-2.5 pt-3 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-900 inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-slate-500" />
                  Switch Staff Session (Demo)
                </h3>
                <span className="text-[10px] text-slate-400">Real Gmail Session</span>
              </div>
              <div className="space-y-1.5">
                {staff.map((member) => {
                  const isCurrent = member.id === activeUser?.id;
                  return (
                    <button
                      key={member.id}
                      type="button"
                      disabled={isCurrent || switchingId !== null}
                      onClick={() => handleQuickSwitch(member)}
                      className={`w-full rounded-xl px-3 py-2 border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-slate-900 text-white border-slate-900 cursor-default'
                          : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{member.name}</div>
                        <div
                          className={`text-[11px] font-mono truncate ${
                            isCurrent ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {member.email}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-medium px-2 py-0.5 rounded-full shrink-0 ${
                          isCurrent
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {switchingId === member.id
                          ? 'Signing in...'
                          : isCurrent
                            ? 'Active'
                            : ROLE_LABELS[member.role] || member.role}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Footer Sign Out */}
        <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/70">
          <button
            type="button"
            onClick={() => {
              onClose();
              onLogout();
            }}
            className="w-full py-2 px-3 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 text-slate-700 hover:text-rose-700 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out &amp; Return to Login Screen
          </button>
        </div>
      </div>
    </div>
  );
}
