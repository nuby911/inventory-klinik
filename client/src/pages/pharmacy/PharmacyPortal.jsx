import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  Clock,
  ClipboardList,
  ClipboardCheck,
  Pill,
  FlaskConical,
  AlertTriangle,
  Plus,
  Store,
  AlertCircle,
  Printer,
  RefreshCw,
  PackageCheck,
  XCircle,
  CheckCircle2
} from 'lucide-react';
import { api } from '../../services/api';
import { useSocket } from '../../context/useSocket';
import EtiketModal from '../../components/pharmacy/EtiketModal';
import CancelPrescriptionModal from '../../components/common/CancelPrescriptionModal';
import OtcPrescriptionView from '../../components/pharmacy/OtcPrescriptionView';
import FeedbackBanner from '../../components/ui/FeedbackBanner';
import { PrescriptionStatusBadge } from '../../components/ui/StatusBadge';
import StockAlertsTab from './components/StockAlertsTab';
import DispensedHistoryTab from './components/DispensedHistoryTab';
import { formatTimeWIB, formatDateTimeWIB, timeAgo } from '../../utils/dateUtils';
import { formatRackLabel, formatDoctorDisplay, formatPharmacistDisplay } from '../../utils/brandConfig';

const EMPTY_CHECKLIST = {
  patient: false,
  medicine: false,
  dose: false,
  time: false,
  route: false
};

const FIVE_RIGHTS = [
  { key: 'patient', label: '1. Benar Pasien' },
  { key: 'medicine', label: '2. Benar Obat' },
  { key: 'dose', label: '3. Benar Dosis' },
  { key: 'time', label: '4. Benar Waktu' },
  { key: 'route', label: '5. Benar Rute' }
];

function isOtcRx(rx) {
  return (
    rx?.prescription_code?.startsWith('APT-') ||
    rx?.prescription_type === 'otc' ||
    rx?.doctor_role === 'apoteker' ||
    rx?.medical_record_number === 'UMUM'
  );
}

