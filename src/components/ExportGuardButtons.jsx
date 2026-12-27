import React from 'react';
import { Download, ShieldBan } from 'lucide-react';

export default function ExportGuardButtons({ onAttemptExport, busy }) {
  return (
    <div className="inline-flex items-center gap-1.5">
      <button
        type="button"
        disabled={busy}
        onClick={() => onAttemptExport('csv')}
        title="Bulk CSV export is blocked under DPDP Anti-Exfiltration Policy (returns HTTP 403 + logs audit alert)"
        className="px-2.5 py-1.5 rounded text-xs font-medium bg-white hover:bg-red-50 text-slate-700 hover:text-red-800 border border-slate-300 hover:border-red-300 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
        Export CSV
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => onAttemptExport('json')}
        title="Bulk JSON export is blocked under DPDP Anti-Exfiltration Policy (returns HTTP 403 + logs audit alert)"
        className="px-2.5 py-1.5 rounded text-xs font-medium bg-white hover:bg-red-50 text-slate-700 hover:text-red-800 border border-slate-300 hover:border-red-300 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
      >
        <ShieldBan className="w-3.5 h-3.5" />
        Export JSON
      </button>
    </div>
  );
}
