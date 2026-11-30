import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Printer,
  Download,
  RefreshCw,
  PackageCheck,
  FileText,
  Pill,
  Search,
  TrendingUp,
  XCircle,
  Clock
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/useAuth';
import { getCurrentLocalDateString, formatDateTimeWIB } from '../../utils/dateUtils';
import {
  BRAND,
  REPORT_PERIOD_OPTIONS,
  formatReportPeriodLabel,
  formatDoctorDisplay,
  formatPharmacistDisplay,
  exportToCsv
} from '../../utils/brandConfig';
import { isOtcPrescription } from '../../utils/clinicalUtils';
import { usePagination } from '../../hooks/usePagination';
import { usePrintMode } from '../../hooks/usePrintMode';
import { PrescriptionStatusBadge } from '../ui/StatusBadge';
import KpiCard from '../ui/KpiCard';
import FeedbackBanner from '../ui/FeedbackBanner';
import PaginationBar from '../ui/PaginationBar';
import OfficialReportPrintSheet from './OfficialReportPrintSheet';

const PAGE_SIZE = 15;
const EMPTY_METRICS = {
  totalPrescriptions: 0,
  completedPrescriptions: 0,
  preparingPrescriptions: 0,
  pendingPrescriptions: 0,
  cancelledPrescriptions: 0,
  otcPrescriptions: 0,
  completionRate: 0
};

