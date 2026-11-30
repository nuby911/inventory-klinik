import { useState, useEffect, useCallback } from 'react';
import { flushSync } from 'react-dom';

/**
 * Lazy-mounts formal A4 print portals only while printing (button click, Ctrl+P, or print media emulation)
 * so 500-row print DOM trees stay out of screen renders during search/filter/pagination.
 */
export function usePrintMode() {
  const [isPrinting, setIsPrinting] = useState(
    () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('print')?.matches)
  );

  useEffect(() => {
    document.body.classList.add('printing-report');
    const mql = window.matchMedia?.('print');
    const handleBeforePrint = () => flushSync(() => setIsPrinting(true));
    const handleAfterPrint = () => setIsPrinting(Boolean(mql?.matches));
    const handleMediaChange = (e) => setIsPrinting(e.matches);

    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('afterprint', handleAfterPrint);
    mql?.addEventListener?.('change', handleMediaChange);

    return () => {
      document.body.classList.remove('printing-report');
      window.removeEventListener('beforeprint', handleBeforePrint);
      window.removeEventListener('afterprint', handleAfterPrint);
      mql?.removeEventListener?.('change', handleMediaChange);
    };
  }, []);

  const triggerPrint = useCallback(() => {
    flushSync(() => setIsPrinting(true));
    window.print();
  }, []);

  return { isPrinting, triggerPrint };
}
