import React from 'react';

const DOT_TONES = {
  amber: 'bg-amber-500',
  rose: 'bg-rose-500',
  crimson: 'bg-rose-600',
  emerald: 'bg-emerald-500'
};

const ICON_TONES = {
  amber: 'text-amber-600',
  rose: 'text-rose-600',
  crimson: 'text-rose-600',
  emerald: 'text-emerald-600',
  neutral: 'text-slate-600'
};

/**
 * Shared Quiet Clinical KPI Card replacing 32 duplicated inline metric cards across 8 views.
 * Supports both default (2x2 mobile -> 4-col desktop) and compact (4-col single-row mobile strip) densities.
 */
export default function KpiCard({
  label,
  shortLabel,
  value,
  unit,
  badge,
  subtext,
  icon: Icon,
  alertTone = null,
  compact = false
}) {
  const dotClass = alertTone ? DOT_TONES[alertTone] : null;
  const iconClass = alertTone ? ICON_TONES[alertTone] : ICON_TONES.neutral;

  if (compact) {
    return (
      <div className="bg-white rounded-xl sm:rounded-2xl p-2 sm:p-4 border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 sm:gap-2 text-center sm:text-left">
        <div className="min-w-0">
          <div className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-tight sm:tracking-wider inline-flex items-center justify-center sm:justify-start gap-1 max-w-full">
            {dotClass && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} aria-hidden="true" />}
            {shortLabel ? (
              <>
                <span className="sm:hidden truncate">{shortLabel}</span>
                <span className="hidden sm:inline truncate">{label}</span>
              </>
            ) : (
              <span className="truncate">{label}</span>
            )}
          </div>
          <div className="text-lg sm:text-2xl font-bold text-slate-900 sm:mt-1 tabular-nums leading-tight">
            {value}
          </div>
          {subtext && (
            <p className="hidden sm:block text-xs text-slate-600 mt-0.5 truncate tabular-nums">{subtext}</p>
          )}
        </div>
        {Icon && (
          <div className="hidden sm:flex w-9 h-9 rounded-xl bg-slate-100 items-center justify-center shrink-0">
            <Icon className={`w-4 h-4 ${iconClass}`} aria-hidden="true" />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl sm:rounded-2xl p-3 sm:p-4 border border-slate-200 shadow-2xs flex items-center justify-between gap-2 min-w-0">
      <div className="space-y-0.5 sm:space-y-1 min-w-0">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1.5 max-w-full">
          {dotClass && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} aria-hidden="true" />}
          <span className="truncate">{label}</span>
        </span>
        <div className="flex items-baseline gap-1.5 flex-wrap">
          <span className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums leading-tight">
            {value}
          </span>
          {unit && <span className="text-xs text-slate-500">{unit}</span>}
          {badge && (
            <span className="text-[11px] font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded-full tabular-nums">
              {badge}
            </span>
          )}
        </div>
        {subtext && <p className="text-[11px] text-slate-600 leading-snug tabular-nums">{subtext}</p>}
      </div>
      {Icon && (
        <div className="hidden sm:flex w-9 h-9 rounded-xl bg-slate-100 items-center justify-center shrink-0">
          <Icon className={`w-4 h-4 ${iconClass}`} aria-hidden="true" />
        </div>
      )}
    </div>
  );
}
