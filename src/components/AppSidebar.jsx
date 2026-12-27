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
    <div className="flex flex-col h-full bg-white border-r border-slate-200/80 w-[252px]">
      {/* Brand Header */}
      <div className="h-[60px] px-5 flex items-center justify-between border-b border-slate-100 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center shadow-xs">
            <ShieldCheck className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-slate-950 leading-none">
              EduCRM
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5 leading-none">
              Zero-Leak Admissions
            </div>
          </div>
        </div>
        {mobileOpen && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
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
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium transition-all cursor-pointer ${
                active
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100/80'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge !== null && item.badge !== undefined && item.badge > 0 && (
                <span
                  className={`text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded-full leading-none ${
                    active
                      ? 'bg-white/20 text-white'
                      : item.badgeAlert
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom: Quiet Zero-Leak Status Card + User Profile & Sign Out */}
      <div className="p-3 space-y-2.5 border-t border-slate-100">
        <button
          type="button"
          onClick={onOpenSecurityLab}
          className={`w-full text-left rounded-xl p-3 border transition-all cursor-pointer ${
            networkMode === 'OFFICE'
              ? 'bg-emerald-50/60 hover:bg-emerald-50 border-emerald-200/70'
              : 'bg-rose-50 hover:bg-rose-100/70 border-rose-200'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
              {networkMode === 'OFFICE' ? (
                <Lock className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
              )}
              Zero-Leak Shield
            </span>
            <span
              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                networkMode === 'OFFICE'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-rose-200 text-rose-800'
              }`}
            >
              {networkMode === 'OFFICE' ? 'Active' : 'Blocked'}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1 leading-snug">
            Raw student PII hidden • Exports blocked • Open Security Lab
          </p>
        </button>

        <div className="rounded-xl bg-slate-50/80 border border-slate-200/70 p-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
              {getInitials(user?.name)}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 truncate">{user?.name}</div>
              <div className="text-[10px] text-slate-500 truncate">
                {ROLE_LABELS[user?.role] || user?.role}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Sign out"
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-white border border-transparent hover:border-slate-200 transition-colors shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0 z-20">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/35 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full shadow-2xl">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
