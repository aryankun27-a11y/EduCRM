import React, { useState } from 'react';
import {
  X,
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
      <div className="fixed inset-0 bg-[#141413]/25" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md bg-white h-full border-l border-[#E5E3DC] shadow-xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E5E3DC] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#ECF5EE] border border-[#D2E0D6] flex items-center justify-center text-[#166534]">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#141413]">Security &amp; Demo Lab</h2>
              <p className="text-[11px] text-[#6E6C66]">
                Live Zero-Trust controls &amp; DPDP test tools
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6E6C66] hover:text-[#141413] hover:bg-[#F4F3EE] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* 1. Active Protection Posture */}
          <section className="rounded-lg swiss-vault p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#141413]">Live Protection Posture</span>
              <span
                className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                  networkMode === 'OFFICE'
                    ? 'bg-white text-[#14532D] border-[#C7DEC9]'
                    : 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                }`}
              >
                {networkMode === 'OFFICE' ? 'VERIFIED' : 'BLOCKED'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="bg-white rounded-md border border-[#E5E3DC] p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[#6E6C66]">Observed IP</div>
                <div className="font-mono font-semibold text-[#141413] mt-0.5">{activeIp}</div>
              </div>
              <div className="bg-white rounded-md border border-[#E5E3DC] p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[#6E6C66]">Workstation</div>
                <div className="font-mono font-semibold text-[#141413] mt-0.5 truncate">
                  {activeDeviceToken}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {['Zero Raw PII', 'Copy Guard On', 'Watermark Active', '0 External AI'].map((pill) => (
                <span
                  key={pill}
                  className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-white border border-[#E5E3DC] text-[#6E6C66]"
                >
                  <CheckCircle2 className="w-3 h-3 text-[#166534]" />
                  {pill}
                </span>
              ))}
            </div>
          </section>

          {/* 2. Zero-Trust Network & Device Perimeter Simulator */}
          <section className="space-y-2.5">
            <div>
              <h3 className="text-xs font-bold text-[#141413]">1. Network &amp; Device Gate Test</h3>
              <p className="text-[11px] text-[#6E6C66] mt-0.5">
                Simulate an untrusted IP &amp; unregistered laptop to verify live HTTP 403 blocking.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => {
                  onToggleNetworkMode('OFFICE');
                  onClose();
                }}
                className={`p-3 rounded-lg border text-left flex items-center gap-3 transition-colors cursor-pointer ${
                  networkMode === 'OFFICE'
                    ? 'border-[#166534] bg-[#F2F6F3]'
                    : 'border-[#E5E3DC] hover:bg-[#FAF9F6] bg-white'
                }`}
              >
                <div className="w-8 h-8 rounded-md bg-white border border-[#D2E0D6] text-[#166534] flex items-center justify-center shrink-0">
                  <Laptop className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-[#141413]">Verified Workstation</div>
                  <div className="text-[11px] text-[#6E6C66] font-mono truncate">
                    Active Registered Device
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onToggleNetworkMode('OFF_NETWORK');
                  onClose();
                }}
                className={`p-3 rounded-lg border text-left flex items-center gap-3 transition-colors cursor-pointer ${
                  networkMode === 'OFF_NETWORK'
                    ? 'border-[#B91C1C] bg-[#FEF2F2]'
                    : 'border-[#E5E3DC] hover:border-[#FECACA] bg-white'
                }`}
              >
                <div className="w-8 h-8 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] flex items-center justify-center shrink-0">
                  <WifiOff className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-[#141413]">
                    Simulate Off-Network / Unregistered
                  </div>
                  <div className="text-[11px] text-[#6E6C66] font-mono truncate">
                    49.36.142.88 • Triggers HTTP 403 + Audit
                  </div>
                </div>
              </button>
            </div>
          </section>

          {/* 3. Anti-Exfiltration Export Test */}
          <section className="space-y-2.5">
            <div>
              <h3 className="text-xs font-bold text-[#141413]">2. Bulk Export Block Test</h3>
              <p className="text-[11px] text-[#6E6C66] mt-0.5">
                Verify bulk CSV/JSON downloads unconditionally return HTTP 403.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={exportBusy || isBlocked}
                onClick={() => onAttemptExport('csv')}
                className="px-3 py-2.5 rounded-lg border border-[#E5E3DC] hover:border-[#FECACA] hover:bg-[#FEF2F2] text-xs font-semibold text-[#141413] hover:text-[#B91C1C] inline-flex items-center justify-center gap-1.5 disabled:opacity-40 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Test CSV (403)
              </button>
              <button
                type="button"
                disabled={exportBusy || isBlocked}
                onClick={() => onAttemptExport('json')}
                className="px-3 py-2.5 rounded-lg border border-[#E5E3DC] hover:border-[#FECACA] hover:bg-[#FEF2F2] text-xs font-semibold text-[#141413] hover:text-[#B91C1C] inline-flex items-center justify-center gap-1.5 disabled:opacity-40 transition-colors cursor-pointer"
              >
                <Ban className="w-3.5 h-3.5" />
                Test JSON (403)
              </button>
            </div>
          </section>

          {/* 4. Omnichannel Gateway Simulator */}
          <section className="space-y-2.5">
            <div>
              <h3 className="text-xs font-bold text-[#141413]">3. Omnichannel &amp; PII Leak Simulator</h3>
              <p className="text-[11px] text-[#6E6C66] mt-0.5">
                Fire live WhatsApp, Call, Walk-in, or Email payloads with raw PII scrubbing.
              </p>
            </div>
            <button
              type="button"
              disabled={isBlocked}
              onClick={() => {
                onClose();
                onOpenSimulateDrawer();
              }}
              className="w-full py-2.5 px-4 rounded-lg bg-[#166534] hover:bg-[#14532D] disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Radio className="w-4 h-4" />
              Open Incoming Event Simulator
            </button>
          </section>

          {/* 5. Quick Staff Session Switcher */}
          {staff?.length > 0 && (
            <section className="space-y-2.5 pt-4 border-t border-[#E5E3DC]">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#141413] inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#6E6C66]" />
                  Switch Staff Session
                </h3>
                <span className="text-[10px] font-mono text-[#6E6C66]">Real Gmail Auth</span>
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
                      className={`w-full rounded-lg px-3 py-2 border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[#F2F6F3] text-[#14532D] border-[#166534] cursor-default'
                          : 'bg-white hover:bg-[#F7F6F2] border-[#E5E3DC] text-[#141413]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{member.name}</div>
                        <div className="text-[11px] font-mono text-[#6E6C66] truncate">
                          {member.email}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                          isCurrent
                            ? 'bg-[#166534] text-white'
                            : 'bg-[#F4F3EE] text-[#6E6C66]'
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
        <div className="px-5 py-3.5 border-t border-[#E5E3DC] bg-[#F7F6F2]">
          <button
            type="button"
            onClick={() => {
              onClose();
              onLogout();
            }}
            className="w-full py-2 px-3 rounded-lg border border-[#E5E3DC] bg-white hover:bg-[#FEF2F2] hover:border-[#FECACA] text-[#141413] hover:text-[#B91C1C] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out &amp; Return to Login
          </button>
        </div>
      </div>
    </div>
  );
}
