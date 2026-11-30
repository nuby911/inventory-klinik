import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Printer,
  Download,
  RefreshCw,
  Boxes,
  AlertTriangle,
  CalendarClock,
  ArrowLeftRight,
  PackagePlus,
  Warehouse,
  Search,
  CheckCircle2
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/useAuth';
import { getCurrentLocalDateString, formatDateTimeWIB } from '../../utils/dateUtils';
import { formatRackLabel } from '../../utils/brandConfig';
import { StockStatusBadge } from '../ui/StatusBadge';
import FeedbackBanner from '../ui/FeedbackBanner';
import PaginationBar from '../ui/PaginationBar';
import OfficialLogisticsPrintSheet from './OfficialLogisticsPrintSheet';

const PAGE_SIZE = 15;

export default function LogisticsReportView() {
  const { currentUser } = useAuth();
  const [period, setPeriod] = useState('monthly');
  const [selectedDate, setSelectedDate] = useState(() => getCurrentLocalDateString());

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [reportData, setReportData] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [stockFilter, setStockFilter] = useState('all'); // 'all' | 'reorder' | 'active_movement'
  const [currentPage, setCurrentPage] = useState(1);
  const [errorMessage, setErrorMessage] = useState(null);

  const loadReport = useCallback(async (targetPeriod, targetDate) => {
    const res = await api.getLogisticsReport({
      period: targetPeriod,
      date: targetDate
    });
    return res?.data || null;
  }, []);

  useEffect(() => {
    let active = true;
    loadReport(period, selectedDate)
      .then((data) => {
        if (!active) return;
        if (data) setReportData(data);
        setErrorMessage(null);
      })
      .catch((err) => {
        if (!active) return;
        console.error('Gagal mengambil laporan logistik:', err);
        setErrorMessage(err.message || 'Gagal memuat laporan logistik');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [loadReport, period, selectedDate]);

  const handleManualRefresh = useCallback(async () => {
    setRefreshing(true);
    setErrorMessage(null);
    try {
      const data = await loadReport(period, selectedDate);
      if (data) setReportData(data);
    } catch (err) {
      setErrorMessage(err.message || 'Gagal memuat laporan logistik');
    } finally {
      setRefreshing(false);
    }
  }, [loadReport, period, selectedDate]);

  // Activate formal monochrome A4 print portal while active
  useEffect(() => {
    document.body.classList.add('printing-report');
    return () => {
      document.body.classList.remove('printing-report');
    };
  }, []);

  const metrics = reportData?.metrics || {
    totalMedicines: 0,
    totalSellableUnits: 0,
    outOfStockCount: 0,
    criticalStockCount: 0,
    lowStockCount: 0,
    reorderNeededCount: 0,
    nearExpiryBatchCount: 0,
    expiredBatchCount: 0,
    expiredStockUnits: 0,
    receivedBatchCount: 0,
    receivedUnitsTotal: 0,
    dispensedUnitsTotal: 0,
    dispensedEventsCount: 0
  };

  const signatories = reportData?.signatories || {};
  const reorderList = useMemo(() => reportData?.reorderList || [], [reportData]);
  const receivedBatches = useMemo(() => reportData?.receivedBatches || [], [reportData]);
  const expiryAudit = useMemo(() => reportData?.expiryAudit || [], [reportData]);
  const inventoryMovement = useMemo(() => reportData?.inventoryMovement || [], [reportData]);

  const filteredMovement = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return inventoryMovement.filter((m) => {
      if (stockFilter === 'reorder' && m.stockStatus === 'Aman') return false;
      if (stockFilter === 'active_movement' && (m.dispensed_in_period || 0) <= 0) return false;
      if (!q) return true;
      return (
        m.name?.toLowerCase().includes(q) ||
        m.code?.toLowerCase().includes(q) ||
        m.rack_location?.toLowerCase().includes(q) ||
        m.category?.toLowerCase().includes(q)
      );
    });
  }, [inventoryMovement, searchQuery, stockFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredMovement.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedMovement = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredMovement.slice(start, start + PAGE_SIZE);
  }, [filteredMovement, safePage]);

  const getPeriodLabel = () => {
    if (period === 'daily') return `Harian (${selectedDate})`;
    if (period === 'weekly') return `Mingguan (7 Hari s.d. ${selectedDate})`;
    if (period === 'monthly') return `Bulanan (${selectedDate.slice(0, 7)})`;
    return 'Semua Data';
  };

  const handleExportCSV = () => {
    if (!inventoryMovement.length) {
      setErrorMessage('Tidak ada data inventori untuk diekspor.');
      return;
    }

    const sanitizeCSV = (val) => {
      if (val === null || val === undefined || val === '') return '-';
      const withoutControl = Array.from(String(val))
        .filter((ch) => {
          const code = ch.charCodeAt(0);
          return code >= 32 || code === 9 || code === 10 || code === 13;
        })
        .join('');
      const cleaned = withoutControl.replace(/[\r\n]+/g, ' ').trim();
      if (!cleaned || cleaned === '-') return '-';
      const guarded = /^[=+\-@|]/.test(cleaned) ? `'${cleaned}` : cleaned;
      return guarded.replace(/"/g, '""');
    };

    const headers = [
      'No',
      'Kode Obat',
      'Nama Sediaan Obat',
      'Kategori',
      'Lokasi Rak',
      'Satuan Dasar',
      'Keluar Periode Ini',
      'Stok Layak Jual',
      'Stok Karantina (ED)',
      'Batas Minimum',
      'Status Stok',
      'Saran Order',
      'Rincian Kemasan'
    ];

    const rows = inventoryMovement.map((m, idx) => [
      idx + 1,
      `"${sanitizeCSV(m.code)}"`,
      `"${sanitizeCSV(m.name)}"`,
      `"${sanitizeCSV(m.category)}"`,
      `"${sanitizeCSV(formatRackLabel(m.rack_location))}"`,
      `"${sanitizeCSV(m.base_unit)}"`,
      m.dispensed_in_period || 0,
      m.sellable_stock || 0,
      m.expired_stock || 0,
      m.min_stock_alert || 0,
      `"${sanitizeCSV(m.stockStatus)}"`,
      m.recommendedOrderQty || 0,
      `"${sanitizeCSV(m.breakdownText)}"`
    ]);

    const csvBody = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvBody], { type: 'text/csv;charset=utf-8;' });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = `Laporan_Logistik_Klinik_El_Medika_${period}_${selectedDate}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  };

  const handlePrint = () => {
    window.print();
  };

  const periodOptions = [
    { id: 'daily', label: 'Harian', shortLabel: 'Harian' },
    { id: 'weekly', label: 'Mingguan', shortLabel: 'Minggu' },
    { id: 'monthly', label: 'Bulanan', shortLabel: 'Bulan' },
    { id: 'all', label: 'Semua Periode', shortLabel: 'Semua' }
  ];

  const totalExpiryAlerts = (metrics.nearExpiryBatchCount || 0) + (metrics.expiredBatchCount || 0);

  return (
    <div className="space-y-3.5 sm:space-y-6 pb-8">
      {/* Header & Controls Bar */}
      <div className="bg-white rounded-2xl p-3.5 sm:p-5 border border-slate-200 shadow-2xs no-print">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-4">
          <div className="lg:hidden flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600 truncate">
              Periode:{' '}
              <strong className="font-bold text-[#0f3d6b]">{getPeriodLabel()}</strong>
            </span>
          </div>

          <div className="hidden lg:block min-w-0">
            <h2 className="text-xl font-bold text-[#0f3d6b] tracking-tight">
              Laporan Logistik &amp; Inventori Obat
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Rekap pengadaan stok, batch masuk, audit kedaluwarsa (FEFO), &amp; posisi rak periode:{' '}
              <span className="font-semibold text-[#155ea3]">{getPeriodLabel()}</span>
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-nowrap items-center gap-2 sm:gap-2.5 w-full sm:w-auto shrink-0">
            <button
              type="button"
              onClick={handlePrint}
              className="justify-center inline-flex items-center gap-1.5 sm:gap-2 min-h-[42px] sm:min-h-[40px] px-3 sm:px-4 py-2 rounded-xl bg-white border border-[#155ea3] text-[#155ea3] hover:bg-blue-50 text-xs sm:text-sm font-semibold shadow-2xs transition-[background-color,transform] duration-150 active:scale-[0.97] cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Cetak Laporan</span>
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              className="justify-center inline-flex items-center gap-1.5 sm:gap-2 min-h-[42px] sm:min-h-[40px] px-3 sm:px-4 py-2 rounded-xl bg-[#155ea3] hover:bg-[#0f3d6b] text-white text-xs sm:text-sm font-semibold shadow-xs transition-[background-color,transform] duration-150 active:scale-[0.97] cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Unduh CSV</span>
            </button>
          </div>
        </div>

        {/* Filter Period Bar */}
        <div className="mt-3 sm:mt-4 pt-3 sm:pt-4 border-t border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-3">
          <div
            className="grid grid-cols-4 md:inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200 w-full md:w-auto"
            role="group"
            aria-label="Pilih periode laporan logistik"
          >
            {periodOptions.map((opt) => {
              const active = period === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setPeriod(opt.id);
                    setCurrentPage(1);
                  }}
                  className={`min-h-[38px] sm:min-h-[36px] px-1.5 sm:px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.97] cursor-pointer whitespace-nowrap text-center ${
                    active
                      ? 'bg-white text-[#0f3d6b] shadow-xs'
                      : 'text-slate-600 hover:text-[#0f3d6b]'
                  }`}
                >
                  <span className="sm:hidden">{opt.shortLabel}</span>
                  <span className="hidden sm:inline">{opt.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto">
            <label
              htmlFor="logistics-report-date-picker"
              className="text-xs sm:text-sm font-medium text-slate-700 whitespace-nowrap"
            >
              Tanggal:
            </label>
            <input
              id="logistics-report-date-picker"
              type="date"
              value={selectedDate}
              onChange={(e) => {
                setSelectedDate(e.target.value);
                setCurrentPage(1);
              }}
              className="flex-1 md:flex-initial min-h-[40px] bg-white border border-slate-300 text-slate-900 text-sm rounded-xl px-3 py-1.5 font-medium focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
            />
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={refreshing || loading}
              aria-label="Perbarui laporan logistik"
              title="Perbarui Data"
              className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 transition-[background-color,transform] duration-150 active:scale-[0.96] cursor-pointer shrink-0 disabled:opacity-60"
            >
              <RefreshCw
                className={`w-4 h-4 ${refreshing || loading ? 'animate-spin text-[#155ea3]' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      </div>

      {errorMessage && (
        <div className="no-print">
          <FeedbackBanner
            type="error"
            message={errorMessage}
            onDismiss={() => setErrorMessage(null)}
          />
        </div>
      )}

      {/* 4 Summary KPI Cards (2x2 on mobile, 4-col on desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
        <div className="bg-white rounded-xl sm:rounded-2xl p-3 sm:p-4 border border-slate-200 shadow-2xs flex items-center justify-between gap-2">
          <div className="space-y-0.5 sm:space-y-1 min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block truncate">
              Master Obat
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums leading-tight">
                {metrics.totalMedicines}
              </span>
              <span className="text-xs text-slate-500">sediaan</span>
            </div>
            <p className="text-[11px] text-slate-600 leading-snug tabular-nums">
              {(metrics.totalSellableUnits || 0).toLocaleString('id-ID')} unit layak jual
            </p>
          </div>
          <div className="hidden sm:flex w-9 h-9 rounded-xl bg-slate-100 text-slate-600 items-center justify-center shrink-0">
            <Boxes className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>

        <div className="bg-white rounded-xl sm:rounded-2xl p-3 sm:p-4 border border-slate-200 shadow-2xs flex items-center justify-between gap-2">
          <div className="space-y-0.5 sm:space-y-1 min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1.5 max-w-full">
              {metrics.reorderNeededCount > 0 && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">Perlu Pengadaan</span>
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums leading-tight">
                {metrics.reorderNeededCount}
              </span>
              <span className="text-xs text-slate-500">obat</span>
            </div>
            <p className="text-[11px] text-slate-600 leading-snug tabular-nums">
              {metrics.outOfStockCount} habis · {metrics.criticalStockCount} kritis · {metrics.lowStockCount} tipis
            </p>
          </div>
          <div className="hidden sm:flex w-9 h-9 rounded-xl bg-slate-100 text-slate-600 items-center justify-center shrink-0">
            <AlertTriangle
              className={`w-4 h-4 ${metrics.reorderNeededCount > 0 ? 'text-amber-600' : 'text-slate-600'}`}
              aria-hidden="true"
            />
          </div>
        </div>

        <div className="bg-white rounded-xl sm:rounded-2xl p-3 sm:p-4 border border-slate-200 shadow-2xs flex items-center justify-between gap-2">
          <div className="space-y-0.5 sm:space-y-1 min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1.5 max-w-full">
              {totalExpiryAlerts > 0 && (
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    metrics.expiredBatchCount > 0 ? 'bg-rose-500' : 'bg-amber-500'
                  }`}
                  aria-hidden="true"
                />
              )}
              <span className="truncate">Peringatan ED</span>
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums leading-tight">
                {totalExpiryAlerts}
              </span>
              <span className="text-xs text-slate-500">batch</span>
            </div>
            <p className="text-[11px] text-slate-600 leading-snug tabular-nums">
              {metrics.nearExpiryBatchCount} ED ≤60h · {metrics.expiredBatchCount} karantina
            </p>
          </div>
          <div className="hidden sm:flex w-9 h-9 rounded-xl bg-slate-100 text-slate-600 items-center justify-center shrink-0">
            <CalendarClock
              className={`w-4 h-4 ${
                metrics.expiredBatchCount > 0
                  ? 'text-rose-600'
                  : totalExpiryAlerts > 0
                  ? 'text-amber-600'
                  : 'text-slate-600'
              }`}
              aria-hidden="true"
            />
          </div>
        </div>

        <div className="bg-white rounded-xl sm:rounded-2xl p-3 sm:p-4 border border-slate-200 shadow-2xs flex items-center justify-between gap-2">
          <div className="space-y-0.5 sm:space-y-1 min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block truncate">
              Mutasi Periode
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums leading-tight">
                {metrics.receivedBatchCount}
              </span>
              <span className="text-xs text-slate-500">batch masuk</span>
            </div>
            <p className="text-[11px] text-slate-600 leading-snug tabular-nums">
              Keluar FEFO:{' '}
              <strong className="text-slate-800">
                {(metrics.dispensedUnitsTotal || 0).toLocaleString('id-ID')}
              </strong>{' '}
              unit
            </p>
          </div>
          <div className="hidden sm:flex w-9 h-9 rounded-xl bg-slate-100 text-slate-600 items-center justify-center shrink-0">
            <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* Section I & III: Reorder List & Expiry Audit */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 sm:gap-6 items-start">
        {/* Bagian I: Daftar Obat Perlu Pengadaan (Reorder) */}
        <div className="bg-white rounded-2xl p-3.5 sm:p-5 border border-slate-200 shadow-2xs space-y-3">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle
                className={`w-4 h-4 shrink-0 ${reorderList.length > 0 ? 'text-amber-600' : 'text-slate-500'}`}
                aria-hidden="true"
              />
              <h3 className="text-sm font-bold text-slate-900 truncate">
                Daftar Obat Perlu Pengadaan
              </h3>
            </div>
            <span className="text-xs font-semibold text-slate-600 tabular-nums shrink-0">
              {reorderList.length} item
            </span>
          </div>

          {reorderList.length === 0 ? (
            <div className="py-8 text-center text-slate-600 text-sm space-y-1.5">
              <CheckCircle2 className="w-6 h-6 text-slate-400 mx-auto" aria-hidden="true" />
              <p className="font-medium text-slate-800">Semua stok berada di atas batas aman.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto pr-0.5">
              {reorderList.map((med) => (
                <div key={med.id} className="py-2.5 flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-slate-900 truncate">{med.name}</div>
                    <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                      <span className="font-mono">{med.code}</span> · {formatRackLabel(med.rack_location)} · Min:{' '}
                      {med.min_stock_alert}
                    </div>
                  </div>
                  <div className="text-right shrink-0 space-y-1">
                    <div className="flex items-center justify-end gap-1.5">
                      <span className="text-xs font-bold text-slate-900 tabular-nums">
                        {med.sellable_stock} {med.base_unit}
                      </span>
                      <StockStatusBadge status={med.stockStatus} />
                    </div>
                    <div className="text-[11px] font-semibold text-slate-600 tabular-nums">
                      Saran order:{' '}
                      <span className="text-slate-900">
                        +{med.recommendedOrderQty} {med.base_unit}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Bagian III: Audit Kedaluwarsa & Karantina (FEFO) */}
        <div className="bg-white rounded-2xl p-3.5 sm:p-5 border border-slate-200 shadow-2xs space-y-3">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
            <div className="flex items-center gap-2 min-w-0">
              <CalendarClock className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
              <h3 className="text-sm font-bold text-slate-900 truncate">
                Audit Kedaluwarsa &amp; Karantina (≤ 60 Hari)
              </h3>
            </div>
            <span className="text-xs font-semibold text-slate-600 tabular-nums shrink-0">
              {expiryAudit.length} batch
            </span>
          </div>

          {expiryAudit.length === 0 ? (
            <div className="py-8 text-center text-slate-600 text-sm space-y-1.5">
              <CheckCircle2 className="w-6 h-6 text-slate-400 mx-auto" aria-hidden="true" />
              <p className="font-medium text-slate-800">
                Tidak ada batch kedaluwarsa atau mendekati ED (&lt;60 hari).
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto pr-0.5">
              {expiryAudit.map((b) => (
                <div key={b.id} className="py-2.5 flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-slate-900 truncate">
                      {b.medicine_name}
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5 font-mono truncate">
                      {b.batch_number} · {formatRackLabel(b.rack_location)}
                    </div>
                  </div>
                  <div className="text-right shrink-0 space-y-1">
                    <div className="flex items-center justify-end gap-1.5">
                      <span className="text-xs font-bold text-slate-900 tabular-nums">
                        {b.stock_qty} {b.base_unit}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap tabular-nums ${
                          b.isExpired
                            ? 'bg-rose-50/80 text-rose-800 border-rose-200'
                            : b.daysUntilExpiry <= 30
                            ? 'bg-amber-50/80 text-amber-900 border-amber-200'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            b.isExpired
                              ? 'bg-rose-500'
                              : b.daysUntilExpiry <= 30
                              ? 'bg-amber-500'
                              : 'bg-slate-400'
                          }`}
                          aria-hidden="true"
                        />
                        <span>
                          {b.isExpired
                            ? 'Karantina ED'
                            : b.daysUntilExpiry === 0
                            ? 'ED Hari Ini'
                            : `${b.daysUntilExpiry} hari`}
                        </span>
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-600 tabular-nums">
                      ED: {b.expired_date}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bagian II: Rekap Penerimaan Batch Masuk (Restock) */}
      <div className="bg-white rounded-2xl p-3.5 sm:p-5 border border-slate-200 shadow-2xs space-y-3 sm:space-y-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2 min-w-0">
            <PackagePlus className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 truncate">
                Penerimaan Batch Masuk ({receivedBatches.length} Batch)
              </h3>
              <p className="hidden sm:block text-xs text-slate-600 mt-0.5">
                Rekapitulasi barang datang (restock) yang dicatat ke gudang pada periode terpilih
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold text-slate-800 bg-slate-100 border border-slate-200 px-2.5 py-0.5 rounded-full tabular-nums shrink-0">
            +{(metrics.receivedUnitsTotal || 0).toLocaleString('id-ID')} unit
          </span>
        </div>

        {receivedBatches.length === 0 ? (
          <div className="py-8 text-center text-slate-600 text-sm">
            Belum ada penerimaan batch masuk pada periode {getPeriodLabel()}.
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="divide-y divide-slate-200 sm:hidden">
              {receivedBatches.map((b) => (
                <div key={b.id} className="py-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-xs text-slate-800 tabular-nums">
                      {b.batch_number}
                    </span>
                    <span className="text-xs font-semibold text-slate-800 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full tabular-nums">
                      +{b.received_qty} {b.base_unit}
                    </span>
                  </div>
                  <div className="font-semibold text-sm text-slate-900">{b.medicine_name}</div>
                  <div className="text-xs text-slate-600 flex flex-wrap items-center justify-between gap-1">
                    <span>
                      {b.distributor || 'Supplier Utama'} · {formatRackLabel(b.rack_location)}
                    </span>
                    <span className="font-mono tabular-nums">ED: {b.expired_date}</span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                    Masuk: {formatDateTimeWIB(b.created_at)}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 uppercase tracking-wider">
                    <th className="py-2.5 px-3 whitespace-nowrap">Waktu Masuk</th>
                    <th className="py-2.5 px-3">Nama Obat</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">No. Batch</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Tgl. ED</th>
                    <th className="py-2.5 px-3">Distributor</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Rak</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Jumlah Masuk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {receivedBatches.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-700 whitespace-nowrap tabular-nums">
                        {formatDateTimeWIB(b.created_at)}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900">{b.medicine_name}</div>
                        <div className="text-xs font-mono text-slate-600">{b.medicine_code}</div>
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-slate-800 whitespace-nowrap tabular-nums">
                        {b.batch_number}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-800 whitespace-nowrap tabular-nums">
                        {b.expired_date}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {b.distributor || 'Supplier Utama'}
                      </td>
                      <td className="py-2.5 px-3 text-xs font-semibold text-slate-700 whitespace-nowrap">
                        {formatRackLabel(b.rack_location)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums">
                        +{b.received_qty} {b.base_unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Bagian IV: Posisi Stok & Rekap Pergerakan Keluar per Rak */}
      <div className="bg-white rounded-2xl p-3.5 sm:p-5 border border-slate-200 shadow-2xs space-y-3 sm:space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Warehouse className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 truncate">
                Posisi Stok &amp; Pergerakan Keluar per Rak ({filteredMovement.length})
              </h3>
              <p className="hidden sm:block text-xs text-slate-600 mt-0.5">
                Rekap pergerakan unit keluar (FEFO) dan sisa stok layak jual per lokasi rak gudang
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2 no-print">
            <div
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
              role="group"
              aria-label="Filter posisi stok"
            >
              {[
                { id: 'all', label: 'Semua' },
                { id: 'reorder', label: 'Perlu Order' },
                { id: 'active_movement', label: 'Ada Keluar' }
              ].map((tab) => {
                const active = stockFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setStockFilter(tab.id);
                      setCurrentPage(1);
                    }}
                    className={`shrink-0 whitespace-nowrap min-h-[36px] px-3 py-1 rounded-full text-xs font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer ${
                      active
                        ? 'bg-[#155ea3] text-white shadow-2xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-64">
              <Search
                className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Cari kode obat, nama obat, atau rak"
                placeholder="Cari obat, kode, atau rak..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full min-h-[38px] pl-9 pr-3 py-1.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-500 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
              />
            </div>
          </div>
        </div>

        {/* Mobile Cards */}
        <div className="divide-y divide-slate-200 sm:hidden">
          {paginatedMovement.length === 0 ? (
            <div className="py-8 text-center text-slate-600 text-sm">
              Tidak ada sediaan yang sesuai filter.
            </div>
          ) : (
            paginatedMovement.map((m) => (
              <div key={m.id} className="py-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-xs text-[#155ea3] tabular-nums">
                    {m.code} · {formatRackLabel(m.rack_location)}
                  </span>
                  <StockStatusBadge status={m.stockStatus} />
                </div>
                <div className="font-semibold text-sm text-slate-900">{m.name}</div>
                <div className="flex items-center justify-between gap-2 text-xs pt-1">
                  <span className="text-slate-600 tabular-nums">
                    Keluar periode:{' '}
                    <strong className="text-slate-900">
                      {m.dispensed_in_period} {m.base_unit}
                    </strong>
                  </span>
                  <span className="font-bold text-[#0f3d6b] tabular-nums">
                    Sisa: {m.sellable_stock} {m.base_unit}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500">{m.breakdownText}</div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 uppercase tracking-wider">
                <th className="py-3 px-3 whitespace-nowrap">Kode</th>
                <th className="py-3 px-3">Nama Sediaan Obat</th>
                <th className="py-3 px-3 whitespace-nowrap">Rak</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Keluar Periode</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Stok Layak Jual</th>
                <th className="py-3 px-3 text-center whitespace-nowrap">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedMovement.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-600 text-sm">
                    Tidak ada sediaan yang sesuai kriteria filter.
                  </td>
                </tr>
              ) : (
                paginatedMovement.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-700 text-xs whitespace-nowrap tabular-nums">
                      {m.code}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900">{m.name}</div>
                      <div className="text-xs text-slate-600 capitalize">{m.category || 'Obat'}</div>
                    </td>
                    <td className="py-2.5 px-3 text-xs font-semibold text-slate-700 whitespace-nowrap">
                      {formatRackLabel(m.rack_location)}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap tabular-nums">
                      <span
                        className={`font-semibold ${
                          m.dispensed_in_period > 0 ? 'text-slate-900' : 'text-slate-400'
                        }`}
                      >
                        {m.dispensed_in_period} {m.base_unit}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums">
                      <div className="font-bold text-slate-900 whitespace-nowrap">
                        {m.sellable_stock} {m.base_unit}
                      </div>
                      <div className="text-xs text-slate-600">{m.breakdownText}</div>
                    </td>
                    <td className="py-2.5 px-3 text-center whitespace-nowrap">
                      <StockStatusBadge status={m.stockStatus} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="no-print">
          <PaginationBar
            currentPage={safePage}
            totalPages={totalPages}
            totalItems={filteredMovement.length}
            pageSize={PAGE_SIZE}
            onPageChange={setCurrentPage}
            itemLabel="sediaan"
          />
        </div>
      </div>

      {/* Dedicated Monochrome A4 Formal Logistics Print Document Portal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div id="report-print-root" aria-hidden="true">
            <OfficialLogisticsPrintSheet
              periodLabel={getPeriodLabel()}
              currentUser={currentUser}
              metrics={metrics}
              reorderList={reorderList}
              receivedBatches={receivedBatches}
              expiryAudit={expiryAudit}
              inventoryMovement={inventoryMovement}
              signatories={signatories}
            />
          </div>,
          document.body
        )}
    </div>
  );
}
