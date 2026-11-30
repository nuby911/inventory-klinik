import React, { useState, useMemo } from 'react';
import {
  Clock,
  RefreshCw,
  Search,
  Eye,
  FileText,
  PackageCheck,
  XCircle,
  Pill
} from 'lucide-react';
import { api } from '../../../services/api';
import {
  formatDateID,
  formatTimeWIB,
  formatDateTimeWIB,
  timeAgo
} from '../../../utils/dateUtils';
import { formatRackLabel, formatDoctorDisplay } from '../../../utils/brandConfig';
import { PrescriptionStatusBadge } from '../../../components/ui/StatusBadge';
import PaginationBar from '../../../components/ui/PaginationBar';
import Modal from '../../../components/ui/Modal';

const PAGE_SIZE = 15;

export default function DoctorHistoryTab({
  prescriptions = [],
  loading = false,
  currentUserId,
  onReload,
  onRequestCancel
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);

  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailRx, setDetailRx] = useState(null);
  const [detailError, setDetailError] = useState(null);

  const counts = useMemo(() => {
    const pending = prescriptions.filter((r) => r.status === 'pending').length;
    const preparing = prescriptions.filter((r) => r.status === 'preparing').length;
    const completed = prescriptions.filter((r) => r.status === 'completed').length;
    const cancelled = prescriptions.filter((r) => r.status === 'cancelled').length;
    return { total: prescriptions.length, pending, preparing, completed, cancelled };
  }, [prescriptions]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return prescriptions.filter((rx) => {
      if (statusFilter !== 'all' && rx.status !== statusFilter) return false;
      if (!q) return true;
      return (
        rx.prescription_code?.toLowerCase().includes(q) ||
        rx.patient_name?.toLowerCase().includes(q) ||
        rx.medical_record_number?.toLowerCase().includes(q) ||
        rx.cancellation_reason?.toLowerCase().includes(q)
      );
    });
  }, [prescriptions, statusFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, safePage]);

  const handleOpenDetail = async (rx) => {
    setDetailRx(rx);
    setDetailError(null);
    setDetailLoading(true);
    setDetailModalOpen(true);
    try {
      const res = await api.getPrescriptionById(rx.id);
      if (res?.data) {
        setDetailRx(res.data);
      }
    } catch (err) {
      setDetailError(err.message || 'Gagal memuat detail item resep.');
    } finally {
      setDetailLoading(false);
    }
  };

  const canCancel = (rx) =>
    rx?.status === 'pending' && Boolean(currentUserId) && rx.doctor_id === currentUserId;

  const filterTabs = [
    { id: 'all', label: 'Semua', count: counts.total },
    { id: 'pending', label: 'Menunggu', count: counts.pending },
    { id: 'preparing', label: 'Diracik', count: counts.preparing },
    { id: 'completed', label: 'Selesai', count: counts.completed },
    { id: 'cancelled', label: 'Batal', count: counts.cancelled }
  ];

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* 4 Summary KPI Strip — Compact single-row 4-col bar on mobile, spacious cards on sm+ */}
      <div className="grid grid-cols-4 sm:grid-cols-2 lg:grid-cols-4 gap-1.5 sm:gap-3 lg:gap-4">
        <div className="bg-white rounded-xl sm:rounded-2xl p-2 sm:p-4 border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 sm:gap-2 text-center sm:text-left">
          <div className="min-w-0">
            <div className="text-[10px] sm:text-xs font-bold text-slate-600 uppercase tracking-tight sm:tracking-wider truncate">
              <span className="sm:hidden">Total</span>
              <span className="hidden sm:inline">Total Resep</span>
            </div>
            <div className="text-lg sm:text-2xl font-bold text-[#0f3d6b] sm:mt-1 tabular-nums leading-tight">
              {counts.total}
            </div>
            <p className="hidden sm:block text-xs text-slate-600 mt-0.5">Riwayat e-resep dokter</p>
          </div>
          <div className="hidden sm:flex w-10 h-10 rounded-xl bg-[#e8f2fc] text-[#155ea3] items-center justify-center shrink-0">
            <FileText className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        <div className="bg-white rounded-xl sm:rounded-2xl p-2 sm:p-4 border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 sm:gap-2 text-center sm:text-left">
          <div className="min-w-0">
            <div className="text-[10px] sm:text-xs font-bold text-slate-600 uppercase tracking-tight sm:tracking-wider truncate">
              <span className="sm:hidden">Antrean</span>
              <span className="hidden sm:inline">Dalam Antrean</span>
            </div>
            <div className="text-lg sm:text-2xl font-bold text-amber-800 sm:mt-1 tabular-nums leading-tight">
              {counts.pending + counts.preparing}
            </div>
            <p className="hidden sm:block text-xs text-slate-600 mt-0.5 tabular-nums">
              {counts.pending} menunggu · {counts.preparing} diracik
            </p>
          </div>
          <div className="hidden sm:flex w-10 h-10 rounded-xl bg-amber-50 text-amber-700 items-center justify-center shrink-0">
            <Clock className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        <div className="bg-white rounded-xl sm:rounded-2xl p-2 sm:p-4 border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 sm:gap-2 text-center sm:text-left">
          <div className="min-w-0">
            <div className="text-[10px] sm:text-xs font-bold text-slate-600 uppercase tracking-tight sm:tracking-wider truncate">
              Selesai
            </div>
            <div className="text-lg sm:text-2xl font-bold text-emerald-700 sm:mt-1 tabular-nums leading-tight">
              {counts.completed}
            </div>
            <p className="hidden sm:block text-xs text-slate-600 mt-0.5">Sudah diterima pasien</p>
          </div>
          <div className="hidden sm:flex w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 items-center justify-center shrink-0">
            <PackageCheck className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        <div className="bg-white rounded-xl sm:rounded-2xl p-2 sm:p-4 border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 sm:gap-2 text-center sm:text-left">
          <div className="min-w-0">
            <div className="text-[10px] sm:text-xs font-bold text-slate-600 uppercase tracking-tight sm:tracking-wider truncate">
              <span className="sm:hidden">Batal</span>
              <span className="hidden sm:inline">Dibatalkan</span>
            </div>
            <div
              className={`text-lg sm:text-2xl font-bold sm:mt-1 tabular-nums leading-tight ${
                counts.cancelled > 0 ? 'text-rose-700' : 'text-slate-900'
              }`}
            >
              {counts.cancelled}
            </div>
            <p className="hidden sm:block text-xs text-slate-600 mt-0.5">Tercatat dengan alasan audit</p>
          </div>
          <div
            className={`hidden sm:flex w-10 h-10 rounded-xl items-center justify-center shrink-0 ${
              counts.cancelled > 0 ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600'
            }`}
          >
            <XCircle className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* Main History Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-5 space-y-3 sm:space-y-4 shadow-2xs">
        {/* Header & Controls Toolbar */}
        <div className="flex flex-col gap-2.5 sm:gap-3 border-b border-slate-200 pb-3 sm:pb-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-bold text-sm sm:text-base text-[#0f3d6b] truncate">
                Riwayat Resep ({filteredRows.length})
              </h2>
              <p className="hidden sm:block text-xs text-slate-600 mt-0.5">
                Pantau progres peracikan di farmasi, lihat rincian obat, atau batalkan resep yang masih menunggu.
              </p>
            </div>

            <button
              type="button"
              onClick={onReload}
              disabled={loading}
              className="inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-[38px] px-3 sm:px-3.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-[background-color,transform] duration-150 active:scale-[0.96] cursor-pointer whitespace-nowrap disabled:opacity-60 shrink-0"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#155ea3]' : ''}`}
                aria-hidden="true"
              />
              <span>Muat Ulang</span>
            </button>
          </div>

          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 sm:gap-3">
            {/* Status Filter Pills — Single-row horizontal scroll on mobile */}
            <div
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap pb-0.5"
              role="group"
              aria-label="Filter status riwayat resep"
            >
              {filterTabs.map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setStatusFilter(tab.id);
                      setCurrentPage(1);
                    }}
                    className={`shrink-0 min-h-[36px] sm:min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                      active
                        ? 'bg-[#155ea3] text-white shadow-2xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-blue-50 hover:text-[#0f3d6b]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-xs font-bold tabular-nums ${
                        active ? 'bg-white text-[#0f3d6b]' : 'bg-white text-slate-700'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search Input */}
            <div className="relative w-full xl:w-72">
              <Search
                className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Cari resep berdasarkan nomor resep, nama pasien, atau nomor RM"
                placeholder="Cari no. resep, pasien, RM..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full min-h-[40px] sm:min-h-[38px] pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-500 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
              />
            </div>
          </div>
        </div>

        {/* Mobile Card View (< md) */}
        <div className="divide-y divide-slate-200 md:hidden">
          {loading ? (
            <div className="text-center py-8 text-slate-600 text-sm">Memuat riwayat...</div>
          ) : paginatedRows.length === 0 ? (
            <div className="text-center py-8 text-slate-600 text-sm">
              Tidak ada resep yang sesuai filter.
            </div>
          ) : (
            paginatedRows.map((rx) => (
              <div key={rx.id} className="py-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-sm text-[#155ea3] tabular-nums">
                    {rx.prescription_code}
                  </span>
                  <PrescriptionStatusBadge status={rx.status} showDot />
                </div>

                <div className="flex items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 text-sm truncate">
                      {rx.patient_name}
                    </div>
                    <div className="text-xs text-slate-600 font-mono tabular-nums">
                      {rx.medical_record_number}
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-full shrink-0 tabular-nums">
                    {rx.item_count} obat
                  </span>
                </div>

                {rx.status === 'cancelled' && (
                  <div className="bg-rose-50 border border-rose-200 rounded-xl p-2.5 text-xs text-rose-900">
                    <span className="font-semibold">Alasan batal:</span>{' '}
                    {rx.cancellation_reason || '—'}
                    {rx.cancelled_by_name && (
                      <span className="block text-rose-800 mt-0.5">
                        Oleh: {rx.cancelled_by_name}
                      </span>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div className="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs">
                    <Clock className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                    <span className="font-semibold text-slate-800">
                      {formatDateID(rx.created_at)}
                    </span>
                    <span className="text-slate-500" aria-hidden="true">·</span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {formatTimeWIB(rx.created_at)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpenDetail(rx)}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border border-[#b7d6f4] bg-white text-[#155ea3] hover:bg-[#e8f2fc] cursor-pointer transition-[background-color,transform] duration-150 active:scale-[0.96] inline-flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Detail</span>
                    </button>
                    {canCancel(rx) && (
                      <button
                        type="button"
                        onClick={() => onRequestCancel(rx)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border border-rose-300 bg-white text-rose-700 hover:bg-rose-50 cursor-pointer transition-[background-color,transform] duration-150 active:scale-[0.96]"
                      >
                        Batalkan
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop & Tablet Fluid Table (>= md) — Zero Horizontal Scroll from 768px to 2560px */}
        <div className="hidden md:block">
          <table className="w-full table-fixed text-left text-sm text-slate-700 border-collapse">
            <colgroup>
              <col className="w-[23%]" />
              <col className="w-[22%]" />
              <col className="w-[10%]" />
              <col className="w-[24%]" />
              <col className="w-[21%]" />
            </colgroup>
            <thead className="bg-slate-50 text-slate-700 font-bold uppercase text-xs border-y border-slate-200">
              <tr>
                <th className="py-3 px-2.5 lg:px-3">Resep &amp; Waktu</th>
                <th className="py-3 px-2.5 lg:px-3">Pasien &amp; RM</th>
                <th className="py-3 px-1.5 text-center">Obat</th>
                <th className="py-3 px-2.5 lg:px-3">Status Apotek</th>
                <th className="py-3 px-2.5 lg:px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="text-center py-10 text-slate-600">
                    Memuat riwayat resep...
                  </td>
                </tr>
              ) : paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-10 text-slate-600">
                    Tidak ada resep yang sesuai filter pencarian.
                  </td>
                </tr>
              ) : (
                paginatedRows.map((rx) => (
                  <tr key={rx.id} className="hover:bg-slate-50/80 transition align-middle">
                    {/* Col 1: No. Resep + Waktu + Dokter */}
                    <td className="py-3 px-2.5 lg:px-3">
                      <div className="font-mono font-bold text-xs lg:text-sm text-[#155ea3] whitespace-nowrap tabular-nums">
                        {rx.prescription_code}
                      </div>
                      <div className="text-xs text-slate-600 mt-1 tabular-nums">
                        <span>{formatDateID(rx.created_at)}</span>
                        <span className="text-slate-500 mx-1" aria-hidden="true">·</span>
                        <span className="font-mono">{formatTimeWIB(rx.created_at)}</span>
                      </div>
                      {rx.doctor_name && (
                        <div className="text-xs text-slate-600 truncate mt-0.5">
                          {formatDoctorDisplay(rx.doctor_name)}
                        </div>
                      )}
                    </td>

                    {/* Col 2: Pasien & No. RM */}
                    <td className="py-3 px-2.5 lg:px-3">
                      <div
                        className="font-semibold text-slate-900 truncate"
                        title={rx.patient_name}
                      >
                        {rx.patient_name}
                      </div>
                      <div className="text-xs text-slate-600 font-mono truncate tabular-nums mt-0.5">
                        {rx.medical_record_number}
                      </div>
                    </td>

                    {/* Col 3: Jumlah Obat */}
                    <td className="py-3 px-1.5 text-center">
                      <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full bg-slate-100 text-slate-800 text-xs font-semibold whitespace-nowrap tabular-nums">
                        {rx.item_count} obat
                      </span>
                    </td>

                    {/* Col 4: Status Apotek + Full Wrapping Reason */}
                    <td className="py-3 px-2.5 lg:px-3">
                      <div className="min-w-0">
                        <PrescriptionStatusBadge status={rx.status} showDot />
                        {rx.status === 'cancelled' && rx.cancellation_reason && (
                          <p className="text-xs text-rose-800 mt-1 leading-snug break-words">
                            {rx.cancellation_reason}
                          </p>
                        )}
                      </div>
                    </td>

                    {/* Col 5: Aksi */}
                    <td className="py-3 px-2.5 lg:px-3 text-right">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenDetail(rx)}
                          className="min-h-[34px] px-2.5 py-1 text-xs font-semibold text-[#155ea3] hover:bg-[#e8f2fc] border border-[#b7d6f4] bg-white rounded-lg transition cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Detail</span>
                        </button>
                        {canCancel(rx) && (
                          <button
                            type="button"
                            onClick={() => onRequestCancel(rx)}
                            className="min-h-[34px] px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 border border-rose-300 bg-white rounded-lg transition cursor-pointer whitespace-nowrap"
                          >
                            Batalkan
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          currentPage={safePage}
          totalPages={totalPages}
          totalItems={filteredRows.length}
          pageSize={PAGE_SIZE}
          onPageChange={setCurrentPage}
          itemLabel="resep"
        />
      </div>

      {/* Prescription Detail Modal */}
      <Modal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        titleId="doctor-rx-detail-title"
        title={detailRx ? `Detail Resep ${detailRx.prescription_code}` : 'Detail Resep'}
        subtitle={
          detailRx
            ? `${detailRx.patient_name} (${detailRx.medical_record_number}) · ${formatDateTimeWIB(
                detailRx.created_at
              )}`
            : undefined
        }
        icon={
          <div className="w-9 h-9 rounded-xl bg-[#e8f2fc] text-[#155ea3] border border-[#b7d6f4] flex items-center justify-center">
            <Pill className="w-4 h-4" aria-hidden="true" />
          </div>
        }
        maxWidth="max-w-xl"
        footer={
          <div className="flex items-center justify-between gap-2">
            {detailRx && canCancel(detailRx) ? (
              <button
                type="button"
                onClick={() => {
                  const target = detailRx;
                  setDetailModalOpen(false);
                  onRequestCancel(target);
                }}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-rose-300 bg-white text-rose-700 hover:bg-rose-50 text-sm font-semibold cursor-pointer transition"
              >
                Batalkan Resep Ini
              </button>
            ) : (
              <span className="text-xs text-slate-600">
                {detailRx ? `Ditulis ${timeAgo(detailRx.created_at)}` : ''}
              </span>
            )}
            <button
              type="button"
              onClick={() => setDetailModalOpen(false)}
              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#155ea3] hover:bg-[#0f3d6b] text-white text-sm font-semibold cursor-pointer transition ml-auto"
            >
              Tutup
            </button>
          </div>
        }
      >
        {detailRx && (
          <div className="p-5 space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <PrescriptionStatusBadge status={detailRx.status} verbose showDot />
              {detailRx.allergies && detailRx.allergies !== 'Tidak Ada' && (
                <span className="text-xs font-semibold text-rose-900 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-lg">
                  Alergi: {detailRx.allergies}
                </span>
              )}
            </div>

            {detailRx.status === 'cancelled' && (
              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-950 space-y-1 text-xs">
                <div className="font-bold text-rose-900">Catatan Pembatalan Resep</div>
                <p>
                  <span className="font-semibold">Alasan:</span>{' '}
                  {detailRx.cancellation_reason || '—'}
                </p>
                {detailRx.cancelled_by_name && (
                  <p className="text-rose-800">
                    Dibatalkan oleh <strong>{detailRx.cancelled_by_name}</strong>
                    {detailRx.cancelled_at
                      ? ` pada ${formatDateTimeWIB(detailRx.cancelled_at)}`
                      : ''}
                  </p>
                )}
              </div>
            )}

            {detailRx.notes && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800">
                <span className="font-semibold text-slate-600 block mb-0.5">Catatan Dokter</span>
                <p className="leading-relaxed">{detailRx.notes}</p>
              </div>
            )}

            <div className="space-y-2.5">
              <div className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Daftar Sediaan Obat
              </div>

              {detailLoading ? (
                <div className="py-6 text-center text-slate-600 text-sm">
                  Memuat rincian obat...
                </div>
              ) : detailError ? (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900">
                  {detailError}
                </div>
              ) : !detailRx.items || detailRx.items.length === 0 ? (
                <div className="py-6 text-center text-slate-600 text-sm bg-slate-50 rounded-xl border border-slate-200">
                  Tidak ada item obat tercatat.
                </div>
              ) : (
                <div className="space-y-2">
                  {detailRx.items.map((item, idx) => (
                    <div
                      key={item.id || idx}
                      className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-slate-900">{item.medicine_name}</span>
                          {Boolean(item.is_racikan) && (
                            <span className="px-2 py-0.5 bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold rounded-full">
                              Racikan: {item.racikan_name || 'Formula Puyer'}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                          Jumlah:{' '}
                          <strong className="text-slate-900">
                            {item.quantity_input} {item.unit_selected}
                          </strong>{' '}
                          ({item.quantity_base_unit} {item.base_unit}) ·{' '}
                          {formatRackLabel(item.rack_location)}
                        </div>
                      </div>
                      <span className="bg-white border border-slate-300 px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-800 self-start sm:self-auto shrink-0">
                        {item.dosage_instruction}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
