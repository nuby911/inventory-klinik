import React, { useState, useEffect } from 'react';
import { Clock } from 'lucide-react';
import { formatDateID, formatTimeWIB } from '../../utils/dateUtils';

export default function LiveClock() {
  const [liveTime, setLiveTime] = useState(() => new Date());

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    let timer = null;

    const syncTimer = () => {
      const shouldTick = mq.matches && !document.hidden;
      if (shouldTick && !timer) {
        setLiveTime(new Date());
        timer = setInterval(() => setLiveTime(new Date()), 1000);
      } else if (!shouldTick && timer) {
        clearInterval(timer);
        timer = null;
      }
    };

    syncTimer();
    mq.addEventListener('change', syncTimer);
    document.addEventListener('visibilitychange', syncTimer);
    return () => {
      if (timer) clearInterval(timer);
      mq.removeEventListener('change', syncTimer);
      document.removeEventListener('visibilitychange', syncTimer);
    };
  }, []);

  return (
    <div className="flex items-center justify-between sm:justify-start gap-2.5 bg-black/20 border border-white/15 rounded-lg px-3 py-1.5 w-full sm:w-auto shrink-0">
      <div className="flex items-center gap-1.5 min-w-0">
        <Clock className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
        <span className="text-xs font-medium text-white truncate">
          {formatDateID(liveTime, 'full')}
        </span>
      </div>
      <div className="flex items-center gap-1.5 pl-2.5 border-l border-white/20 shrink-0">
        <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" aria-hidden="true" />
        <span className="font-mono text-emerald-200 font-semibold text-xs tabular-nums">
          {formatTimeWIB(liveTime, true)}
        </span>
      </div>
    </div>
  );
}
