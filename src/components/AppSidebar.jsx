import React from 'react';
import {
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
    <div className="flex flex-col h-full bg-white text-[#141413] border-r border-[#E5E3DC] w-[248px]">
      {/* Brand Header */}
      <div className="h-[60px] px-5 flex items-center justify-between border-b border-[#E5E3DC] shrink-0">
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
        {mobileOpen && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-[#6E6C66] hover:text-[#141413] hover:bg-[#F4F3EE] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        <div className="px-3 pb-2 text-[10px] font-mono uppercase tracking-[0.12em] text-[#6E6C66]">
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
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-[13px] transition-colors relative cursor-pointer border ${
                active
                  ? 'bg-[#F2F6F3] text-[#14532D] font-semibold border-[#D2E0D6]'
                  : 'text-[#6E6C66] hover:text-[#141413] hover:bg-[#F7F6F2] font-medium border-transparent'
              }`}
            >
              {active && (
                <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#166534]" />
              )}
              <span className="flex items-center gap-2.5 truncate">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-[#166534]' : 'text-[#8C887E]'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge !== null && item.badge !== undefined && item.badge > 0 && (
                <span
                  className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full leading-none ${
                    item.badgeAlert
                      ? 'bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]'
                      : active
                        ? 'bg-white text-[#14532D] border border-[#D2E0D6]'
                        : 'bg-[#F4F3EE] text-[#141413]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom: Quiet Alpine Pine Zero-Leak Shield + User Card */}
      <div className="p-3 space-y-2.5 border-t border-[#E5E3DC]">
        <button
          type="button"
          onClick={onOpenSecurityLab}
          className={`w-full text-left rounded-lg p-3 border transition-colors cursor-pointer ${
            networkMode === 'OFFICE'
              ? 'bg-[#F2F6F3] hover:bg-[#E8F1EB] border-[#D2E0D6]'
              : 'bg-[#FEF2F2] hover:bg-[#FEE2E2] border-[#FECACA]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#141413]">
              {networkMode === 'OFFICE' ? (
                <span className="w-2 h-2 rounded-full bg-[#166534]" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-[#B91C1C]" />
              )}
              Zero-Leak Shield
            </span>
            <span
              className={`text-[10px] font-mono font-bold ${
                networkMode === 'OFFICE' ? 'text-[#166534]' : 'text-[#B91C1C]'
              }`}
            >
              {networkMode === 'OFFICE' ? 'ACTIVE' : '403'}
            </span>
          </div>
          <p className="text-[11px] text-[#6E6C66] mt-1 leading-snug">
            0 raw PII in browser • Exports 403
          </p>
        </button>

        <div className="rounded-lg bg-white border border-[#E5E3DC] p-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-md bg-[#F4F3EE] border border-[#E5E3DC] text-[#141413] text-xs font-bold flex items-center justify-center shrink-0">
              {getInitials(user?.name)}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#141413] truncate">{user?.name}</div>
              <div className="text-[10px] text-[#6E6C66] truncate">
                {ROLE_LABELS[user?.role] || user?.role}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Sign out"
            className="p-1.5 rounded-md text-[#6E6C66] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors shrink-0 cursor-pointer"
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
            className="fixed inset-0 bg-[#141413]/30"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full shadow-xl">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
