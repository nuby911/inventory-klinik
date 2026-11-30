import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  UserPlus,
  Search,
  Pill,
  ClipboardPenLine,
  ShieldAlert,
  Send,
  ChevronDown,
  UserRound
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/useAuth';
import { useSocket } from '../../context/useSocket';
import CancelPrescriptionModal from '../../components/common/CancelPrescriptionModal';
import FeedbackBanner from '../../components/ui/FeedbackBanner';
import MedicineCatalogPicker from '../../components/clinical/MedicineCatalogPicker';
import PrescriptionItemCard from '../../components/clinical/PrescriptionItemCard';
import NewPatientModal from './components/NewPatientModal';
import DoctorHistoryTab from './components/DoctorHistoryTab';
import DoctorCatalogTab from './components/DoctorCatalogTab';
import { usePrescriptionCart } from '../../hooks/usePrescriptionCart';
import { calculateAge, checkAllergyConflict, isOtcPrescription } from '../../utils/clinicalUtils';

const DOCTOR_SIGNA_PRESETS = [
  '3 x 1 Tablet Sesudah Makan',
  '2 x 1 Tablet Sesudah Makan',
  '1 x 1 Tablet Malam Hari'
];

export default function DoctorPortal({ activeSubTab }) {
  const { currentUser } = useAuth();
  const { socket } = useSocket();

  const [patients, setPatients] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [newPatientModalOpen, setNewPatientModalOpen] = useState(false);
  const [patientSearchQuery, setPatientSearchQuery] = useState('');
  const [isCreatingPatient, setIsCreatingPatient] = useState(false);

  const [medicines, setMedicines] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [loadingMeds, setLoadingMeds] = useState(true);

  const [doctorMobileTab, setDoctorMobileTab] = useState('catalog');
  const [mobilePatientPickerOpen, setMobilePatientPickerOpen] = useState(false);

  const cart = usePrescriptionCart('3 x 1 Tablet Sesudah Makan');

  const [doctorNotes, setDoctorNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [actionSuccess, setActionSuccess] = useState(null);
  const [actionError, setActionError] = useState(null);

  const [historyPrescriptions, setHistoryPrescriptions] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [rxToCancel, setRxToCancel] = useState(null);
  const successTimerRef = useRef(null);

  const showTemporarySuccess = useCallback((msg, duration = 5000) => {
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

  const fetchPatientsData = useCallback(async () => {
    const res = await api.getPatients();
    return Array.isArray(res.data) ? res.data : [];
  }, []);

  const fetchMedicinesData = useCallback(async () => {
    const res = await api.getMedicines();
    return Array.isArray(res.data) ? res.data : [];
  }, []);

  const fetchDoctorHistoryData = useCallback(async () => {
    const res = await api.getPrescriptions();
    return (res.data || []).filter((rx) => !isOtcPrescription(rx));
  }, []);

  const reloadDoctorHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const rows = await fetchDoctorHistoryData();
      setHistoryPrescriptions(rows);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingHistory(false);
    }
  }, [fetchDoctorHistoryData]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchPatientsData().catch(() => []),
      fetchMedicinesData().catch(() => []),
      fetchDoctorHistoryData().catch(() => [])
    ])
      .then(([pts, meds, hist]) => {
        if (!active) return;
        setPatients(pts);
        if (pts.length > 0) {
          setSelectedPatient((prev) => prev || pts[0]);
        }
        setMedicines(meds);
        setHistoryPrescriptions(hist);
      })
      .finally(() => {
        if (active) setLoadingMeds(false);
      });

    return () => {
      active = false;
    };
  }, [fetchPatientsData, fetchMedicinesData, fetchDoctorHistoryData]);

  // Warn before leaving when prescription pad has unsent items
  useEffect(() => {
    if (cart.items.length === 0) return;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [cart.items.length]);

  useEffect(() => {
    if (!socket) return;
    let active = true;
    let statusTimer = null;
    let stockTimer = null;
    const handleStatusChanged = () => {
      clearTimeout(statusTimer);
      statusTimer = setTimeout(() => {
        fetchDoctorHistoryData()
          .then((rows) => {
            if (active) setHistoryPrescriptions(rows);
          })
          .catch(() => {});
      }, 300);
    };
    const handleStockUpdated = () => {
      clearTimeout(stockTimer);
      stockTimer = setTimeout(() => {
        fetchMedicinesData()
          .then((rows) => {
            if (active) setMedicines(rows);
          })
          .catch(() => {});
      }, 300);
    };

    socket.on('prescription:new', handleStatusChanged);
    socket.on('prescription:status_changed', handleStatusChanged);
    socket.on('prescription:dispensed', handleStatusChanged);
    socket.on('stock:updated', handleStockUpdated);

    return () => {
      active = false;
      clearTimeout(statusTimer);
      clearTimeout(stockTimer);
      socket.off('prescription:new', handleStatusChanged);
      socket.off('prescription:status_changed', handleStatusChanged);
      socket.off('prescription:dispensed', handleStatusChanged);
      socket.off('stock:updated', handleStockUpdated);
    };
  }, [socket, fetchDoctorHistoryData, fetchMedicinesData]);

  const handleSelectPatient = useCallback(
    (patient) => {
      if (!patient) return;
      if (selectedPatient && patient.id !== selectedPatient.id && cart.items.length > 0) {
        cart.resetCart();
      }
      setSelectedPatient(patient);
      setActionError(null);
    },
    [selectedPatient, cart]
  );

  const handleCreatePatient = async (formData) => {
    if (!formData.name.trim()) {
      setActionError('Nama lengkap pasien wajib diisi.');
      return;
    }
    setIsCreatingPatient(true);
    setActionError(null);
    try {
      const res = await api.createPatient(formData);
      const newPt = res.data;
      setPatients((prev) => [newPt, ...prev]);
      handleSelectPatient(newPt);
      setNewPatientModalOpen(false);
      showTemporarySuccess(
        `Pasien baru ${newPt.name} (${newPt.medical_record_number}) berhasil didaftarkan dan dipilih untuk peresepan.`
      );
    } catch (err) {
      setActionError(err.message || 'Gagal mendaftarkan pasien baru.');
    } finally {
      setIsCreatingPatient(false);
    }
  };

  const isContraindicated = useCallback(
    (med) => checkAllergyConflict(selectedPatient?.allergies, med.contraindications),
    [selectedPatient?.allergies]
  );

  const handleAddMedicine = (med) => {
    setActionError(null);
    cart.addMedicine(med, {
      isContraindicated: isContraindicated(med),
      allergyLabel: selectedPatient?.allergies,
      onError: (msg) => setActionError(msg)
    });
  };

  const handleSubmit = async () => {
    if (!selectedPatient) return;
    if (cart.items.length === 0) {
      setActionError('Pilih minimal 1 obat untuk lembar resep.');
      return;
    }

    setSubmitting(true);
    setActionError(null);

    try {
      const payload = {
        patient_id: selectedPatient.id,
        block_on_contraindication: true,
        notes: doctorNotes,
        items: cart.items.map((item) => ({
          medicine_id: item.medicine_id,
          unit_selected: item.unit_selected,
          quantity_input: item.quantity_input,
          dosage_instruction: item.dosage_instruction,
          notes: item.notes
        }))
      };

      const res = await api.createPrescription(payload);
      const warningText = res.warnings?.length ? ` (Peringatan: ${res.warnings.join(' | ')})` : '';
      showTemporarySuccess(
        `E-Resep ${res.data.prescription_code} berhasil dikirim ke antrean apotek.${warningText}`
      );
      cart.resetCart();
      setDoctorNotes('');
      setDoctorMobileTab('catalog');
      reloadDoctorHistory();
    } catch (err) {
      setActionError(err.message || 'Gagal mengirim resep');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredPatients = useMemo(() => {
    if (!patientSearchQuery.trim()) return patients;
    const q = patientSearchQuery.toLowerCase();
    return patients.filter(
      (p) =>
        p.name?.toLowerCase().includes(q) ||
        p.medical_record_number?.toLowerCase().includes(q)
    );
  }, [patients, patientSearchQuery]);

  const selectedPatientInFiltered = useMemo(
    () => Boolean(selectedPatient && filteredPatients.some((p) => p.id === selectedPatient.id)),
    [selectedPatient, filteredPatients]
  );

  const catalogMeds = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return medicines.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.code.toLowerCase().includes(q) ||
        (m.rack_location && m.rack_location.toLowerCase().includes(q))
    );
  }, [medicines, searchQuery]);

  const filteredMeds = useMemo(() => {
    return catalogMeds.filter(
      (m) =>
        selectedCategory === 'Semua' ||
        m.category?.toLowerCase() === selectedCategory.toLowerCase()
    );
  }, [catalogMeds, selectedCategory]);

  return (
    <div className="space-y-3 sm:space-y-4 font-sans pb-8">
      {/* Tab 1: Tulis E-Resep */}
      {activeSubTab === 'write_prescription' && (
        <div className="space-y-3 sm:space-y-4">
          {/* Mobile Compact Active Patient Bar (< lg) — Progressive Disclosure saves ~135px above the fold */}
          <div className="lg:hidden bg-white rounded-2xl border border-slate-200 p-3 shadow-2xs space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div className="w-9 h-9 rounded-xl bg-[#e8f2fc] text-[#155ea3] border border-[#b7d6f4] flex items-center justify-center shrink-0">
                  <UserRound className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-sm text-slate-900 truncate leading-tight">
                    {selectedPatient?.name || 'Memuat pasien...'}
                  </div>
                  <div className="text-[11px] text-slate-600 flex items-center gap-1.5 mt-0.5 truncate">
                    {selectedPatient?.medical_record_number && (
                      <span className="font-mono font-semibold text-slate-700 tabular-nums">
                        {selectedPatient.medical_record_number}
                      </span>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {calculateAge(selectedPatient?.date_of_birth) ?? '-'} th (
                      {selectedPatient?.gender === 'L' ? 'L' : 'P'})
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setMobilePatientPickerOpen((prev) => !prev)}
                  aria-expanded={mobilePatientPickerOpen}
                  className="inline-flex items-center gap-1 min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold transition-[background-color,transform] duration-150 active:scale-[0.96] cursor-pointer whitespace-nowrap"
                >
                  <span>Ganti</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-150 ${
                      mobilePatientPickerOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => setNewPatientModalOpen(true)}
                  aria-label="Daftarkan pasien baru"
                  className="inline-flex items-center gap-1 min-h-[38px] px-2.5 py-1.5 rounded-xl bg-[#155ea3] hover:bg-[#0f3d6b] text-white text-xs font-semibold shadow-2xs transition-[background-color,transform] duration-150 active:scale-[0.96] cursor-pointer whitespace-nowrap"
                >
                  <UserPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Baru</span>
                </button>
              </div>
            </div>

            {selectedPatient?.allergies && selectedPatient.allergies !== 'Tidak Ada' && (
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-rose-50 border border-rose-200 text-rose-900 rounded-xl font-semibold text-xs">
                <ShieldAlert className="w-3.5 h-3.5 text-rose-700 shrink-0" aria-hidden="true" />
                <span className="truncate">Alergi: {selectedPatient.allergies} (Sediaan Terkait Dikunci)</span>
              </div>
            )}

            {mobilePatientPickerOpen && (
              <div className="pt-2.5 border-t border-slate-200 space-y-2">
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    aria-label="Cari pasien berdasarkan nama atau nomor RM"
                    placeholder="Cari nama pasien atau RM..."
                    value={patientSearchQuery}
                    onChange={(e) => setPatientSearchQuery(e.target.value)}
                    className="w-full min-h-[40px] pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-500 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
                  />
                </div>
                <select
                  aria-label="Pilih pasien aktif"
                  value={selectedPatientInFiltered ? selectedPatient.id : ''}
                  onChange={(e) => {
                    const p = patients.find((x) => x.id === Number(e.target.value));
                    if (p) {
                      handleSelectPatient(p);
                      setMobilePatientPickerOpen(false);
                    }
                  }}
                  className="w-full min-h-[42px] bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-medium text-sm focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
                >
                  {filteredPatients.length === 0 ? (
                    <option value="">Pasien tidak ditemukan</option>
                  ) : (
                    <>
                      {!selectedPatientInFiltered && (
                        <option value="" disabled>
                          — Pilih pasien ({filteredPatients.length} hasil) —
                        </option>
                      )}
                      {filteredPatients.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.medical_record_number})
                        </option>
                      ))}
                    </>
                  )}
                </select>
              </div>
            )}
          </div>

          {/* Desktop Patient Header Card (>= lg) */}
          <div className="hidden lg:flex bg-white rounded-2xl border border-slate-200 p-4 flex-row items-center justify-between gap-3.5 shadow-2xs">
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-base text-slate-900">
                  {selectedPatient?.name || 'Memuat pasien...'}
                </span>
                {selectedPatient?.medical_record_number && (
                  <span className="font-mono text-xs text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md tabular-nums">
                    {selectedPatient.medical_record_number}
                  </span>
                )}
                {selectedPatient?.insurance_type && (
                  <span className="text-xs font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">
                    {selectedPatient.insurance_type}
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>
                  Usia: {calculateAge(selectedPatient?.date_of_birth) ?? '-'} Tahun (
                  {selectedPatient?.gender === 'L' ? 'Laki-laki' : 'Perempuan'})
                </span>
                <span aria-hidden="true">·</span>
                <span>Gol. Darah: {selectedPatient?.blood_type || '-'}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  BB: {selectedPatient?.weight_kg != null ? `${selectedPatient.weight_kg} kg` : '-'}
                </span>
              </div>
              {selectedPatient?.allergies && selectedPatient.allergies !== 'Tidak Ada' && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-rose-50 border border-rose-300 text-rose-900 rounded-lg font-semibold text-xs">
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-700 shrink-0" aria-hidden="true" />
                  <span>Alergi: {selectedPatient.allergies} (Sediaan Terkait Dikunci)</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 w-auto">
              <button
                type="button"
                onClick={() => setNewPatientModalOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 py-1.5 bg-[#155ea3] hover:bg-[#0f3d6b] text-white rounded-xl text-sm font-semibold shadow-2xs transition-[background-color,transform] duration-150 active:scale-[0.98] cursor-pointer shrink-0 whitespace-nowrap"
                title="Daftarkan pasien baru"
              >
                <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Pasien Baru</span>
              </button>

              <div className="flex items-center gap-2 flex-1">
                <div className="relative w-44">
                  <Search
                    className="w-4 h-4 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    aria-label="Cari pasien berdasarkan nama atau nomor RM"
                    placeholder="Cari pasien / RM..."
                    value={patientSearchQuery}
                    onChange={(e) => setPatientSearchQuery(e.target.value)}
                    className="w-full min-h-[38px] pl-8 pr-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-500 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
                  />
                </div>
                <select
                  aria-label="Pilih pasien aktif"
                  value={selectedPatientInFiltered ? selectedPatient.id : ''}
                  onChange={(e) => {
                    const p = patients.find((x) => x.id === Number(e.target.value));
                    if (p) handleSelectPatient(p);
                  }}
                  className="min-h-[38px] min-w-[230px] bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-slate-900 font-medium text-sm focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
                >
                  {filteredPatients.length === 0 ? (
                    <option value="">Pasien tidak ditemukan</option>
                  ) : (
                    <>
                      {!selectedPatientInFiltered && (
                        <option value="" disabled>
                          — Pilih pasien ({filteredPatients.length} hasil) —
                        </option>
                      )}
                      {filteredPatients.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.medical_record_number})
                        </option>
                      ))}
                    </>
                  )}
                </select>
              </div>
            </div>
          </div>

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

          {/* Mobile Segmented Switcher (< lg) */}
          <div className="lg:hidden grid grid-cols-2 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold gap-1">
            <button
              type="button"
              onClick={() => setDoctorMobileTab('catalog')}
              aria-pressed={doctorMobileTab === 'catalog'}
              className={`min-h-[42px] px-2 py-2 text-center rounded-lg transition-[background-color,color,transform] duration-150 active:scale-[0.98] cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                doctorMobileTab === 'catalog'
                  ? 'bg-white text-[#0f3d6b] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Pill className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Katalog Obat</span>
              <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-slate-200/80 text-slate-800 tabular-nums">
                {filteredMeds.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setDoctorMobileTab('pad')}
              aria-pressed={doctorMobileTab === 'pad'}
              className={`min-h-[42px] px-2 py-2 text-center rounded-lg transition-[background-color,color,transform] duration-150 active:scale-[0.98] cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                doctorMobileTab === 'pad'
                  ? 'bg-[#155ea3] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ClipboardPenLine className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Lembar Resep</span>
              {cart.items.length > 0 && (
                <span
                  className={`px-1.5 py-0.5 text-[11px] rounded-full font-bold tabular-nums ${
                    doctorMobileTab === 'pad'
                      ? 'bg-white text-[#155ea3]'
                      : 'bg-[#c81011] text-white'
                  }`}
                >
                  {cart.items.length}
                </span>
              )}
            </button>
          </div>

          {/* Two Columns: Catalog & Prescription Pad */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
            <div className={`lg:col-span-5 ${doctorMobileTab === 'catalog' ? 'block' : 'hidden lg:block'}`}>
              <MedicineCatalogPicker
                title="Pilih Obat di Klinik"
                medicines={filteredMeds}
                loading={loadingMeds}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                selectedCategory={selectedCategory}
                onCategoryChange={setSelectedCategory}
                selectedItems={cart.items}
                isContraindicated={isContraindicated}
                onAddMedicine={handleAddMedicine}
                addLabel="Pilih"
                addedLabel="+ Tambah Lagi"
              />

              {doctorMobileTab === 'catalog' && cart.items.length > 0 && (
                <div className="lg:hidden sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 pt-2">
                  <button
                    type="button"
                    onClick={() => setDoctorMobileTab('pad')}
                    className="w-full min-h-[48px] py-2.5 px-4 bg-[#155ea3] hover:bg-[#0f3d6b] text-white font-semibold text-sm rounded-2xl shadow-lg flex items-center justify-between transition-[background-color,transform] duration-150 active:scale-[0.98] cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-white text-[#155ea3] flex items-center justify-center font-bold text-xs tabular-nums">
                        {cart.items.length}
                      </span>
                      <span>Obat di Resep</span>
                    </span>
                    <span>Buka Lembar →</span>
                  </button>
                </div>
              )}
            </div>

            {/* Prescription Pad */}
            <div className={`lg:col-span-7 space-y-3 ${doctorMobileTab === 'pad' ? 'block' : 'hidden lg:block'}`}>
              <div className="lg:hidden">
                <button
                  type="button"
                  onClick={() => setDoctorMobileTab('catalog')}
                  className="w-full min-h-[42px] py-2 px-3 bg-white hover:bg-slate-50 border border-slate-200 shadow-2xs text-[#0f3d6b] rounded-xl text-sm font-semibold transition-[background-color,transform] duration-150 active:scale-[0.98] cursor-pointer"
                >
                  ← Tambah Obat Lain (Buka Katalog)
                </button>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-2">
                    <ClipboardPenLine className="w-4 h-4 text-[#155ea3] shrink-0" aria-hidden="true" />
                    <h3 className="font-bold text-sm text-[#0f3d6b]">
                      Resep Standar ({cart.items.length})
                    </h3>
                  </div>
                  <span className="text-xs font-semibold text-slate-600 tabular-nums">
                    {cart.items.length} obat dipilih
                  </span>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-600 font-semibold">
                    <span>Daftar Obat yang Diresepkan</span>
                    <span className="tabular-nums">{cart.items.length} item</span>
                  </div>

                  {cart.items.length === 0 ? (
                    <div className="py-10 px-4 text-center text-slate-600 bg-slate-50 rounded-xl border border-dashed border-slate-300 text-sm">
                      Belum ada obat yang dipilih. Silakan pilih dari katalog di sebelah kiri.
                    </div>
                  ) : (
                    cart.items.map((item, idx) => (
                      <PrescriptionItemCard
                        key={`${item.medicine_id}-${idx}`}
                        item={item}
                        index={idx}
                        signaPresets={DOCTOR_SIGNA_PRESETS}
                        onUnitChange={cart.changeUnit}
                        onQtyChange={cart.changeQty}
                        onQtySet={cart.setQty}
                        onSignaChange={cart.updateSigna}
                        onRemove={cart.removeItem}
                      />
                    ))
                  )}
                </div>

                <div>
                  <label htmlFor="doc-notes" className="text-xs font-semibold text-slate-700 block mb-1">
                    Catatan Dokter (Opsional)
                  </label>
                  <input
                    id="doc-notes"
                    type="text"
                    value={doctorNotes}
                    onChange={(e) => setDoctorNotes(e.target.value)}
                    placeholder="Instruksi tambahan untuk farmasi..."
                    className="w-full min-h-[40px] text-sm bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 placeholder:text-slate-500 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
                  />
                </div>

                <div className="pt-3 border-t border-slate-200 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      cart.resetCart();
                      setDoctorNotes('');
                    }}
                    disabled={cart.items.length === 0 && !doctorNotes}
                    className="w-full sm:w-auto min-h-[42px] sm:min-h-[40px] text-sm font-semibold text-slate-700 hover:text-slate-900 cursor-pointer py-2 px-3.5 rounded-xl hover:bg-slate-100 transition-colors disabled:opacity-40"
                  >
                    Reset Form
                  </button>

                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={submitting || cart.items.length === 0}
                    className="w-full sm:w-auto min-h-[46px] sm:min-h-[42px] px-5 py-2.5 bg-[#155ea3] hover:bg-[#0f3d6b] text-white font-semibold text-sm rounded-xl shadow-xs transition-[background-color,transform] duration-150 active:scale-[0.98] cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2"
                  >
                    <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{submitting ? 'Mengirim...' : 'Kirim E-Resep ke Apotek'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Riwayat Resep Pasien */}
      {activeSubTab === 'prescription_history' && (
        <DoctorHistoryTab
          prescriptions={historyPrescriptions}
          loading={loadingHistory}
          currentUserId={currentUser?.id}
          onReload={reloadDoctorHistory}
          onRequestCancel={(rx) => {
            setRxToCancel(rx);
            setCancelModalOpen(true);
          }}
        />
      )}

      {/* Tab 3: Katalog & Stok Live */}
      {activeSubTab === 'medicine_catalog' && (
        <DoctorCatalogTab
          medicines={catalogMeds}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />
      )}

      <NewPatientModal
        isOpen={newPatientModalOpen}
        onClose={() => setNewPatientModalOpen(false)}
        onCreatePatient={handleCreatePatient}
        isCreating={isCreatingPatient}
      />

      <CancelPrescriptionModal
        isOpen={cancelModalOpen}
        prescription={rxToCancel}
        onClose={() => {
          setCancelModalOpen(false);
          setRxToCancel(null);
        }}
        onSuccess={() => {
          showTemporarySuccess(
            'Resep berhasil dibatalkan dan alasan resmi tercatat dalam audit rekam medis.'
          );
          reloadDoctorHistory();
        }}
      />
    </div>
  );
}
