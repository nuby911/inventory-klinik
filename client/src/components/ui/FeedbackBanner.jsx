import React from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, X } from 'lucide-react';

const STYLES = {
  success: {
    box: 'bg-emerald-50 border-emerald-300 text-emerald-950',
    icon: CheckCircle2,
    iconColor: 'text-emerald-700',
    closeHover: 'text-emerald-800 hover:bg-emerald-100',
    role: 'status',
    live: 'polite'
  },
  error: {
    box: 'bg-rose-50 border-rose-300 text-rose-950',
    icon: AlertCircle,
    iconColor: 'text-rose-700',
    closeHover: 'text-rose-800 hover:bg-rose-100',
    role: 'alert',
    live: 'assertive'
  },
  warning: {
    box: 'bg-amber-50 border-amber-300 text-amber-950',
    icon: AlertTriangle,
    iconColor: 'text-amber-800',
    closeHover: 'text-amber-900 hover:bg-amber-100',
    role: 'status',
    live: 'polite'
  }
};

export default function FeedbackBanner({
  type = 'error',
  title,
  message,
  onDismiss,
  actions,
  className = ''
}) {
  if (!message && !title) return null;
  const cfg = STYLES[type] || STYLES.error;
  const Icon = cfg.icon;

  return (
    <div
      role={cfg.role}
      aria-live={cfg.live}
      className={`flex items-start justify-between gap-3 p-3.5 rounded-xl border text-sm leading-relaxed ${cfg.box} ${className}`}
    >
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${cfg.iconColor}`} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          {title && <div className="font-bold text-sm leading-snug">{title}</div>}
          {message && <div className="font-medium break-words">{message}</div>}
          {actions && <div className="mt-2 flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      </div>

      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup pemberitahuan"
          className={`p-1.5 min-w-[32px] min-h-[32px] rounded-lg transition-colors flex items-center justify-center shrink-0 ${cfg.closeHover}`}
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
