import React from 'react';
import { Menu, ShieldCheck, ShieldAlert, SlidersHorizontal } from 'lucide-react';

export default function AppHeader({
  title,
  subtitle,
  networkMode,
  onOpenSecurityLab,
  onOpenMobileNav,
  rightSlot = null,
}) {
  return (
    <header className="sticky top-0 z-20 h-[64px] bg-[#F6F5F1]/90 backdrop-blur-md border-b border-[#E7E5DF] px-4 sm:px-6 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation"
          className="lg:hidden p-2 -ml-1 rounded-xl text-stone-600 hover:bg-white cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <h1 className="text-base font-extrabold text-[#0C111D] tracking-tight truncate">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs text-stone-500 truncate hidden sm:block">{subtitle}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {rightSlot}
        <button
          type="button"
          onClick={onOpenSecurityLab}
          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-2 border shadow-xs transition-all cursor-pointer ${
            networkMode === 'OFFICE'
              ? 'bg-white hover:bg-[#0C111D] text-[#0C111D] hover:text-white border-[#E2DFD7] hover:border-[#0C111D]'
              : 'bg-rose-600 hover:bg-rose-700 text-white border-rose-600'
          }`}
        >
          {networkMode === 'OFFICE' ? (
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          ) : (
            <ShieldAlert className="w-3.5 h-3.5 text-white" />
          )}
          <span>Security &amp; Demo Lab</span>
          <SlidersHorizontal className="w-3 h-3 opacity-60" />
        </button>
      </div>
    </header>
  );
}
