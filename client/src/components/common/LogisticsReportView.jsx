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
  CheckCircle2,
  Wallet
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/useAuth';
import { getCurrentLocalDateString, formatDateTimeWIB } from '../../utils/dateUtils';
import {
  BRAND,
  REPORT_PERIOD_OPTIONS,
  formatReportPeriodLabel,
  formatRackLabel,
  formatRupiah,
  exportToCsv
} from '../../utils/brandConfig';
import { usePagination } from '../../hooks/usePagination';
import { usePrintMode } from '../../hooks/usePrintMode';
import { StockStatusBadge } from '../ui/StatusBadge';
import KpiCard from '../ui/KpiCard';
import FeedbackBanner from '../ui/FeedbackBanner';
import PaginationBar from '../ui/PaginationBar';
import OfficialLogisticsPrintSheet from './OfficialLogisticsPrintSheet';

const PAGE_SIZE = 15;
const EMPTY_METRICS = {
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
  dispensedEventsCount: 0,
  totalInventoryBuyValue: 0,
  totalInventorySellValue: 0,
  totalInventoryMargin: 0,
  estimatedDispensedBuyValue: 0,
  estimatedDispensedSellValue: 0,
  unpricedMedicineCount: 0
};

const STOCK_FILTER_TABS = [
  { id: 'all', label: 'Semua' },
  { id: 'reorder', label: 'Perlu Order' },
  { id: 'active_movement', label: 'Ada Keluar' }
];

