import React from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Radio,
  Users,
  UserCheck,
  Lock,
  Plus,
  Laptop,
  WifiOff,
} from 'lucide-react';

export default function TopSecurityBar({
  staff,
  activeUser,
  onSelectUser,
  networkMode,
  onToggleNetworkMode,
  activeIp,
  activeDeviceToken,
  onOpenSimulateDrawer,
  isBlocked,
}) {
  const counsellors = staff.filter((s) => s.role === 'COUNSELLOR');
  const teamLead = staff.find((s) => s.role === 'TEAM_LEAD');
  const manager = staff.find((s) => s.role === 'MANAGER');

  const activeRole = activeUser?.role || 'COUNSELLOR';

  const handleRoleClick = (role) => {
    if (role === 'COUNSELLOR') {
      const current = activeRole === 'COUNSELLOR' ? activeUser : counsellors[0];
      if (current) onSelectUser(current);
    } else if (role === 'TEAM_LEAD' && teamLead) {
      onSelectUser(teamLead);
    } else if (role === 'MANAGER' && manager) {
      onSelectUser(manager);
    }
  };

  return (
    <header className="sticky top-0 z-50 bg-[#0B1220] text-slate-100 border-b border-slate-800">
      <div className="max-w-[1600px] mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Brand Identity */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded bg-blue-600 flex items-center justify-center border border-blue-500">
              <Lock className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold tracking-tight text-white text-base leading-none">
                  EduCRM
                </span>
                <span className="text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                  DPDP Zero-Trust
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-none mt-1">
                Indian Higher-Ed Admissions Security Console
              </p>
            </div>
          </div>
        </div>

        {/* Center-Left: Role Switcher (RBAC Demo Control) */}
        <div className="flex items-center gap-2">
          <span className="text-[11px] uppercase tracking-wider font-mono text-slate-400 hidden xl:inline">
            Role:
          </span>
          <div className="inline-flex rounded bg-slate-900 p-0.5 border border-slate-700">
            <button
              type="button"
              onClick={() => handleRoleClick('COUNSELLOR')}
              className={`px-2.5 py-1 text-xs font-medium rounded flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeRole === 'COUNSELLOR'
                  ? 'bg-white text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              Counsellor
            </button>
            <button
              type="button"
              onClick={() => handleRoleClick('TEAM_LEAD')}
              className={`px-2.5 py-1 text-xs font-medium rounded flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeRole === 'TEAM_LEAD'
                  ? 'bg-white text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Team Lead
            </button>
            <button
              type="button"
              onClick={() => handleRoleClick('MANAGER')}
              className={`px-2.5 py-1 text-xs font-medium rounded flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeRole === 'MANAGER'
                  ? 'bg-white text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Manager
            </button>
          </div>

          {activeRole === 'COUNSELLOR' && counsellors.length > 0 && (
            <select
              aria-label="Select active counsellor"
              value={activeUser?.id || ''}
              onChange={(e) => {
                const chosen = counsellors.find((c) => c.id === e.target.value);
                if (chosen) onSelectUser(chosen);
              }}
              className="bg-slate-900 border border-slate-700 text-slate-100 text-xs rounded px-2 py-1.5 font-mono focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              {counsellors.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.employeeCode} • {c.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Center-Right: Device & Network Gate Simulator Toggle */}
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded bg-slate-900 p-0.5 border border-slate-700">
            <button
              type="button"
              onClick={() => onToggleNetworkMode('OFFICE')}
              className={`px-2.5 py-1 text-xs font-medium rounded flex items-center gap-1.5 transition-colors cursor-pointer ${
                networkMode === 'OFFICE'
                  ? 'bg-emerald-600 text-white font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Laptop className="w-3.5 h-3.5" />
              Simulate: Office Network
            </button>
            <button
              type="button"
              onClick={() => onToggleNetworkMode('OFF_NETWORK')}
              className={`px-2.5 py-1 text-xs font-medium rounded flex items-center gap-1.5 transition-colors cursor-pointer ${
                networkMode === 'OFF_NETWORK'
                  ? 'bg-red-600 text-white font-semibold'
                  : 'text-slate-300 hover:text-red-300'
              }`}
            >
              <WifiOff className="w-3.5 h-3.5" />
              Off-Network / Unregistered Device
            </button>
          </div>
        </div>

        {/* Right: Live Gateway Ingest Drawer Button */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isBlocked}
            onClick={onOpenSimulateDrawer}
            className="px-3 py-1.5 rounded text-xs font-semibold bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white flex items-center gap-1.5 border border-blue-500 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Simulate Incoming Event
          </button>
        </div>
      </div>

      {/* Sub-strip: Live Perimeter Telemetry */}
      <div className="bg-slate-950/90 border-t border-slate-800/80 px-4 py-1">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1.5">
              {networkMode === 'OFFICE' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-red-500" />
              )}
              <span className={networkMode === 'OFFICE' ? 'text-emerald-400 font-semibold' : 'text-red-400 font-semibold'}>
                {networkMode === 'OFFICE' ? 'PERIMETER VERIFIED' : 'PERIMETER BREACH • HTTP 403'}
              </span>
            </span>
            <span>IP: <strong className="text-slate-200">{activeIp}</strong></span>
            <span>DEVICE: <strong className="text-slate-200">{activeDeviceToken}</strong></span>
            <span>ACTOR: <strong className="text-slate-200">{activeUser?.employeeCode} ({activeUser?.name})</strong></span>
          </div>
          <div className="flex items-center gap-3 text-slate-400">
            <span className="flex items-center gap-1">
              <Radio className="w-3 h-3 text-emerald-400" />
              Zero Raw PII on Client
            </span>
            <span>•</span>
            <span>Bulk Export Blocked (403)</span>
            <span>•</span>
            <span>Watermark Active</span>
          </div>
        </div>
      </div>
    </header>
  );
}
