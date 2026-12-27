import React from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Inbox,
  Columns3,
  BellRing,
  Users,
  BarChart3,
  FileCheck2,
  LogOut,
  X,
  Lock,
  MonitorSmartphone,
} from 'lucide-react';
import { getInitials, ROLE_LABELS } from '../utils/formatters';

function getNavItems(role, badges = {}) {
  if (role === 'COUNSELLOR') {
    return [
      { id: 'leads', label: 'My Leads', icon: Inbox, badge: badges.leadsCount || null },
      { id: 'pipeline', label: 'Pipeline Board', icon: Columns3, badge: null },
      {
        id: 'followups',
        label: 'Follow-ups',
        icon: BellRing,
        badge: badges.pendingFollowUps || null,
        badgeAlert: (badges.overdueFollowUps || 0) > 0,
      },
    ];
  }
  if (role === 'TEAM_LEAD') {
    return [
      {
        id: 'queue',
        label: 'Campus Queue',
        icon: Users,
        badge: badges.unassignedCount || null,
        badgeAlert: (badges.unassignedCount || 0) > 0,
      },
      {
        id: 'followups',
        label: 'Follow-ups',
        icon: BellRing,
        badge: badges.pendingFollowUps || null,
        badgeAlert: (badges.overdueFollowUps || 0) > 0,
      },
      { id: 'workload', label: 'Workload & SLA', icon: BarChart3, badge: null },
    ];
  }
  return [
    { id: 'overview', label: 'Overview', icon: BarChart3, badge: null },
    {
      id: 'devices',
      label: 'Devices & Sessions',
      icon: MonitorSmartphone,
      badge: badges.activeSessions || null,
    },
    {
      id: 'security',
      label: 'Security & Audit',
      icon: FileCheck2,
      badge: badges.criticalAlerts || null,
      badgeAlert: (badges.criticalAlerts || 0) > 0,
    },
    { id: 'all-leads', label: 'All Campus Leads', icon: Inbox, badge: null },
  ];
}

export default function AppSidebar({
  user,
  activeTab,
  onSelectTab,
  badges,
  networkMode,
  onOpenSecurityLab,
  onLogout,
  mobileOpen,
  onCloseMobile,
}) {
  const navItems = getNavItems(user?.role, badges);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0C111D] text-slate-200 border-r border-white/[0.07] w-[256px] relative overflow-hidden">
      {/* Subtle Top Emerald Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 -left-16 w-44 h-44 rounded-full bg-teal-500/15 blur-3xl"
      />

      {/* Brand Header */}
      <div className="relative z-10 h-[64px] px-5 flex items-center justify-between border-b border-white/[0.07] shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center shadow-md shadow-emerald-950/60">
            <ShieldCheck className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className="text-sm font-extrabold tracking-tight text-white leading-none">
              EduCRM
            </div>
            <div className="text-[10px] font-mono text-emerald-300/80 mt-1 leading-none">
              ZERO-LEAK VAULT
            </div>
          </div>
        </div>
        {mobileOpen && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="relative z-10 flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        <div className="px-3 pb-2 text-[10px] font-mono uppercase tracking-[0.14em] text-slate-500">
          Workspace
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile?.();
              }}
              className={`group w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all relative cursor-pointer ${
                active
                  ? 'bg-white/[0.09] text-white border border-white/[0.1] shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              {active && (
                <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-emerald-400" />
              )}
              <span className="flex items-center gap-2.5 truncate">
                <Icon
                  className={`w-4 h-4 shrink-0 transition-colors ${
                    active ? 'text-emerald-400' : 'text-slate-500 group-hover:text-slate-300'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge !== null && item.badge !== undefined && item.badge > 0 && (
                <span
                  className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full leading-none ${
                    item.badgeAlert
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-400/30'
                      : active
                        ? 'bg-emerald-400/20 text-emerald-200'
                        : 'bg-white/[0.08] text-slate-300'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom: Zero-Leak Shield Telemetry + User Footer */}
      <div className="relative z-10 p-3 space-y-2.5 border-t border-white/[0.07]">
        <button
          type="button"
          onClick={onOpenSecurityLab}
          className={`w-full text-left rounded-xl p-3 border transition-all cursor-pointer ${
            networkMode === 'OFFICE'
              ? 'bg-emerald-500/[0.08] hover:bg-emerald-500/[0.14] border-emerald-400/20'
              : 'bg-rose-500/15 hover:bg-rose-500/20 border-rose-400/30'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
              {networkMode === 'OFFICE' ? (
                <Lock className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
              )}
              Zero-Leak Shield
            </span>
            <span
              className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full ${
                networkMode === 'OFFICE'
                  ? 'bg-emerald-400/20 text-emerald-300'
                  : 'bg-rose-500/30 text-rose-200'
              }`}
            >
              {networkMode === 'OFFICE' ? 'ACTIVE' : '403'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5 leading-snug">
            Raw PII hidden • Watermark on • Open Lab
          </p>
        </button>

        <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-500 to-emerald-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
              {getInitials(user?.name)}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">{user?.name}</div>
              <div className="text-[10px] text-slate-400 truncate">
                {ROLE_LABELS[user?.role] || user?.role}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Sign out"
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0 z-20">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full shadow-2xl">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