export default function ReportRecapView() {
  const { currentUser } = useAuth();
  const [period, setPeriod] = useState('daily');
  const [selectedDate, setSelectedDate] = useState(() => getCurrentLocalDateString());

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [reportData, setReportData] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [errorMessage, setErrorMessage] = useState(null);
  const { isPrinting, triggerPrint } = usePrintMode();

  const loadReport = useCallback(async (targetPeriod, targetDate) => {
    const res = await api.getRecapReport({ period: targetPeriod, date: targetDate });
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
        console.error('Gagal mengambil laporan rekap:', err);
        setErrorMessage(err.message || 'Gagal memuat data laporan');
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
      setErrorMessage(err.message || 'Gagal memuat data laporan');
    } finally {
      setRefreshing(false);
    }
  }, [loadReport, period, selectedDate]);

  const metrics = reportData?.metrics || EMPTY_METRICS;
  const signatories = reportData?.signatories || {};
  const topMedicines = useMemo(() => reportData?.topMedicines || [], [reportData]);
  const dailyTrends = useMemo(() => reportData?.dailyTrends || [], [reportData]);
  const prescriptions = useMemo(() => reportData?.prescriptions || [], [reportData]);

  const filteredPrescriptions = useMemo(() => {
    if (!searchQuery.trim()) return prescriptions;
    const q = searchQuery.toLowerCase();
    return prescriptions.filter(
      (p) =>
        p.prescription_code?.toLowerCase().includes(q) ||
        p.patient_name?.toLowerCase().includes(q) ||
        p.medical_record_number?.toLowerCase().includes(q) ||
        p.doctor_name?.toLowerCase().includes(q) ||
        p.medicines_summary?.toLowerCase().includes(q)
    );
  }, [prescriptions, searchQuery]);

  const {
    currentPage: safePage,
    setCurrentPage,
    totalPages,
    paginatedItems: paginatedPrescriptions
  } = usePagination(filteredPrescriptions, PAGE_SIZE);

  const maxMedicineQty = useMemo(() => {
    if (!topMedicines.length) return 1;
    return Math.max(...topMedicines.map((m) => m.total_quantity_base || 0), 1);
  }, [topMedicines]);

  const periodLabel = formatReportPeriodLabel(period, selectedDate);

  const handleExportCSV = () => {
    if (!prescriptions.length) {
      setErrorMessage('Tidak ada data resep dalam periode ini untuk diekspor.');
      return;
    }

    const headers = [
      'No',
      'Kode Resep',
      'Tanggal & Waktu (WIB)',
      'No RM',
      'Nama Pasien',
      'Dokter',
      'Jumlah R/',
      'Daftar Obat',
      'Status'
    ];
    const rows = prescriptions.map((p, idx) => {
      const otc = isOtcPrescription(p);
      return [
        idx + 1,
        p.prescription_code,
        formatDateTimeWIB(p.created_at),
        otc ? '-' : p.medical_record_number,
        otc ? 'Pembeli Umum' : p.patient_name,
        p.doctor_name,
        p.item_count || 0,
        p.medicines_summary,
        p.status
      ];
    });

    exportToCsv(`${BRAND.csvPrefix}_${period}_${selectedDate}.csv`, headers, rows);
  };

  const cancelledCount = metrics.cancelledPrescriptions || 0;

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

          <div className="hidden lg:block">
            <h2 className="text-xl font-bold text-[#0f3d6b] tracking-tight">
              Rekap &amp; Laporan Operasional
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Ringkasan peresepan dan pelayanan farmasi untuk periode:{' '}
              <span className="font-semibold text-[#155ea3]">{periodLabel}</span>
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 w-full sm:w-auto">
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
            aria-label="Pilih periode laporan"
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
              htmlFor="report-date-picker"
              className="text-xs sm:text-sm font-medium text-slate-700 whitespace-nowrap"
            >
              Tanggal:
            </label>
            <input
              id="report-date-picker"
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
              aria-label="Perbarui data laporan"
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

      {/* Main Report Container */}
      <div className="space-y-3.5 sm:space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
          <KpiCard
            label="Total E-Resep"
            value={metrics.totalPrescriptions}
            subtext="Resep dalam periode"
            icon={FileText}
          />
          <KpiCard
            label="Resep Selesai"
            value={metrics.completedPrescriptions}
            badge={`${metrics.completionRate}%`}
            subtext="Diserahkan ke pasien"
            icon={PackageCheck}
          />
          <KpiCard
            label="Antrean Menunggu"
            value={metrics.pendingPrescriptions}
            subtext={`Diracik: ${metrics.preparingPrescriptions}`}
            icon={Clock}
            alertTone={metrics.pendingPrescriptions > 0 ? 'amber' : null}
          />
          <KpiCard
            label="Resep Dibatalkan"
            value={cancelledCount}
            unit="batal"
            subtext={`Beli umum: ${metrics.otcPrescriptions || 0}`}
            icon={XCircle}
            alertTone={cancelledCount > 0 ? 'rose' : null}
          />
        </div>

        {/* Two Columns: Top Medicines & Daily Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 sm:gap-6 items-start">
          <div className="bg-white rounded-2xl p-3.5 sm:p-5 border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Pill className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                <h3 className="text-sm font-bold text-slate-900">
                  Obat Paling Banyak Diresepkan
                </h3>
              </div>
              <span className="text-xs font-semibold text-slate-600 tabular-nums">
                Top {topMedicines.length} Item
              </span>
            </div>

            {topMedicines.length === 0 ? (
              <div className="py-10 text-center text-slate-600 text-sm">
                Tidak ada data pengeluaran obat pada rentang waktu ini.
              </div>
            ) : (
              <div className="space-y-4">
                {topMedicines.map((med, idx) => {
                  const percentage = Math.round((med.total_quantity_base / maxMedicineQty) * 100);
                  return (
                    <div key={med.id || idx} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0 tabular-nums">
                            {idx + 1}
                          </span>
                          <span className="font-semibold text-slate-900 truncate">
                            {med.medicine_name}
                          </span>
                          <span className="hidden sm:inline-block text-xs uppercase font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                            {med.category || 'Obat'}
                          </span>
                        </div>
                        <div className="font-bold text-slate-900 shrink-0 tabular-nums">
                          {med.total_quantity_base}{' '}
                          <span className="text-xs font-medium text-slate-600">{med.base_unit}</span>
                        </div>
                      </div>

                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#155ea3] rounded-full transition-[width] duration-300"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl p-3.5 sm:p-5 border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                <h3 className="text-sm font-bold text-slate-900">
                  Aktivitas Resep Harian dalam Rentang
                </h3>
              </div>
              <span className="text-xs font-semibold text-slate-600 tabular-nums">
                {dailyTrends.length} Hari Terdata
              </span>
            </div>

            {dailyTrends.length === 0 ? (
              <div className="py-10 text-center text-slate-600 text-sm">
                Tidak ada catatan transaksi resep harian pada periode ini.
              </div>
            ) : (
              <div className="overflow-x-auto -mx-5 px-5 sm:mx-0 sm:px-0">
                <table className="w-full min-w-[400px] text-left text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-bold text-slate-600 uppercase tracking-wide bg-slate-50">
                      <th className="py-2.5 px-2 whitespace-nowrap">Tanggal</th>
                      <th className="py-2.5 px-1.5 text-center whitespace-nowrap">Total</th>
                      <th className="py-2.5 px-1.5 text-center whitespace-nowrap">Selesai</th>
                      <th className="py-2.5 px-1.5 text-center whitespace-nowrap">Diracik</th>
                      <th className="py-2.5 px-1.5 text-center whitespace-nowrap">Tunggu</th>
                      <th className="py-2.5 px-1.5 text-center whitespace-nowrap">Batal</th>
                      <th className="py-2.5 px-2 text-right whitespace-nowrap">Layanan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {dailyTrends.map((t) => {
                      const rate = t.total > 0 ? Math.round((t.completed / t.total) * 100) : 0;
                      return (
                        <tr key={t.date} className="hover:bg-slate-50/70 transition">
                          <td className="py-2.5 px-2 font-mono font-semibold text-slate-800 whitespace-nowrap tabular-nums">
                            {t.date}
                          </td>
                          <td className="py-2.5 px-1.5 text-center font-bold text-slate-900 whitespace-nowrap tabular-nums">
                            {t.total}
                          </td>
                          <td className="py-2.5 px-1.5 text-center text-slate-800 font-semibold whitespace-nowrap tabular-nums">
                            {t.completed || 0}
                          </td>
                          <td className="py-2.5 px-1.5 text-center text-slate-700 font-medium whitespace-nowrap tabular-nums">
                            {t.preparing || 0}
                          </td>
                          <td className="py-2.5 px-1.5 text-center text-slate-700 font-medium whitespace-nowrap tabular-nums">
                            {t.pending || 0}
                          </td>
                          <td className="py-2.5 px-1.5 text-center text-slate-500 font-medium whitespace-nowrap tabular-nums">
                            {t.cancelled || 0}
                          </td>
                          <td className="py-2.5 px-2 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums">
                            {rate}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Detailed Prescriptions Table */}
        <div className="bg-white rounded-2xl p-3.5 sm:p-5 border border-slate-200 shadow-2xs space-y-3 sm:space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Rincian Transaksi Resep ({filteredPrescriptions.length})
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Daftar seluruh resep dan status dispensing pada periode terpilih
              </p>
            </div>

            <div className="relative w-full sm:w-72 no-print">
              <Search
                className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Cari kode resep, pasien, dokter, atau rincian obat"
                placeholder="Cari kode resep, pasien, dokter..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-500 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25 transition"
              />
            </div>
          </div>

          {reportData?.truncated && (
            <div className="text-xs text-amber-900 bg-amber-50/80 border border-amber-200 rounded-xl px-3 py-2">
              Menampilkan 500 transaksi resep terbaru (dari total {metrics.totalPrescriptions}). Persempit periode tanggal untuk rincian penuh.
            </div>
          )}

          {/* Mobile Card View */}
          <div className="divide-y divide-slate-200 sm:hidden">
            {paginatedPrescriptions.length === 0 ? (
              <div className="py-8 text-center text-slate-600 text-sm">
                Tidak ada resep yang sesuai kriteria pencarian.
              </div>
            ) : (
              paginatedPrescriptions.map((p) => {
                const otc = isOtcPrescription(p);
                return (
                  <div key={p.id} className="py-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-[#155ea3] font-mono tabular-nums">
                        {p.prescription_code}
                      </span>
                      <PrescriptionStatusBadge status={p.status} />
                    </div>

                    <div>
                      <div className="font-semibold text-slate-900 text-sm">
                        {otc ? 'Pembeli Umum' : (p.patient_name || 'Pasien Anonim')}
                      </div>
                      <div className="text-xs text-slate-600 font-mono tabular-nums">
                        {otc
                          ? formatPharmacistDisplay(p.doctor_name)
                          : `${p.medical_record_number || '-'} · ${formatDoctorDisplay(p.doctor_name)}`}
                      </div>
                    </div>

                    <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 p-2.5 rounded-xl">
                      <div className="text-xs uppercase font-semibold text-slate-600 mb-0.5">
                        Rincian Obat
                      </div>
                      <p className="leading-relaxed">
                        {p.medicines_summary || `${p.item_count || 0} item obat`}
                      </p>
                    </div>

                    <div className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-600 bg-white border border-slate-200 px-2.5 py-1 rounded-lg tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                      <span>{formatDateTimeWIB(p.created_at)}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Table View */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 uppercase tracking-wider">
                  <th className="py-3 px-3.5 whitespace-nowrap">Kode Resep</th>
                  <th className="py-3 px-3.5 whitespace-nowrap">Waktu</th>
                  <th className="py-3 px-3.5">Pasien &amp; No. RM</th>
                  <th className="py-3 px-3.5">Dokter Pemeriksa</th>
                  <th className="py-3 px-3.5">Rincian Obat</th>
                  <th className="py-3 px-3.5 text-center whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedPrescriptions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-600 text-sm">
                      Tidak ada resep yang sesuai kriteria pencarian.
                    </td>
                  </tr>
                ) : (
                  paginatedPrescriptions.map((p) => {
                    const otc = isOtcPrescription(p);
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/70 transition">
                        <td className="py-3 px-3.5 font-mono font-bold text-[#155ea3] whitespace-nowrap tabular-nums">
                          {p.prescription_code}
                        </td>
                        <td className="py-3 px-3.5 text-slate-700 whitespace-nowrap font-mono text-xs tabular-nums">
                          {formatDateTimeWIB(p.created_at)}
                        </td>
                        <td className="py-3 px-3.5">
                          <div className="font-semibold text-slate-900">
                            {otc ? 'Pembeli Umum' : (p.patient_name || 'Pasien Anonim')}
                          </div>
                          {!otc && (
                            <div className="text-xs text-slate-600 font-mono tabular-nums">
                              {p.medical_record_number || '-'}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3.5 font-medium text-slate-800">
                          {otc
                            ? formatPharmacistDisplay(p.doctor_name)
                            : formatDoctorDisplay(p.doctor_name)}
                        </td>
                        <td
                          className="py-3 px-3.5 text-slate-700 max-w-xs truncate"
                          title={p.medicines_summary || ''}
                        >
                          {p.medicines_summary || `${p.item_count || 0} item obat`}
                        </td>
                        <td className="py-3 px-3.5 text-center whitespace-nowrap">
                          <PrescriptionStatusBadge status={p.status} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="no-print">
            <PaginationBar
              currentPage={safePage}
              totalPages={totalPages}
              totalItems={filteredPrescriptions.length}
              pageSize={PAGE_SIZE}
              onPageChange={setCurrentPage}
              itemLabel="resep"
            />
          </div>
        </div>
      </div>

      {/* Lazy-mounted Monochrome A4 Formal Print Document Portal */}
      {isPrinting &&
        typeof document !== 'undefined' &&
        createPortal(
          <div id="report-print-root" aria-hidden="true">
            <OfficialReportPrintSheet
              periodLabel={periodLabel}
              currentUser={currentUser}
              metrics={metrics}
              topMedicines={topMedicines}
              dailyTrends={dailyTrends}
              prescriptions={filteredPrescriptions}
              signatories={signatories}
            />
          </div>,
          document.body
        )}
    </div>
  );
}
