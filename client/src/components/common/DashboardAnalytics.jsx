import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  FileText,
  Clock,
  FlaskConical,
  AlertTriangle,
  CalendarClock,
  PackageCheck,
  RefreshCw,
  Search,
  ChevronRight,
  ClipboardPenLine,
  ClipboardList,
  Boxes
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/useAuth';
import { useSocket } from '../../context/useSocket';
import { timeAgo, formatTimeWIB } from '../../utils/dateUtils';
import { formatRackLabel, formatDoctorDisplay, formatPharmacistDisplay } from '../../utils/brandConfig';
import { PrescriptionStatusBadge, StockStatusBadge } from '../ui/StatusBadge';

export default function DashboardAnalytics({ setActiveSubTab }) {
  const { currentUser } = useAuth();
  const { socket } = useSocket();
  const role = currentUser?.role;

  const [prescriptions, setPrescriptions] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [expiringBatches, setExpiringBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const loadDashboardData = useCallback(async () => {
    const [rxRes, medRes, expRes] = await Promise.all([
      api.getPrescriptions().catch(() => ({ data: [] })),
      api.getMedicines().catch(() => ({ data: [] })),
      api.getExpiringBatches(60).catch(() => ({ data: [] })),
    ]);

    return {
      prescriptions: Array.isArray(rxRes.data) ? rxRes.data : [],
      medicines: Array.isArray(medRes.data) ? medRes.data : [],
      expiringBatches: Array.isArray(expRes.data) ? expRes.data : [],
    };
  }, []);

  useEffect(() => {
    let active = true;
    loadDashboardData()
      .then((result) => {
        if (!active) return;
        setPrescriptions(result.prescriptions);
        setMedicines(result.medicines);
        setExpiringBatches(result.expiringBatches);
      })
      .catch((err) => {
        console.error('Gagal mengambil data dashboard:', err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [loadDashboardData]);

  const handleManualRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const result = await loadDashboardData();
      setPrescriptions(result.prescriptions);
      setMedicines(result.medicines);
      setExpiringBatches(result.expiringBatches);
    } catch (err) {
      console.error('Gagal menyegarkan data dashboard:', err);
    } finally {
      setRefreshing(false);
    }
  }, [loadDashboardData]);

  // Real-time synchronization for dashboard with debounce to prevent fetch storms
  useEffect(() => {
    if (!socket) return;
    let debounceTimer = null;
    const handleRefresh = () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        loadDashboardData()
          .then((result) => {
            setPrescriptions(result.prescriptions);
            setMedicines(result.medicines);
            setExpiringBatches(result.expiringBatches);
          })
          .catch(() => {});
      }, 300);
    };

    socket.on('prescription:new', handleRefresh);
    socket.on('prescription:status_changed', handleRefresh);
    socket.on('prescription:dispensed', handleRefresh);
    socket.on('stock:updated', handleRefresh);

    return () => {
      clearTimeout(debounceTimer);
      socket.off('prescription:new', handleRefresh);
      socket.off('prescription:status_changed', handleRefresh);
      socket.off('prescription:dispensed', handleRefresh);
      socket.off('stock:updated', handleRefresh);
    };
  }, [socket, loadDashboardData]);

  const metrics = useMemo(() => {
    const pending = prescriptions.filter((p) => p.status === 'pending').length;
    const preparing = prescriptions.filter((p) => p.status === 'preparing').length;
    const completed = prescriptions.filter((p) => p.status === 'completed').length;

    const lowStock = medicines.filter((m) => m.stockStatus === 'Kritis' || m.stockStatus === 'Habis');
    const warningStock = medicines.filter((m) => m.stockStatus === 'Menipis');

    return {
      pending,
      preparing,
      completed,
      lowStockCount: lowStock.length,
      warningStockCount: warningStock.length,
      lowStockMeds: [...lowStock, ...warningStock].slice(0, 5),
    };
  }, [prescriptions, medicines]);

  const filteredPrescriptions = useMemo(() => {
    return prescriptions
      .filter((rx) => {
        if (statusFilter === 'pending' && rx.status !== 'pending') return false;
        if (statusFilter === 'preparing' && rx.status !== 'preparing') return false;
        if (statusFilter === 'completed' && rx.status !== 'completed') return false;

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const code = rx.prescription_code?.toLowerCase() || '';
          const name = rx.patient_name?.toLowerCase() || '';
          const rm = rx.medical_record_number?.toLowerCase() || '';
          const doctor = rx.doctor_name?.toLowerCase() || '';
          if (!code.includes(q) && !name.includes(q) && !rm.includes(q) && !doctor.includes(q)) {
            return false;
          }
        }
        return true;
      })
      .slice(0, 10);
  }, [prescriptions, statusFilter, searchQuery]);

  if (loading) {
    return (
      <div className="space-y-6 pb-8" role="status" aria-label="Memuat ringkasan operasional">
        <div className="h-10 bg-slate-200/80 rounded-xl w-64" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-slate-200/80 rounded-2xl" />
          ))}
        </div>
        <div className="h-80 bg-slate-200/80 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-3.5 sm:space-y-6 pb-8">
      {/* Header Konten (Title hidden on mobile < lg because sticky App Bar already shows it) */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 sm:gap-3 lg:pb-3 lg:border-b lg:border-slate-200">
        <div className="hidden lg:block">
          <h2 className="text-xl font-bold text-[#0f3d6b] tracking-tight">
            Ringkasan Operasional
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Status terkini antrean resep dan pemantauan stok obat klinik.
          </p>
        </div>

        <div className="flex items-center gap-2 w-full lg:w-auto">
          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={refreshing}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[38px] px-3 sm:px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-[#155ea3] bg-white border border-slate-300 rounded-xl hover:bg-blue-50 transition-[background-color,transform] duration-150 active:scale-[0.96] cursor-pointer shadow-2xs disabled:opacity-60 shrink-0 whitespace-nowrap"
            title="Muat ulang data"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Segarkan</span>
          </button>

          {role === 'dokter' && (
            <button
              type="button"
              onClick={() => setActiveSubTab('write_prescription')}
              className="flex-1 lg:flex-initial inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[38px] px-4 py-1.5 text-sm font-semibold text-white bg-[#155ea3] hover:bg-[#0f3d6b] rounded-xl transition-[background-color,transform] duration-150 active:scale-[0.98] shadow-xs cursor-pointer whitespace-nowrap"
            >
              <ClipboardPenLine className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Tulis E-Resep</span>
            </button>
          )}

          {role === 'apoteker' && (
            <button
              type="button"
              onClick={() => setActiveSubTab('queue_dispensing')}
              className="flex-1 lg:flex-initial inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[38px] px-4 py-1.5 text-sm font-semibold text-white bg-[#155ea3] hover:bg-[#0f3d6b] rounded-xl transition-[background-color,transform] duration-150 active:scale-[0.98] shadow-xs cursor-pointer whitespace-nowrap"
            >
              <ClipboardList className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Buka Antrean Farmasi</span>
            </button>
          )}

          {role === 'admin' && (
            <button
              type="button"
              onClick={() => setActiveSubTab('inventory_master')}
              className="flex-1 lg:flex-initial inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[38px] px-4 py-1.5 text-sm font-semibold text-white bg-[#155ea3] hover:bg-[#0f3d6b] rounded-xl transition-[background-color,transform] duration-150 active:scale-[0.98] shadow-xs cursor-pointer whitespace-nowrap"
            >
              <Boxes className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Kelola Master Obat</span>
            </button>
          )}
        </div>
      </div>

      {/* 4 Kartu Metrik Utama */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="bg-white p-3 sm:p-5 rounded-xl sm:rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-xs sm:text-sm font-semibold text-slate-600 truncate">Resep Menunggu</span>
            <Clock className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-1 sm:mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums leading-tight">
              {metrics.pending}
            </span>
            <span className="text-xs sm:text-sm text-slate-600">resep</span>
          </div>
          <p className="mt-1 sm:mt-2 text-[11px] sm:text-xs text-slate-600 truncate">
            Sedang diracik: <span className="font-semibold text-slate-800 tabular-nums">{metrics.preparing}</span>
          </p>
        </div>

        <div className="bg-white p-3 sm:p-5 rounded-xl sm:rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-xs sm:text-sm font-semibold text-slate-600 truncate">Sedang Diracik</span>
            <FlaskConical className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-1 sm:mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums leading-tight">
              {metrics.preparing}
            </span>
            <span className="text-xs sm:text-sm text-slate-600">resep</span>
          </div>
          <p className="mt-1 sm:mt-2 text-[11px] sm:text-xs text-slate-600 leading-snug truncate">
            Dalam penyiapan farmasi
          </p>
        </div>

        <div className="bg-white p-3 sm:p-5 rounded-xl sm:rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-xs sm:text-sm font-semibold text-slate-600 truncate">Selesai Diserahkan</span>
            <PackageCheck className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-1 sm:mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums leading-tight">
              {metrics.completed}
            </span>
            <span className="text-xs sm:text-sm text-slate-600">resep</span>
          </div>
          <p className="mt-1 sm:mt-2 text-[11px] sm:text-xs text-slate-600 leading-snug truncate">
            Resep selesai dilayani
          </p>
        </div>

        <div className="bg-white p-3 sm:p-5 rounded-xl sm:rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-xs sm:text-sm font-semibold text-slate-600 truncate inline-flex items-center gap-1.5">
              {metrics.lowStockCount > 0 && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" aria-hidden="true" />
              )}
              <span>Stok Kritis / ED</span>
            </span>
            <AlertTriangle
              className={`w-4 h-4 shrink-0 ${
                metrics.lowStockCount > 0 ? 'text-amber-600' : 'text-slate-500'
              }`}
              aria-hidden="true"
            />
          </div>
          <div className="mt-1 sm:mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums leading-tight">
              {metrics.lowStockCount}
            </span>
            <span className="text-xs sm:text-sm text-slate-600 truncate">stok kritis</span>
          </div>
          <p className="mt-1 sm:mt-2 text-[11px] sm:text-xs text-slate-600 leading-snug truncate">
            <span className="tabular-nums font-semibold text-slate-800">{expiringBatches.length}</span> batch mendekati ED
          </p>
        </div>
      </div>

      {/* Grid Utama: Tabel Resep + Panel Peringatan Ringkas (items-start prevents panel-void) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
        {/* Kolom Kiri: Tabel Antrean Resep */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden flex flex-col">
          {/* Header Tabel */}
          <div className="p-3 sm:p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 bg-[#f8fbfe]">
            <div
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap pb-0.5"
              role="group"
              aria-label="Filter status resep"
            >
              {[
                { id: 'all', label: 'Semua', count: prescriptions.length },
                { id: 'pending', label: 'Menunggu', count: metrics.pending },
                { id: 'preparing', label: 'Diracik', count: metrics.preparing },
                { id: 'completed', label: 'Selesai', count: metrics.completed },
              ].map((tab) => {
                const isActive = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    aria-pressed={isActive}
                    className={`shrink-0 min-h-[36px] sm:min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                      isActive
                        ? 'bg-[#155ea3] text-white shadow-xs'
                        : 'text-slate-700 bg-white border border-slate-200 hover:bg-blue-50 hover:text-[#155ea3]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-xs font-bold tabular-nums ${
                        isActive ? 'bg-white text-[#0f3d6b]' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Input Pencarian Ringkas */}
            <div className="relative w-full sm:w-60">
              <Search
                className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Cari pasien, nomor RM, atau kode resep"
                placeholder="Cari pasien / RM / resep..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full min-h-[40px] sm:min-h-0 pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-500 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
              />
            </div>
          </div>

          {/* Isi Data Resep: Mobile Cards & Desktop Table */}
          <div>
            {filteredPrescriptions.length === 0 ? (
              <div className="py-12 px-4 text-center text-slate-600 text-sm">
                <FileText className="w-7 h-7 mx-auto mb-2 text-slate-400" aria-hidden="true" />
                Tidak ada data resep yang sesuai kriteria.
              </div>
            ) : (
              <>
                {/* Mobile Card View */}
                <div className="divide-y divide-slate-200 sm:hidden">
                  {filteredPrescriptions.map((rx) => {
                    const isOtc =
                      rx.doctor_role === 'apoteker' ||
                      rx.prescription_type === 'otc' ||
                      rx.prescription_code?.startsWith('APT-') ||
                      rx.medical_record_number === 'UMUM';
                    const prescriberLabel = isOtc
                      ? formatPharmacistDisplay(rx.doctor_name)
                      : formatDoctorDisplay(rx.doctor_name);
                    return (
                      <div key={rx.id} className="p-4 space-y-2.5 hover:bg-slate-50/80 transition-colors">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-sm text-[#155ea3] tabular-nums">
                            {rx.prescription_code}
                          </span>
                          <PrescriptionStatusBadge status={rx.status} />
                        </div>

                        <div className="flex items-baseline justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 text-sm">
                              {isOtc ? 'Pembeli Umum' : rx.patient_name}
                            </div>
                            <div className="text-xs text-slate-600 font-mono tabular-nums">
                              {isOtc
                                ? 'Pembelian Umum'
                                : `${rx.medical_record_number} · ${rx.gender === 'L' ? 'Laki-laki' : 'Perempuan'}`}
                            </div>
                          </div>
                          <div className="text-right text-xs font-semibold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-full shrink-0 tabular-nums">
                            {rx.item_count} obat
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 text-xs pt-2 border-t border-slate-100">
                          <span className="text-slate-600 truncate">{prescriberLabel}</span>
                          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-md px-2 py-0.5 shrink-0">
                            <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                            <span className="font-semibold text-slate-800">{timeAgo(rx.created_at)}</span>
                            <span className="text-slate-500" aria-hidden="true">·</span>
                            <span className="font-mono text-slate-600 tabular-nums">{formatTimeWIB(rx.created_at)}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table View */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-semibold text-slate-600 bg-slate-50">
                        <th className="py-3 px-4 whitespace-nowrap">Kode Resep</th>
                        <th className="py-3 px-4">Pasien</th>
                        <th className="py-3 px-4">Pemeriksa</th>
                        <th className="py-3 px-4 text-center whitespace-nowrap">Item</th>
                        <th className="py-3 px-4 whitespace-nowrap">Waktu</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-800">
                      {filteredPrescriptions.map((rx) => {
                        const isOtc =
                          rx.doctor_role === 'apoteker' ||
                          rx.prescription_type === 'otc' ||
                          rx.prescription_code?.startsWith('APT-') ||
                          rx.medical_record_number === 'UMUM';
                        const prescriberLabel = isOtc
                          ? formatPharmacistDisplay(rx.doctor_name)
                          : formatDoctorDisplay(rx.doctor_name);
                        return (
                          <tr key={rx.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3 px-4 font-mono text-slate-900 font-semibold whitespace-nowrap tabular-nums">
                              {rx.prescription_code}
                            </td>

                            <td className="py-3 px-4">
                              <div className="font-semibold text-slate-900">
                                {isOtc ? 'Pembeli Umum' : rx.patient_name}
                              </div>
                              {!isOtc && (
                                <div className="text-xs text-slate-600 font-mono tabular-nums">
                                  {rx.medical_record_number} · {rx.gender === 'L' ? 'L' : 'P'}
                                </div>
                              )}
                            </td>

                            <td className="py-3 px-4 text-slate-700">
                              {prescriberLabel}
                            </td>

                            <td className="py-3 px-4 text-center font-medium text-slate-700 whitespace-nowrap tabular-nums">
                              {rx.item_count} obat
                            </td>

                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="font-medium text-slate-800 text-xs">{timeAgo(rx.created_at)}</div>
                              <div className="text-xs text-slate-600 font-mono tabular-nums">
                                {formatTimeWIB(rx.created_at)}
                              </div>
                            </td>

                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <PrescriptionStatusBadge status={rx.status} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          <div className="px-4 py-3 border-t border-slate-200 bg-[#f8fbfe] text-xs text-slate-600 flex items-center justify-between gap-2">
            <span className="tabular-nums">
              Menampilkan {filteredPrescriptions.length} dari {prescriptions.length} resep
            </span>
            {role === 'apoteker' && (
              <button
                type="button"
                onClick={() => setActiveSubTab('queue_dispensing')}
                className="text-[#155ea3] font-semibold hover:text-[#0f3d6b] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Buka Ruang Peracikan</span>
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Kolom Kanan: Peringatan Stok & Informasi Kedaluwarsa */}
        <div className="lg:col-span-4 space-y-4">
          {/* Card: Stok Obat Kritis */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <AlertTriangle
                  className={`w-3.5 h-3.5 shrink-0 ${
                    metrics.lowStockMeds.length > 0 ? 'text-amber-600' : 'text-slate-500'
                  }`}
                  aria-hidden="true"
                />
                <span>Stok Menipis / Kritis</span>
              </h3>
              {role === 'admin' && (
                <button
                  type="button"
                  onClick={() => setActiveSubTab('inventory_master')}
                  className="text-xs text-[#155ea3] hover:text-[#0f3d6b] hover:underline cursor-pointer font-semibold"
                >
                  Lihat Semua
                </button>
              )}
            </div>

            <div className="divide-y divide-slate-100 text-sm">
              {metrics.lowStockMeds.length === 0 ? (
                <div className="p-6 text-center text-slate-600 text-sm">
                  Semua stok obat dalam batas aman.
                </div>
              ) : (
                metrics.lowStockMeds.map((m) => (
                  <div key={m.id} className="p-3.5 flex items-center justify-between gap-2 hover:bg-slate-50">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">{m.name}</div>
                      <div className="text-xs text-slate-600 font-mono tabular-nums">
                        Min. {m.min_stock_alert} {m.base_unit}
                      </div>
                    </div>
                    <div className="text-right shrink-0 space-y-1">
                      <div className="font-bold text-slate-900 tabular-nums">
                        {m.total_stock} {m.base_unit}
                      </div>
                      <StockStatusBadge status={m.stockStatus} />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Card: Batch Mendekati Kedaluwarsa (<60 Hari) */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <CalendarClock className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                <span>Kedaluwarsa Terdekat</span>
              </h3>
              <span className="text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-2.5 py-0.5 rounded-full tabular-nums">
                {expiringBatches.length} batch
              </span>
            </div>

            <div className="divide-y divide-slate-100 text-sm">
              {expiringBatches.length === 0 ? (
                <div className="p-6 text-center text-slate-600 text-sm">
                  Tidak ada batch obat mendekati ED (&lt;60 hari).
                </div>
              ) : (
                expiringBatches.slice(0, 4).map((b) => {
                  const isExpired = b.daysUntilExpiry <= 0;
                  return (
                    <div
                      key={b.id || `${b.batch_number}-${b.expired_date}`}
                      className="p-3.5 flex items-center justify-between gap-2 hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 truncate">{b.medicine_name}</div>
                        <div className="text-xs text-slate-600 font-mono truncate">
                          {b.batch_number} · {formatRackLabel(b.rack_location)}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div
                          className={`font-semibold text-xs tabular-nums ${
                            isExpired || b.daysUntilExpiry <= 30 ? 'text-rose-700' : 'text-amber-800'
                          }`}
                        >
                          {isExpired ? 'Kedaluwarsa' : `${b.daysUntilExpiry} hari`}
                        </div>
                        <div className="text-xs text-slate-600 font-mono tabular-nums">
                          {b.expired_date}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
