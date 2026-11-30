import React from 'react';

const PRESCRIPTION_STATUS_MAP = {
  pending: {
    label: 'Menunggu',
    longLabel: 'Menunggu di Apotek',
    classes: 'bg-white text-slate-700 border-slate-200',
    dot: 'bg-amber-500'
  },
  preparing: {
    label: 'Diracik',
    longLabel: 'Sedang Diracik',
    classes: 'bg-white text-slate-800 border-slate-200',
    dot: 'bg-[#155ea3]'
  },
  completed: {
    label: 'Selesai',
    longLabel: 'Selesai Diserahkan',
    classes: 'bg-white text-slate-700 border-slate-200',
    dot: 'bg-emerald-500'
  },
  cancelled: {
    label: 'Dibatalkan',
    longLabel: 'Dibatalkan',
    classes: 'bg-rose-50/80 text-rose-800 border-rose-200',
    dot: 'bg-rose-500'
  }
};

const STOCK_STATUS_MAP = {
  Aman: {
    label: 'Aman',
    classes: 'bg-white text-slate-700 border-slate-200',
    dot: 'bg-emerald-500'
  },
  Menipis: {
    label: 'Menipis',
    classes: 'bg-amber-50/80 text-amber-900 border-amber-200',
    dot: 'bg-amber-500'
  },
  Kritis: {
    label: 'Kritis',
    classes: 'bg-rose-50/80 text-rose-800 border-rose-200',
    dot: 'bg-rose-500'
  },
  Habis: {
    label: 'Habis',
    classes: 'bg-slate-100 text-slate-800 border-slate-300',
    dot: 'bg-rose-600'
  }
};

export function PrescriptionStatusBadge({ status, verbose = false, showDot = true }) {
  const cfg = PRESCRIPTION_STATUS_MAP[status] || PRESCRIPTION_STATUS_MAP.pending;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${cfg.classes}`}
    >
      {showDot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cfg.dot}`} aria-hidden="true" />}
      <span>{verbose ? cfg.longLabel : cfg.label}</span>
    </span>
  );
}

export function StockStatusBadge({ status }) {
  const cfg = STOCK_STATUS_MAP[status] || STOCK_STATUS_MAP.Aman;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${cfg.classes}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cfg.dot}`} aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
