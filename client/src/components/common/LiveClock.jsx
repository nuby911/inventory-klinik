import React, { useState, useEffect } from 'react';
import { Clock } from 'lucide-react';
import { formatDateID, formatTimeWIB } from '../../utils/dateUtils';

export default function LiveClock() {
  const [liveTime, setLiveTime] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setLiveTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="flex items-center justify-between sm:justify-start gap-2 bg-black/25 hover:bg-black/35 border border-white/20 rounded-xl px-2.5 sm:px-3.5 py-1.5 backdrop-blur-md shadow-xs transition w-full sm:w-auto">
      <div className="flex items-center gap-1.5 min-w-0">
        <Clock className="w-3.5 sm:w-4 h-3.5 sm:h-4 text-emerald-400 shrink-0 animate-pulse" />
        <span className="text-[11px] sm:text-xs font-semibold text-white truncate">
          {formatDateID(liveTime, 'full')}
        </span>
      </div>
      <div className="flex items-center gap-1.5 pl-2 border-l border-white/20 shrink-0">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping hidden xs:inline-block" />
        <span className="font-mono text-emerald-300 font-bold text-xs tracking-wider">
          {formatTimeWIB(liveTime, true)}
        </span>
      </div>
    </div>
  );
}
