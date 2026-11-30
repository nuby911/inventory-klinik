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
import { BRAND, formatDoctorDisplay, formatPharmacistDisplay } from '../../utils/brandConfig';
import { PrescriptionStatusBadge } from '../ui/StatusBadge';
import FeedbackBanner from '../ui/FeedbackBanner';
import PaginationBar from '../ui/PaginationBar';
import OfficialReportPrintSheet from './OfficialReportPrintSheet';

const PAGE_SIZE = 15;

export default function ReportRecapView() {
  const { currentUser } = useAuth();
  const [period, setPeriod] = useState('daily');
  const [selectedDate, setSelectedDate] = useState(() => getCurrentLocalDateString());

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [reportData, setReportData] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [errorMessage, setErrorMessage] = useState(null);

  const loadReport = useCallback(async (targetPeriod, targetDate) => {
    const res = await api.getRecapReport({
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

  const metrics = reportData?.metrics || {
    totalPrescriptions: 0,
    completedPrescriptions: 0,
    preparingPrescriptions: 0,
    pendingPrescriptions: 0,
    cancelledPrescriptions: 0,
    otcPrescriptions: 0,
    completionRate: 0
  };

  const isOtcReportRow = (p) =>
    p.prescription_code?.startsWith('APT-') ||
    p.prescription_type === 'otc' ||
    p.doctor_role === 'apoteker' ||
    p.medical_record_number === 'UMUM';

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

  const totalPages = Math.max(1, Math.ceil(filteredPrescriptions.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedPrescriptions = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredPrescriptions.slice(start, start + PAGE_SIZE);
  }, [filteredPrescriptions, safePage]);

  const maxMedicineQty = useMemo(() => {
    if (!topMedicines.length) return 1;
    return Math.max(...topMedicines.map((m) => m.total_quantity_base || 0), 1);
  }, [topMedicines]);

  const getPeriodLabel = () => {
    if (period === 'daily') return `Harian (${selectedDate})`;
    if (period === 'weekly') return `Mingguan (7 Hari s.d. ${selectedDate})`;
    if (period === 'monthly') return `Bulanan (${selectedDate.slice(0, 7)})`;
    return 'Semua Data';
  };

  const handleExportCSV = () => {
    if (!prescriptions.length) {
      setErrorMessage('Tidak ada data resep dalam periode ini untuk diekspor.');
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
      const otc = isOtcReportRow(p);
      return [
        idx + 1,
        `"${sanitizeCSV(p.prescription_code)}"`,
        `"${sanitizeCSV(formatDateTimeWIB(p.created_at))}"`,
        `"${sanitizeCSV(otc ? '-' : p.medical_record_number)}"`,
        `"${sanitizeCSV(otc ? 'Pembeli Umum' : p.patient_name)}"`,
        `"${sanitizeCSV(p.doctor_name)}"`,
        p.item_count || 0,
        `"${sanitizeCSV(p.medicines_summary)}"`,
        `"${sanitizeCSV(p.status)}"`
      ];
    });

    const csvBody = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvBody], { type: 'text/csv;charset=utf-8;' });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = `${BRAND.csvPrefix}_${period}_${selectedDate}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  };

  const handlePrint = () => {
    window.print();
  };

  // Activate isolated monochrome A4 formal report print portal while ReportRecapView is active
  useEffect(() => {
    document.body.classList.add('printing-report');
    return () => {
      document.body.classList.remove('printing-report');
    };
  }, []);

  const periodOptions = [
    { id: 'daily', label: 'Harian', shortLabel: 'Harian' },
    { id: 'weekly', label: 'Mingguan', shortLabel: 'Minggu' },
    { id: 'monthly', label: 'Bulanan', shortLabel: 'Bulan' },
    { id: 'all', label: 'Semua Periode', shortLabel: 'Semua' }
  ];

  const cancelledCount = metrics.cancelledPrescriptions || 0;

  return (
    <div className="space-y-3.5 sm:space-y-6 pb-8">
      {/* Header & Controls Bar */}
      <div className="bg-white rounded-2xl p-3.5 sm:p-5 border border-slate-200 shadow-2xs no-print">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-4">
          {/* Mobile Compact Period Context (< lg) — avoids duplicating App Bar title */}
          <div className="lg:hidden flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600 truncate">
              Periode:{' '}
              <strong className="font-bold text-[#0f3d6b]">{getPeriodLabel()}</strong>
            </span>
          </div>

          {/* Desktop Heading (>= lg) */}
          <div className="hidden lg:block">
            <h2 className="text-xl font-bold text-[#0f3d6b] tracking-tight">
              Rekap &amp; Laporan Operasional
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Ringkasan peresepan dan pelayanan farmasi untuk periode:{' '}
              <span className="font-semibold text-[#155ea3]">{getPeriodLabel()}</span>
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 w-full sm:w-auto">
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
            aria-label="Pilih periode laporan"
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

      {/* Error Message Alert */}
      {errorMessage && (
        <div className="no-print">
          <FeedbackBanner
            type="error"
            message={errorMessage}
            onDismiss={() => setErrorMessage(null)}
          />
        </div>
      )}

      {/* Main Report Container (Interactive Screen View) */}
      <div className="space-y-3.5 sm:space-y-6">

        {/* 4 Summary Cards — Calm neutral KPI cards (2x2 on mobile, 4-col on desktop) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
          <div className="bg-white rounded-xl sm:rounded-2xl p-3 sm:p-4 border border-slate-200 shadow-2xs flex items-center justify-between gap-2">
            <div className="space-y-0.5 sm:space-y-1 min-w-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block truncate">
                Total E-Resep
              </span>
              <div className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums leading-tight">
                {metrics.totalPrescriptions}
              </div>
              <p className="text-[11px] text-slate-600 truncate">Resep dalam periode</p>
            </div>
            <div className="hidden sm:flex w-9 h-9 rounded-xl bg-slate-100 text-slate-600 items-center justify-center shrink-0">
              <FileText className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>

          <div className="bg-white rounded-xl sm:rounded-2xl p-3 sm:p-4 border border-slate-200 shadow-2xs flex items-center justify-between gap-2">
            <div className="space-y-0.5 sm:space-y-1 min-w-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block truncate">
                Resep Selesai
              </span>
              <div className="flex items-baseline gap-1.5 sm:gap-2">
                <span className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums leading-tight">
                  {metrics.completedPrescriptions}
                </span>
                <span className="text-[11px] font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded-full tabular-nums">
                  {metrics.completionRate}%
                </span>
              </div>
              <p className="text-[11px] text-slate-600 truncate">Diserahkan ke pasien</p>
            </div>
            <div className="hidden sm:flex w-9 h-9 rounded-xl bg-slate-100 text-slate-600 items-center justify-center shrink-0">
              <PackageCheck className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>

          <div className="bg-white rounded-xl sm:rounded-2xl p-3 sm:p-4 border border-slate-200 shadow-2xs flex items-center justify-between gap-2">
            <div className="space-y-0.5 sm:space-y-1 min-w-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1.5 max-w-full">
                {metrics.pendingPrescriptions > 0 && (
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">Antrean Menunggu</span>
              </span>
              <div className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums leading-tight">
                {metrics.pendingPrescriptions}
              </div>
              <p className="text-[11px] text-slate-600 truncate">
                Diracik:{' '}
                <span className="font-semibold text-slate-800 tabular-nums">
                  {metrics.preparingPrescriptions}
                </span>
              </p>
            </div>
            <div className="hidden sm:flex w-9 h-9 rounded-xl bg-slate-100 text-slate-600 items-center justify-center shrink-0">
              <Clock className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>

          <div className="bg-white rounded-xl sm:rounded-2xl p-3 sm:p-4 border border-slate-200 shadow-2xs flex items-center justify-between gap-2">
            <div className="space-y-0.5 sm:space-y-1 min-w-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1.5 max-w-full">
                {cancelledCount > 0 && (
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">Resep Dibatalkan</span>
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums leading-tight">
                  {cancelledCount}
                </span>
                <span className="text-xs font-medium text-slate-500">batal</span>
              </div>
              <p className="text-[11px] text-slate-600 truncate">
                Beli umum:{' '}
                <span className="font-semibold text-slate-800 tabular-nums">
                  {metrics.otcPrescriptions || 0}
                </span>
              </p>
            </div>
            <div className="hidden sm:flex w-9 h-9 rounded-xl bg-slate-100 text-slate-600 items-center justify-center shrink-0">
              <XCircle
                className={`w-4 h-4 ${cancelledCount > 0 ? 'text-rose-600' : 'text-slate-600'}`}
                aria-hidden="true"
              />
            </div>
          </div>
        </div>

        {/* Two Columns: Top Medicines & Daily Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 sm:gap-6 items-start">
          {/* Left Column: Top 10 Prescribed Medicines */}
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

          {/* Right Column: Daily Trends Breakdown in Range */}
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

          {/* Mobile Card View */}
          <div className="divide-y divide-slate-200 sm:hidden print:hidden">
            {paginatedPrescriptions.length === 0 ? (
              <div className="py-8 text-center text-slate-600 text-sm">
                Tidak ada resep yang sesuai kriteria pencarian.
              </div>
            ) : (
              paginatedPrescriptions.map((p) => {
                const otc = isOtcReportRow(p);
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
                      {otc ? formatPharmacistDisplay(p.doctor_name) : `${p.medical_record_number || '-'} · ${formatDoctorDisplay(p.doctor_name)}`}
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

          {/* Desktop & Print Table View */}
          <div className="hidden sm:block print:block overflow-x-auto">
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
                    const otc = isOtcReportRow(p);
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
                        {otc ? formatPharmacistDisplay(p.doctor_name) : formatDoctorDisplay(p.doctor_name)}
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

      {/* Dedicated Monochrome A4 Formal Print Document Portal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div id="report-print-root" aria-hidden="true">
            <OfficialReportPrintSheet
              periodLabel={getPeriodLabel()}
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