export default function PharmacyPortal({ activeSubTab, setActiveSubTab }) {
  const { socket } = useSocket();

  const [prescriptions, setPrescriptions] = useState([]);
  const [selectedRx, setSelectedRx] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterStatus, setFilterStatus] = useState('all');
  const [pharmacyMobileTab, setPharmacyMobileTab] = useState('queue');

  const [checklist, setChecklist] = useState(EMPTY_CHECKLIST);

  const [etiketOpen, setEtiketOpen] = useState(false);
  const [etiketData, setEtiketData] = useState(null);
  const [startingPrep, setStartingPrep] = useState(false);
  const [dispensing, setDispensing] = useState(false);
  const [actionSuccess, setActionSuccess] = useState(null);
  const [actionError, setActionError] = useState(null);

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [rxToCancel, setRxToCancel] = useState(null);

  const [lowStockMeds, setLowStockMeds] = useState([]);

  const selectedRxRef = useRef(selectedRx);
  const detailReqIdRef = useRef(0);
  const successTimerRef = useRef(null);

  useEffect(() => {
    selectedRxRef.current = selectedRx;
  }, [selectedRx]);

  const showTemporarySuccess = useCallback((msg, duration = 4500) => {
    if (successTimerRef.current) clearTimeout(successTimerRef.current);
    setActionSuccess(msg);
    successTimerRef.current = setTimeout(() => {
      setActionSuccess(null);
      successTimerRef.current = null;
    }, duration);
  }, []);

  useEffect(() => {
    return () => {
      if (successTimerRef.current) clearTimeout(successTimerRef.current);
    };
  }, []);

  const loadRxDetail = useCallback(async (id) => {
    const reqId = ++detailReqIdRef.current;
    try {
      const res = await api.getPrescriptionById(id);
      if (reqId !== detailReqIdRef.current) return;
      setSelectedRx(res.data);
      setChecklist(EMPTY_CHECKLIST);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const fetchQueueAndStock = useCallback(async () => {
    const [rxRes, medsRes] = await Promise.all([
      api.getPrescriptions().catch(() => ({ data: [] })),
      api.getMedicines().catch(() => ({ data: [] }))
    ]);
    return {
      prescriptions: Array.isArray(rxRes.data) ? rxRes.data : [],
      lowStock: (Array.isArray(medsRes.data) ? medsRes.data : []).filter(
        (m) => m.stockStatus !== 'Aman'
      )
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetchQueueAndStock()
      .then((result) => {
        if (!active) return;
        setPrescriptions(result.prescriptions);
        setLowStockMeds(result.lowStock);
        if (result.prescriptions.length > 0 && !selectedRxRef.current) {
          loadRxDetail(result.prescriptions[0].id);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fetchQueueAndStock, loadRxDetail]);

  const handleManualReload = useCallback(async () => {
    setRefreshing(true);
    try {
      const result = await fetchQueueAndStock();
      setPrescriptions(result.prescriptions);
      setLowStockMeds(result.lowStock);
    } catch (err) {
      console.error(err);
    } finally {
      setRefreshing(false);
    }
  }, [fetchQueueAndStock]);

  useEffect(() => {
    if (!socket) return;
    const handleNewRx = (newRx) => {
      setPrescriptions((prev) => [newRx, ...prev.filter((p) => p.id !== newRx.id)]);
      if (!selectedRxRef.current) loadRxDetail(newRx.id);
    };
    const handleStatusChanged = ({
      id,
      status,
      cancellation_reason,
      cancelled_by_name,
      cancelled_at
    }) => {
      setPrescriptions((prev) =>
        prev.map((p) =>
          p.id === id
            ? { ...p, status, cancellation_reason, cancelled_by_name, cancelled_at }
            : p
        )
      );
      if (selectedRxRef.current && selectedRxRef.current.id === id) {
        setSelectedRx((prev) => ({
          ...prev,
          status,
          cancellation_reason,
          cancelled_by_name,
          cancelled_at
        }));
      }
    };
    const handleDispensed = (data) => {
      setPrescriptions((prev) =>
        prev.map((p) => (p.id === data.prescriptionId ? { ...p, status: 'completed' } : p))
      );
      if (selectedRxRef.current && selectedRxRef.current.id === data.prescriptionId) {
        setSelectedRx((prev) => ({ ...prev, status: 'completed' }));
      }
    };
    const handleStockUpdated = () => {
      api
        .getMedicines()
        .then((res) => {
          setLowStockMeds((res.data || []).filter((m) => m.stockStatus !== 'Aman'));
        })
        .catch(() => {});
    };

    socket.on('prescription:new', handleNewRx);
    socket.on('prescription:status_changed', handleStatusChanged);
    socket.on('prescription:dispensed', handleDispensed);
    socket.on('stock:updated', handleStockUpdated);

    return () => {
      socket.off('prescription:new', handleNewRx);
      socket.off('prescription:status_changed', handleStatusChanged);
      socket.off('prescription:dispensed', handleDispensed);
      socket.off('stock:updated', handleStockUpdated);
    };
  }, [socket, loadRxDetail]);

  const checkedCount = useMemo(
    () => Object.values(checklist).filter(Boolean).length,
    [checklist]
  );
  const allFiveRightsChecked = checkedCount === FIVE_RIGHTS.length;

  const handleStartPreparing = async () => {
    if (!selectedRx || startingPrep) return;
    setStartingPrep(true);
    setActionError(null);
    const rxId = selectedRx.id;
    try {
      await api.updatePrescriptionStatus(rxId, 'preparing');
      setSelectedRx((prev) => (prev && prev.id === rxId ? { ...prev, status: 'preparing' } : prev));
      setPrescriptions((prev) =>
        prev.map((p) => (p.id === rxId ? { ...p, status: 'preparing' } : p))
      );
      showTemporarySuccess('Status resep diperbarui: Sedang Diracik.', 4000);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setStartingPrep(false);
    }
  };

  const handleDispense = async () => {
    if (!selectedRx || dispensing) return;
    if (!allFiveRightsChecked) {
      setActionError('Selesaikan seluruh 5 verifikasi klinis sebelum penyerahan obat.');
      return;
    }

    setDispensing(true);
    setActionError(null);
    const rxId = selectedRx.id;

    try {
      await api.dispensePrescription(rxId);
      setSelectedRx((prev) => (prev && prev.id === rxId ? { ...prev, status: 'completed' } : prev));
      setPrescriptions((prev) =>
        prev.map((p) => (p.id === rxId ? { ...p, status: 'completed' } : p))
      );
      showTemporarySuccess('Dispensing selesai. Stok obat berhasil dipotong (FEFO).', 5000);
    } catch (err) {
      setActionError(err.message || 'Gagal memproses dispensing');
    } finally {
      setDispensing(false);
    }
  };

  const handleOpenEtiket = async () => {
    if (!selectedRx) return;
    try {
      const res = await api.getEtiketData(selectedRx.id);
      setEtiketData(res.data);
      setEtiketOpen(true);
    } catch (err) {
      setActionError(err.message);
    }
  };

  const handleOpenEtiketForRx = async (rx) => {
    try {
      const res = await api.getEtiketData(rx.id);
      setEtiketData(res.data);
      setEtiketOpen(true);
    } catch (err) {
      setActionError('Gagal memuat struk obat: ' + err.message);
    }
  };

  const waitingCount = prescriptions.filter((p) => p.status === 'pending').length;
  const preparingCount = prescriptions.filter((p) => p.status === 'preparing').length;
  const completedCount = prescriptions.filter((p) => p.status === 'completed').length;

  const filteredQueue = useMemo(() => {
    if (filterStatus === 'all') return prescriptions;
    return prescriptions.filter((p) => p.status === filterStatus);
  }, [prescriptions, filterStatus]);

  const completedPrescriptions = useMemo(
    () => prescriptions.filter((p) => p.status === 'completed'),
    [prescriptions]
  );

  return (
    <div className="space-y-4 font-sans pb-8">
      <FeedbackBanner
        type="success"
        message={actionSuccess}
        onDismiss={() => setActionSuccess(null)}
      />
      <FeedbackBanner
        type="error"
        message={actionError}
        onDismiss={() => setActionError(null)}
      />

      {/* SubTab 1: Antrean & Penyiapan Resep */}
      {activeSubTab === 'queue_dispensing' && (
        <div className="space-y-4">
          {/* Quick OTC Action Banner (Desktop only — mobile has 1-tap Beli Umum in bottom bar) */}
          <div className="hidden lg:flex bg-white rounded-2xl border border-slate-200 p-4 items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#e8f2fc] text-[#155ea3] border border-[#b7d6f4] flex items-center justify-center shrink-0">
                <Store className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="font-bold text-sm text-slate-900">
                  Pelayanan Pembelian Umum Apotek
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Layani pembelian obat langsung untuk pembeli umum tanpa periksa dokter dengan integrasi FEFO otomatis.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveSubTab?.('otc_prescription')}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 bg-[#155ea3] hover:bg-[#0f3d6b] text-white text-sm font-semibold rounded-xl shadow-xs transition-[background-color,transform] duration-150 active:scale-[0.98] cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Layani Pembelian Umum</span>
            </button>
          </div>

          {/* Quick Counters Strip — Compact single-row 4-col bar on mobile, spacious cards on sm+ */}
          <div className="grid grid-cols-4 gap-1.5 sm:gap-3">
            <div className="bg-white p-2 sm:p-3.5 rounded-xl sm:rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 sm:gap-2 text-center sm:text-left">
              <div className="min-w-0">
                <div className="text-[10px] sm:text-xs font-semibold text-slate-600 uppercase tracking-tight sm:tracking-wider truncate">
                  <span className="sm:hidden">Tunggu</span>
                  <span className="hidden sm:inline">Menunggu</span>
                </div>
                <div className="text-lg sm:text-2xl font-bold text-amber-800 sm:mt-1 tabular-nums leading-tight">
                  {waitingCount}
                </div>
              </div>
              <div className="hidden sm:flex w-9 h-9 rounded-xl bg-amber-50 text-amber-700 items-center justify-center shrink-0">
                <Clock className="w-4 h-4" aria-hidden="true" />
              </div>
            </div>
            <div className="bg-white p-2 sm:p-3.5 rounded-xl sm:rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 sm:gap-2 text-center sm:text-left">
              <div className="min-w-0">
                <div className="text-[10px] sm:text-xs font-semibold text-slate-600 uppercase tracking-tight sm:tracking-wider truncate">
                  <span className="sm:hidden">Diracik</span>
                  <span className="hidden sm:inline">Sedang Diracik</span>
                </div>
                <div className="text-lg sm:text-2xl font-bold text-[#155ea3] sm:mt-1 tabular-nums leading-tight">
                  {preparingCount}
                </div>
              </div>
              <div className="hidden sm:flex w-9 h-9 rounded-xl bg-[#e8f2fc] text-[#155ea3] items-center justify-center shrink-0">
                <FlaskConical className="w-4 h-4" aria-hidden="true" />
              </div>
            </div>
            <div className="bg-white p-2 sm:p-3.5 rounded-xl sm:rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 sm:gap-2 text-center sm:text-left">
              <div className="min-w-0">
                <div className="text-[10px] sm:text-xs font-semibold text-slate-600 uppercase tracking-tight sm:tracking-wider truncate">
                  Selesai
                </div>
                <div className="text-lg sm:text-2xl font-bold text-emerald-700 sm:mt-1 tabular-nums leading-tight">
                  {completedCount}
                </div>
              </div>
              <div className="hidden sm:flex w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 items-center justify-center shrink-0">
                <PackageCheck className="w-4 h-4" aria-hidden="true" />
              </div>
            </div>
            <div className="bg-white p-2 sm:p-3.5 rounded-xl sm:rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 sm:gap-2 text-center sm:text-left">
              <div className="min-w-0">
                <div className="text-[10px] sm:text-xs font-semibold text-slate-600 uppercase tracking-tight sm:tracking-wider truncate">
                  <span className="sm:hidden">Total</span>
                  <span className="hidden sm:inline">Total Antrean</span>
                </div>
                <div className="text-lg sm:text-2xl font-bold text-slate-900 sm:mt-1 tabular-nums leading-tight">
                  {prescriptions.length}
                </div>
              </div>
              <div className="hidden sm:flex w-9 h-9 rounded-xl bg-slate-100 text-slate-700 items-center justify-center shrink-0">
                <ClipboardList className="w-4 h-4" aria-hidden="true" />
              </div>
            </div>
          </div>

          {/* Mobile Segmented Switcher (< lg) */}
          <div className="lg:hidden grid grid-cols-2 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold gap-1">
            <button
              type="button"
              aria-pressed={pharmacyMobileTab === 'queue'}
              onClick={() => setPharmacyMobileTab('queue')}
              className={`min-h-[42px] px-2 py-2 text-center rounded-lg transition-[background-color,color,transform] duration-150 active:scale-[0.98] cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                pharmacyMobileTab === 'queue'
                  ? 'bg-white text-[#0f3d6b] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ClipboardList className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Antrean</span>
              <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-slate-200/80 text-slate-800 tabular-nums">
                {filteredQueue.length}
              </span>
            </button>
            <button
              type="button"
              aria-pressed={pharmacyMobileTab === 'workstation'}
              onClick={() => setPharmacyMobileTab('workstation')}
              className={`min-h-[42px] px-2 py-2 text-center rounded-lg transition-[background-color,color,transform] duration-150 active:scale-[0.98] cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                pharmacyMobileTab === 'workstation'
                  ? 'bg-[#155ea3] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FlaskConical className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Meja Racik</span>
              {selectedRx?.prescription_code && (
                <span
                  className={`text-[11px] px-1.5 py-0.5 rounded-md font-mono tabular-nums ${
                    pharmacyMobileTab === 'workstation'
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-200/80 text-slate-700'
                  }`}
                >
                  #{selectedRx.prescription_code.split('-').pop()}
                </span>
              )}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
            {/* Left: Queue List */}
            <div className={`lg:col-span-5 space-y-2.5 sm:space-y-3 ${pharmacyMobileTab === 'queue' ? 'block' : 'hidden lg:block'}`}>
              <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 space-y-2.5 sm:space-y-3 shadow-2xs">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-sm text-[#0f3d6b]">Antrean Masuk</h3>
                  <button
                    type="button"
                    onClick={handleManualReload}
                    disabled={refreshing}
                    className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold text-[#155ea3] hover:text-[#0f3d6b] hover:bg-blue-50 cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
                    <span>Muat Ulang</span>
                  </button>
                </div>

                <div
                  className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap pb-0.5"
                  role="group"
                  aria-label="Filter status antrean"
                >
                  {[
                    { key: 'all', label: 'Semua' },
                    { key: 'pending', label: 'Menunggu' },
                    { key: 'preparing', label: 'Diracik' },
                    { key: 'completed', label: 'Selesai' },
                    { key: 'cancelled', label: 'Batal' }
                  ].map((t) => {
                    const active = filterStatus === t.key;
                    return (
                      <button
                        key={t.key}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setFilterStatus(t.key)}
                        className={`shrink-0 whitespace-nowrap min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-[background-color,color,transform] duration-150 active:scale-[0.96] ${
                          active
                            ? 'bg-[#155ea3] text-white shadow-2xs'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 lg:max-h-[640px] lg:overflow-y-auto lg:pr-0.5">
                {loading ? (
                  <div className="p-8 text-center text-sm text-slate-600 bg-white rounded-2xl border border-slate-200">
                    Memuat antrean...
                  </div>
                ) : filteredQueue.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-600 bg-white rounded-2xl border border-dashed border-slate-300">
                    Tidak ada resep pada status ini.
                  </div>
                ) : (
                  filteredQueue.map((rx) => {
                    const isSelected = selectedRx?.id === rx.id;
                    const otc = isOtcRx(rx);
                    return (
                      <button
                        key={rx.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => {
                          loadRxDetail(rx.id);
                          setPharmacyMobileTab('workstation');
                        }}
                        className={`w-full text-left p-3.5 rounded-2xl border cursor-pointer transition shadow-2xs ${
                          isSelected
                            ? 'border-[#155ea3] bg-[#e8f2fc]/60 ring-1 ring-[#155ea3]/40'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono font-bold text-sm text-[#0f3d6b] tabular-nums">
                                {rx.prescription_code}
                              </span>
                              {otc && (
                                <span className="px-2 py-0.5 bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold rounded-full">
                                  Pembelian Umum
                                </span>
                              )}
                            </div>
                            <div className="font-semibold text-sm text-slate-900 mt-1">
                              {otc ? 'Pembeli Umum' : rx.patient_name}
                            </div>
                            <div className="text-xs text-slate-600 mt-0.5">
                              {!otc && (
                                <>
                                  <span className="font-mono">{rx.medical_record_number}</span> ·{' '}
                                </>
                              )}
                              {otc
                                ? formatPharmacistDisplay(rx.doctor_name)
                                : formatDoctorDisplay(rx.doctor_name)}
                            </div>
                          </div>

                          <PrescriptionStatusBadge status={rx.status} />
                        </div>

                        <div className="mt-2.5 pt-2 border-t border-slate-200/70 flex items-center justify-between gap-2 text-xs">
                          <span className="text-slate-700 font-medium tabular-nums">
                            {rx.item_count} item obat
                          </span>
                          <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-md px-2 py-0.5">
                            <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                            <span className="font-semibold text-slate-800">{timeAgo(rx.created_at)}</span>
                            <span className="text-slate-500" aria-hidden="true">·</span>
                            <span className="font-mono text-slate-600 tabular-nums">
                              {formatTimeWIB(rx.created_at)}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right: Dispensing Workstation */}
            <div className={`lg:col-span-7 space-y-3 ${pharmacyMobileTab === 'workstation' ? 'block' : 'hidden lg:block'}`}>
              <div className="lg:hidden">
                <button
                  type="button"
                  onClick={() => setPharmacyMobileTab('queue')}
                  className="w-full min-h-[42px] py-2 px-3 bg-white hover:bg-slate-50 border border-slate-200 shadow-2xs text-[#0f3d6b] rounded-xl text-sm font-semibold transition-[background-color,transform] duration-150 active:scale-[0.98] cursor-pointer"
                >
                  ← Kembali ke Antrean Masuk
                </button>
              </div>

              {selectedRx ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-2xs">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 border-b border-slate-200 pb-3.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-base text-slate-900">
                          {isOtcRx(selectedRx) ? 'Pembeli Umum' : selectedRx.patient_name}
                        </h3>
                        {isOtcRx(selectedRx) ? (
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold rounded-full">
                            Pembelian Umum
                          </span>
                        ) : (
                          <span className="font-mono text-xs text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md tabular-nums">
                            {selectedRx.medical_record_number}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-600 mt-1">
                        No. Resep:{' '}
                        <span className="font-mono font-semibold text-slate-800">
                          {selectedRx.prescription_code}
                        </span>{' '}
                        ·{' '}
                        {isOtcRx(selectedRx)
                          ? formatPharmacistDisplay(selectedRx.doctor_name)
                          : formatDoctorDisplay(selectedRx.doctor_name)}
                      </div>
                    </div>

                    <PrescriptionStatusBadge status={selectedRx.status} verbose showDot />
                  </div>

                  {selectedRx.status === 'cancelled' && (
                    <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-950 text-sm space-y-1">
                      <div className="font-bold flex items-center gap-1.5 text-rose-900">
                        <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0" aria-hidden="true" />
                        <span>Resep Dibatalkan Resmi</span>
                      </div>
                      <p className="text-xs">
                        <span className="font-semibold">Alasan:</span>{' '}
                        {selectedRx.cancellation_reason || '—'}
                      </p>
                      {selectedRx.cancelled_by_name && (
                        <p className="text-xs text-rose-800">
                          Dibatalkan oleh: <strong>{selectedRx.cancelled_by_name}</strong>
                          {selectedRx.cancelled_at
                            ? ` pada ${formatDateTimeWIB(selectedRx.cancelled_at)}`
                            : ''}
                        </p>
                      )}
                    </div>
                  )}

                  {selectedRx.allergies && selectedRx.allergies !== 'Tidak Ada' && (
                    <div className="p-3 bg-rose-50 border border-rose-300 rounded-xl text-rose-950 font-semibold text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" aria-hidden="true" />
                      <span>Riwayat Alergi Pasien: {selectedRx.allergies}</span>
                    </div>
                  )}

                  {/* Items List */}
                  <div className="space-y-2.5">
                    <h4 className="font-bold text-xs text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                      <Pill className="w-3.5 h-3.5 text-[#155ea3]" aria-hidden="true" />
                      <span>Daftar Obat Resep</span>
                    </h4>

                    {selectedRx.items &&
                      selectedRx.items.map((item, idx) => (
                        <div
                          key={item.id || idx}
                          className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-sm text-slate-900">
                                {item.medicine_name}
                              </span>
                              {Boolean(item.is_racikan) && (
                                <span className="px-2 py-0.5 bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold rounded-full">
                                  Racikan: {item.racikan_name || 'Formula Puyer'}
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-600 mt-1 tabular-nums">
                              Kebutuhan:{' '}
                              <strong className="text-slate-900">
                                {item.quantity_input} {item.unit_selected}
                              </strong>{' '}
                              ({item.quantity_base_unit} {item.base_unit}) ·{' '}
                              {formatRackLabel(item.rack_location)}
                            </div>
                          </div>
                          <span className="bg-white border border-slate-300 px-3 py-1 rounded-lg text-slate-800 text-xs font-semibold self-start sm:self-auto shrink-0">
                            {item.dosage_instruction}
                          </span>
                        </div>
                      ))}
                  </div>

                  {/* Strict 5 Benar Farmasi Verification (NO "Pilih Semua" shortcut) */}
                  {selectedRx.status !== 'completed' && selectedRx.status !== 'cancelled' && (
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div>
                          <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
                            <ClipboardCheck className="w-4 h-4 text-[#155ea3]" aria-hidden="true" />
                            <span>Verifikasi Wajib 5 Benar Farmasi</span>
                          </h4>
                          <p className="text-xs text-slate-600 mt-0.5">
                            Periksa dan centang satu per satu setiap poin keselamatan pasien sebelum penyerahan obat.
                          </p>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border tabular-nums ${
                            allFiveRightsChecked
                              ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                              : 'bg-amber-50 text-amber-900 border-amber-300'
                          }`}
                        >
                          {allFiveRightsChecked && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                          )}
                          <span>{checkedCount}/5 Terverifikasi</span>
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                        {FIVE_RIGHTS.map((chk) => {
                          const checked = checklist[chk.key];
                          return (
                            <label
                              key={chk.key}
                              htmlFor={`chk-5b-${chk.key}`}
                              className={`flex items-center gap-2.5 min-h-[44px] sm:min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] ${
                                checked
                                  ? 'bg-[#e8f2fc] border-[#155ea3] text-[#0f3d6b]'
                                  : 'bg-white border-slate-300 text-slate-800 hover:border-slate-400'
                              }`}
                            >
                              <input
                                id={`chk-5b-${chk.key}`}
                                type="checkbox"
                                checked={checked}
                                onChange={(e) =>
                                  setChecklist((prev) => ({
                                    ...prev,
                                    [chk.key]: e.target.checked
                                  }))
                                }
                                className="h-4 w-4 rounded border-slate-400 text-[#155ea3] focus:ring-[#155ea3] cursor-pointer"
                              />
                              <span>{chk.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Clean Action Bar */}
                  <div className="pt-3.5 border-t border-slate-200 space-y-3">
                    <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5">
                      <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
                        <button
                          type="button"
                          onClick={handleOpenEtiket}
                          disabled={selectedRx.status === 'cancelled'}
                          className={`min-h-[44px] sm:min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 rounded-xl font-semibold text-sm cursor-pointer disabled:opacity-40 whitespace-nowrap transition-[background-color,transform] duration-150 active:scale-[0.98] ${
                            selectedRx.status !== 'pending' && selectedRx.status !== 'preparing'
                              ? 'col-span-2 sm:col-span-1'
                              : ''
                          }`}
                        >
                          <Printer className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
                          <span>Cetak Struk</span>
                        </button>

                        {(selectedRx.status === 'pending' || selectedRx.status === 'preparing') && (
                          <button
                            type="button"
                            onClick={() => {
                              setRxToCancel(selectedRx);
                              setCancelModalOpen(true);
                            }}
                            className="min-h-[44px] sm:min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-white border border-rose-300 hover:bg-rose-50 text-rose-700 rounded-xl font-semibold text-sm cursor-pointer whitespace-nowrap transition-[background-color,transform] duration-150 active:scale-[0.98]"
                          >
                            <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Batalkan</span>
                          </button>
                        )}
                      </div>

                      <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full sm:w-auto justify-end">
                        {selectedRx.status === 'pending' && (
                          <button
                            type="button"
                            onClick={handleStartPreparing}
                            disabled={startingPrep}
                            className="w-full sm:w-auto min-h-[44px] sm:min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#e8f2fc] border border-[#b7d6f4] hover:bg-[#d8e9fa] text-[#0f3d6b] rounded-xl font-semibold text-sm cursor-pointer disabled:opacity-50 whitespace-nowrap transition-[background-color,transform] duration-150 active:scale-[0.98]"
                          >
                            <FlaskConical className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>{startingPrep ? 'Memperbarui...' : 'Mulai Diracik'}</span>
                          </button>
                        )}

                        {selectedRx.status === 'completed' ? (
                          <span className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 bg-emerald-50 text-emerald-900 rounded-xl font-semibold text-sm border border-emerald-300">
                            <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                            <span>Obat Telah Diserahkan</span>
                          </span>
                        ) : selectedRx.status === 'cancelled' ? (
                          <span className="min-h-[42px] px-4 py-2 bg-rose-50 text-rose-900 rounded-xl font-semibold text-sm border border-rose-300 inline-flex items-center justify-center">
                            Resep Dibatalkan
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={handleDispense}
                            disabled={dispensing || !allFiveRightsChecked}
                            className="w-full sm:w-auto min-h-[46px] sm:min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 sm:px-5 py-2 bg-[#155ea3] hover:bg-[#0f3d6b] text-white rounded-xl font-semibold text-sm cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shadow-xs sm:whitespace-nowrap transition-[background-color,transform] duration-150 active:scale-[0.98] text-center"
                          >
                            <PackageCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>
                              {dispensing
                                ? 'Memproses...'
                                : 'Konfirmasi Penyerahan & Potong Stok'}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    {selectedRx.status !== 'completed' &&
                      selectedRx.status !== 'cancelled' &&
                      !allFiveRightsChecked && (
                        <p className="text-xs text-slate-600 text-center sm:text-right">
                          Lengkapi seluruh 5 ceklis verifikasi farmasi ({checkedCount}/5) untuk mengaktifkan penyerahan obat.
                        </p>
                      )}
                  </div>
                </div>
              ) : (
                <div className="bg-white rounded-2xl p-10 border border-dashed border-slate-300 text-center text-slate-600 text-sm">
                  Pilih resep dari daftar antrean untuk memulai peracikan.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SubTab: Penjualan Bebas & Resep Apotek (OTC) */}
      {activeSubTab === 'otc_prescription' && (
        <OtcPrescriptionView onNavigateToQueue={() => setActiveSubTab?.('queue_dispensing')} />
      )}

      {/* SubTab 2: Peringatan Stok Obat */}
      {(activeSubTab === 'stock_monitoring' || activeSubTab === 'expiry_monitoring') && (
        <StockAlertsTab lowStockMeds={lowStockMeds} />
      )}

      {/* SubTab 3: Riwayat Penyerahan Obat */}
      {activeSubTab === 'dispensed_history' && (
        <DispensedHistoryTab
          completedPrescriptions={completedPrescriptions}
          onOpenEtiket={handleOpenEtiketForRx}
        />
      )}

      <EtiketModal
        isOpen={etiketOpen}
        onClose={() => setEtiketOpen(false)}
        etiketData={etiketData}
      />

      <CancelPrescriptionModal
        isOpen={cancelModalOpen}
        prescription={rxToCancel}
        onClose={() => {
          setCancelModalOpen(false);
          setRxToCancel(null);
        }}
        onSuccess={() => {
          setActionSuccess('Resep berhasil dibatalkan dan alasan audit resmi tersimpan.');
          handleManualReload();
          if (rxToCancel?.id) {
            loadRxDetail(rxToCancel.id);
          }
          setTimeout(() => setActionSuccess(null), 5000);
        }}
      />
    </div>
  );
}
