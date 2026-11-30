import React, { useState, useMemo, useRef } from 'react';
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
import { usePagination } from '../../../hooks/usePagination';
import { PrescriptionStatusBadge } from '../../../components/ui/StatusBadge';
import KpiCard from '../../../components/ui/KpiCard';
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

  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailRx, setDetailRx] = useState(null);
  const [detailError, setDetailError] = useState(null);
  const detailReqIdRef = useRef(0);

  const counts = useMemo(() => {
    let pending = 0;
    let preparing = 0;
    let completed = 0;
    let cancelled = 0;
    for (const r of prescriptions) {
      if (r.status === 'pending') pending++;
      else if (r.status === 'preparing') preparing++;
      else if (r.status === 'completed') completed++;
      else if (r.status === 'cancelled') cancelled++;
    }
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

  const {
    currentPage: safePage,
    setCurrentPage,
    totalPages,
    paginatedItems: paginatedRows
  } = usePagination(filteredRows, PAGE_SIZE);

  const handleOpenDetail = async (rx) => {
    const reqId = ++detailReqIdRef.current;
    setDetailRx(rx);
    setDetailError(null);
    setDetailLoading(true);
    setDetailModalOpen(true);
    try {
      const res = await api.getPrescriptionById(rx.id);
      if (reqId !== detailReqIdRef.current) return;
      if (res?.data) {
        setDetailRx(res.data);
      }
    } catch (err) {
      if (reqId !== detailReqIdRef.current) return;
      setDetailError(err.message || 'Gagal memuat detail item resep.');
    } finally {
      if (reqId === detailReqIdRef.current) {
        setDetailLoading(false);
      }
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

  const activeQueueCount = counts.pending + counts.preparing;

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* 4 Summary KPI Strip — Calm neutral KPI cards (single-row 4-col on mobile, spacious on sm+) */}
      <div className="grid grid-cols-4 sm:grid-cols-2 lg:grid-cols-4 gap-1.5 sm:gap-3 lg:gap-4">
        <KpiCard
          compact
          label="Total Resep"
          shortLabel="Total"
          value={counts.total}
          subtext="Riwayat e-resep dokter"
          icon={FileText}
        />
        <KpiCard
          compact
          label="Dalam Antrean"
          shortLabel="Antrean"
          value={activeQueueCount}
          subtext={`${counts.pending} menunggu · ${counts.preparing} diracik`}
          icon={Clock}
          alertTone={activeQueueCount > 0 ? 'amber' : null}
        />
        <KpiCard
          compact
          label="Selesai"
          value={counts.completed}
          subtext="Sudah diterima pasien"
          icon={PackageCheck}
        />
        <KpiCard
          compact
          label="Dibatalkan"
          shortLabel="Batal"
          value={counts.cancelled}
          subtext="Tercatat dengan alasan audit"
          icon={XCircle}
          alertTone={counts.cancelled > 0 ? 'rose' : null}
        />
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
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-700">
                    <span className="font-semibold text-slate-800">Alasan batal:</span>{' '}
                    {rx.cancellation_reason || '—'}
                    {rx.cancelled_by_name && (
                      <span className="block text-slate-500 mt-0.5">
                        Oleh: {rx.cancelled_by_name}
                      </span>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div className="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs">
                    <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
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
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 cursor-pointer transition-[background-color,transform] duration-150 active:scale-[0.96] inline-flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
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
                          <p className="text-xs text-slate-600 mt-1 leading-snug break-words">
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
                          className="min-h-[34px] px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 border border-slate-300 bg-white rounded-lg transition cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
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
          <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-600 border border-slate-200 flex items-center justify-center">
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
