import React from 'react';

const PRESCRIPTION_STATUS_MAP = {
  pending: {
    label: 'Menunggu',
    longLabel: 'Menunggu di Apotek',
    classes: 'bg-amber-50 text-amber-900 border-amber-300',
    dot: 'bg-amber-600'
  },
  preparing: {
    label: 'Diracik',
    longLabel: 'Sedang Diracik',
    classes: 'bg-[#e8f2fc] text-[#0f3d6b] border-[#b7d6f4]',
    dot: 'bg-[#155ea3]'
  },
  completed: {
    label: 'Selesai',
    longLabel: 'Selesai Diserahkan',
    classes: 'bg-emerald-50 text-emerald-900 border-emerald-300',
    dot: 'bg-emerald-600'
  },
  cancelled: {
    label: 'Dibatalkan',
    longLabel: 'Dibatalkan',
    classes: 'bg-rose-50 text-rose-900 border-rose-300',
    dot: 'bg-rose-600'
  }
};

const STOCK_STATUS_MAP = {
  Aman: {
    label: 'Aman',
    classes: 'bg-emerald-50 text-emerald-900 border-emerald-300'
  },
  Menipis: {
    label: 'Menipis',
    classes: 'bg-amber-50 text-amber-900 border-amber-300'
  },
  Kritis: {
    label: 'Kritis',
    classes: 'bg-rose-50 text-rose-900 border-rose-300'
  },
  Habis: {
    label: 'Habis',
    classes: 'bg-slate-200 text-slate-900 border-slate-300'
  }
};

export function PrescriptionStatusBadge({ status, verbose = false, showDot = false }) {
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
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${cfg.classes}`}
    >
      {cfg.label}
    </span>
  );
}
