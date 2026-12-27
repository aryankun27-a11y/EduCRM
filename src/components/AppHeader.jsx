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
    <header className="sticky top-0 z-20 h-[60px] bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation"
          className="lg:hidden p-2 -ml-1 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <h1 className="text-sm sm:text-base font-bold text-slate-950 tracking-tight truncate">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs text-slate-500 truncate hidden sm:block">{subtitle}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {rightSlot}
        <button
          type="button"
          onClick={onOpenSecurityLab}
          className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-2 border transition-all cursor-pointer ${
            networkMode === 'OFFICE'
              ? 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200/90'
              : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-300'
          }`}
        >
          {networkMode === 'OFFICE' ? (
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          ) : (
            <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
          )}
          <span>Security &amp; Demo Lab</span>
          <SlidersHorizontal className="w-3 h-3 text-slate-400" />
        </button>
      </div>
    </header>
  );
}
