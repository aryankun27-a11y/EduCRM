import React from 'react';
import { Menu, ShieldAlert, SlidersHorizontal } from 'lucide-react';

export default function AppHeader({
  title,
  subtitle,
  networkMode,
  onOpenSecurityLab,
  onOpenMobileNav,
  rightSlot = null,
}) {
  return (
    <header className="sticky top-0 z-20 h-[60px] bg-[#F7F6F2]/95 backdrop-blur-sm border-b border-[#E5E3DC] px-4 sm:px-7 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation"
          className="lg:hidden p-2 -ml-1 rounded-lg text-[#6E6C66] hover:bg-white cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex flex-wrap items-baseline gap-x-3 min-w-0">
          <h1 className="text-lg font-extrabold text-[#141413] tracking-tight truncate">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs text-[#6E6C66] truncate hidden md:block">{subtitle}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {rightSlot}
        <button
          type="button"
          onClick={onOpenSecurityLab}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-2 border transition-colors cursor-pointer ${
            networkMode === 'OFFICE'
              ? 'bg-white hover:bg-[#F2F6F3] text-[#141413] border-[#E5E3DC] hover:border-[#C7DEC9]'
              : 'bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]'
          }`}
        >
          {networkMode === 'OFFICE' ? (
            <span className="w-2 h-2 rounded-full bg-[#166534]" />
          ) : (
            <ShieldAlert className="w-3.5 h-3.5 text-[#B91C1C]" />
          )}
          <span>Security &amp; Demo Lab</span>
          <SlidersHorizontal className="w-3 h-3 text-[#6E6C66]" />
        </button>
      </div>
    </header>
  );
}