export default function LogisticsReportView() {
  const { currentUser } = useAuth();
  const [period, setPeriod] = useState('monthly');
  const [selectedDate, setSelectedDate] = useState(() => getCurrentLocalDateString());

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [reportData, setReportData] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [stockFilter, setStockFilter] = useState('all');
  const [errorMessage, setErrorMessage] = useState(null);
  const { isPrinting, triggerPrint } = usePrintMode();

  const loadReport = useCallback(async (targetPeriod, targetDate) => {
    const res = await api.getLogisticsReport({ period: targetPeriod, date: targetDate });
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

  const metrics = reportData?.metrics || EMPTY_METRICS;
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

  const {
    currentPage: safePage,
    setCurrentPage,
    totalPages,
    paginatedItems: paginatedMovement
  } = usePagination(filteredMovement, PAGE_SIZE);

  const periodLabel = formatReportPeriodLabel(period, selectedDate);

  const handleExportCSV = () => {
    if (!inventoryMovement.length) {
      setErrorMessage('Tidak ada data inventori untuk diekspor.');
      return;
    }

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
      'Rincian Kemasan',
      'Harga Beli (Rp)',
      'Harga Jual (Rp)',
      'Nilai Modal Stok (Rp)',
      'Nilai Jual Stok (Rp)'
    ];
    const rows = inventoryMovement.map((m, idx) => [
      idx + 1,
      m.code,
      m.name,
      m.category,
      formatRackLabel(m.rack_location),
      m.base_unit,
      m.dispensed_in_period || 0,
      m.sellable_stock || 0,
      m.expired_stock || 0,
      m.min_stock_alert || 0,
      m.stockStatus,
      m.recommendedOrderQty || 0,
      m.breakdownText,
      m.buy_price || 0,
      m.sell_price || 0,
      m.stock_buy_value || 0,
      m.stock_sell_value || 0
    ]);

    exportToCsv(`${BRAND.logisticsCsvPrefix}_${period}_${selectedDate}.csv`, headers, rows);
  };

  const totalExpiryAlerts = (metrics.nearExpiryBatchCount || 0) + (metrics.expiredBatchCount || 0);
  const expiryAlertTone =
    metrics.expiredBatchCount > 0 ? 'rose' : totalExpiryAlerts > 0 ? 'amber' : null;

  return (
    <div className="space-y-3.5 sm:space-y-6 pb-8">
      {/* Header & Controls Bar */}
      <div className="bg-white rounded-2xl p-3.5 sm:p-5 border border-slate-200 shadow-2xs no-print">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-4">
          <div className="lg:hidden flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600 truncate">
              Periode: <strong className="font-bold text-[#0f3d6b]">{periodLabel}</strong>
            </span>
          </div>

          <div className="hidden lg:block min-w-0">
            <h2 className="text-xl font-bold text-[#0f3d6b] tracking-tight">
              Laporan Logistik &amp; Inventori Obat
            </h2>
            <p className="text-xs font-medium text-slate-600 mt-0.5">
              Periode: <span className="font-semibold text-[#155ea3]">{periodLabel}</span>
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-nowrap items-center gap-2 sm:gap-2.5 w-full sm:w-auto shrink-0">
            <button
              type="button"
              onClick={triggerPrint}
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
            {REPORT_PERIOD_OPTIONS.map((opt) => {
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

      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
        <KpiCard
          label="Master Obat"
          value={metrics.totalMedicines}
          unit="sediaan"
          subtext={`${(metrics.totalSellableUnits || 0).toLocaleString('id-ID')} unit layak jual`}
          icon={Boxes}
        />
        <KpiCard
          label="Perlu Pengadaan"
          value={metrics.reorderNeededCount}
          unit="obat"
          subtext={`${metrics.outOfStockCount} habis · ${metrics.criticalStockCount} kritis · ${metrics.lowStockCount} tipis`}
          icon={AlertTriangle}
          alertTone={metrics.reorderNeededCount > 0 ? 'amber' : null}
        />
        <KpiCard
          label="Peringatan ED"
          value={totalExpiryAlerts}
          unit="batch"
          subtext={`${metrics.nearExpiryBatchCount} ED ≤60h · ${metrics.expiredBatchCount} karantina`}
          icon={CalendarClock}
          alertTone={expiryAlertTone}
        />
        <KpiCard
          label="Mutasi Periode"
          value={metrics.receivedBatchCount}
          unit="batch masuk"
          subtext={`Keluar FEFO: ${(metrics.dispensedUnitsTotal || 0).toLocaleString('id-ID')} unit`}
          icon={ArrowLeftRight}
        />
      </div>

      {/* Valuasi Aset Inventori (Khusus Admin) */}
      <div className="bg-white rounded-2xl p-3.5 sm:p-5 border border-slate-200 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
          <div className="flex items-center gap-2 min-w-0">
            <Wallet className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
            <h3 className="text-sm font-bold text-slate-900 truncate">
              Valuasi Aset Stok Layak Jual
            </h3>
          </div>
          {metrics.unpricedMedicineCount > 0 && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-900 bg-amber-50/80 border border-amber-200 px-2.5 py-0.5 rounded-full tabular-nums">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" aria-hidden="true" />
              <span>{metrics.unpricedMedicineCount} sediaan belum diatur harganya</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3.5">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Nilai Modal Stok Aktif
            </div>
            <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-1 tabular-nums">
              {formatRupiah(metrics.totalInventoryBuyValue)}
            </div>
            <div className="text-xs text-slate-600 mt-1 tabular-nums">
              Modal keluar periode: {formatRupiah(metrics.estimatedDispensedBuyValue)}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Estimasi Nilai Jual Stok
            </div>
            <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-1 tabular-nums">
              {formatRupiah(metrics.totalInventorySellValue)}
            </div>
            <div className="text-xs text-slate-600 mt-1 tabular-nums">
              Nilai jual keluar periode: {formatRupiah(metrics.estimatedDispensedSellValue)}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Potensi Margin Aset
            </div>
            <div
              className={`text-xl sm:text-2xl font-bold mt-1 tabular-nums ${
                (metrics.totalInventoryMargin || 0) < 0 ? 'text-amber-800' : 'text-slate-900'
              }`}
            >
              {(metrics.totalInventoryMargin || 0) >= 0 ? '+' : ''}
              {formatRupiah(metrics.totalInventoryMargin)}
            </div>
            <div className="text-xs text-slate-600 mt-1 tabular-nums">
              {(metrics.totalInventoryBuyValue || 0) > 0
                ? `Rata-rata ${(((metrics.totalInventoryMargin || 0) / metrics.totalInventoryBuyValue) * 100).toFixed(1)}% dari modal`
                : 'Atur harga beli & jual di Master Obat'}
            </div>
          </div>
        </div>
      </div>

      {/* Section I & III: Reorder List & Expiry Audit */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 sm:gap-6 items-start">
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
            <h3 className="text-sm font-bold text-slate-900 truncate">
              Penerimaan Batch Masuk ({receivedBatches.length} Batch)
            </h3>
          </div>
          <span className="text-xs font-semibold text-slate-800 bg-slate-100 border border-slate-200 px-2.5 py-0.5 rounded-full tabular-nums shrink-0">
            +{(metrics.receivedUnitsTotal || 0).toLocaleString('id-ID')} unit
          </span>
        </div>

        {reportData?.receivedTruncated && (
          <div className="text-xs text-amber-900 bg-amber-50/80 border border-amber-200 rounded-xl px-3 py-2">
            Menampilkan 500 penerimaan batch terbaru (total {metrics.receivedBatchCount} batch pada periode). Ringkasan jumlah unit tetap akurat.
          </div>
        )}

        {receivedBatches.length === 0 ? (
          <div className="py-8 text-center text-slate-600 text-sm">
            Belum ada penerimaan batch masuk pada periode {periodLabel}.
          </div>
        ) : (
          <>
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
            <h3 className="text-sm font-bold text-slate-900 truncate">
              Posisi Stok &amp; Pergerakan Keluar per Rak ({filteredMovement.length})
            </h3>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2 no-print">
            <div
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
              role="group"
              aria-label="Filter posisi stok"
            >
              {STOCK_FILTER_TABS.map((tab) => {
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
                <div className="text-[11px] text-slate-500 flex items-center justify-between gap-2 tabular-nums">
                  <span>{m.breakdownText}</span>
                  {(m.buy_price > 0 || m.sell_price > 0) && (
                    <span className="font-semibold text-slate-700 shrink-0">
                      Modal: {formatRupiah(m.stock_buy_value || 0)}
                    </span>
                  )}
                </div>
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
                <th className="py-3 px-3 text-right whitespace-nowrap">Nilai Modal Stok</th>
                <th className="py-3 px-3 text-center whitespace-nowrap">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedMovement.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-600 text-sm">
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
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      {m.buy_price > 0 || m.sell_price > 0 ? (
                        <>
                          <div className="font-bold text-slate-900">
                            {formatRupiah(m.stock_buy_value || 0)}
                          </div>
                          <div className="text-xs text-slate-600">
                            Beli {formatRupiah(m.buy_price || 0)} · Jual {formatRupiah(m.sell_price || 0)}
                          </div>
                        </>
                      ) : (
                        <span className="text-xs text-slate-400">Belum diatur</span>
                      )}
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

      {/* Lazy-mounted Monochrome A4 Formal Logistics Print Document Portal */}
      {isPrinting &&
        typeof document !== 'undefined' &&
        createPortal(
          <div id="report-print-root" aria-hidden="true">
            <OfficialLogisticsPrintSheet
              periodLabel={periodLabel}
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
