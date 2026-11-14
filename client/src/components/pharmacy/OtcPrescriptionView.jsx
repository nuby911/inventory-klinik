import React, { useState, useEffect, useCallback } from 'react';
import { 
  ShoppingBag, 
  Search, 
  Pill, 
  FileText, 
  AlertTriangle, 
  CheckCircle2, 
  Printer, 
  Zap, 
  Clock, 
  ShieldCheck
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/useAuth';
import { useSocket } from '../../context/useSocket';
import EtiketModal from './EtiketModal';

function calculateAge(birthDateStr) {
  if (!birthDateStr) return null;
  const birth = new Date(birthDateStr);
  if (isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age;
}

const OTC_SIGNA_PRESETS = [
  '3 x 1 Tablet Sesudah Makan',
  '2 x 1 Tablet Sesudah Makan',
  '1 x 1 Tablet Malam Hari',
  'Bila Demam / Nyeri (PRN)',
  '3 x 1 Sendok Takar (5ml)',
  'Oleskan Tipis 2-3x Sehari',
  'Gunakan Sesuai Petunjuk Apoteker'
];

export default function OtcPrescriptionView({ onNavigateToQueue }) {
  const { currentUser } = useAuth();
  const { socket } = useSocket();

  // Mode: 'walkin' (Pembeli Umum Luar) | 'registered' (Pasien Terdaftar Klinik)
  const [buyerMode, setBuyerMode] = useState('walkin');
  const [isCito, setIsCito] = useState(false);

  // Walk-in form state
  const [walkinName, setWalkinName] = useState('Pembeli Umum');
  const [walkinPhone, setWalkinPhone] = useState('');
  const [walkinAllergies, setWalkinAllergies] = useState('Tidak Ada');
  const [walkinNotes, setWalkinNotes] = useState('');

  // Registered patient state
  const [patients, setPatients] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [patientSearchQuery, setPatientSearchQuery] = useState('');

  // Medicines Catalog State
  const [medicines, setMedicines] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [loadingMeds, setLoadingMeds] = useState(true);

  // Mobile Tab Switcher (< lg)
  const [mobileTab, setMobileTab] = useState('catalog'); // 'catalog' | 'pad'

  // Prescription Items State
  const [prescriptionType, setPrescriptionType] = useState('standard'); // 'standard' | 'racikan'
  const [prescriptionItems, setPrescriptionItems] = useState([]);

  // Racikan
  const [racikanName, setRacikanName] = useState('Puyer Obat Batuk / Pilek');
  const [racikanQty, setRacikanQty] = useState(10);
  const [racikanSigna, setRacikanSigna] = useState('3 x 1 Bungkus Sesudah Makan');

  // Submitting & Feedback
  const [submitting, setSubmitting] = useState(false);
  const [actionSuccess, setActionSuccess] = useState(null);
  const [actionError, setActionError] = useState(null);

  // Etiket Modal after dispensing
  const [etiketOpen, setEtiketOpen] = useState(false);
  const [etiketData, setEtiketData] = useState(null);

  const loadPatients = useCallback(async () => {
    try {
      const res = await api.getPatients();
      setPatients(res.data || []);
      if (res.data?.length > 0 && !selectedPatient) {
        setSelectedPatient(res.data[0]);
      }
    } catch (e) {
      console.error('Failed to load patients:', e);
    }
  }, [selectedPatient]);

  const loadMedicines = useCallback(async () => {
    try {
      setLoadingMeds(true);
      const res = await api.getMedicines();
      setMedicines(res.data || []);
    } catch (e) {
      console.error('Failed to load medicines:', e);
    } finally {
      setLoadingMeds(false);
    }
  }, []);

  useEffect(() => {
    loadPatients();
    loadMedicines();
  }, [loadPatients, loadMedicines]);

  useEffect(() => {
    if (!socket) return;
    const handleStockUpdated = () => {
      loadMedicines();
    };
    socket.on('stock:updated', handleStockUpdated);
    return () => {
      socket.off('stock:updated', handleStockUpdated);
    };
  }, [socket, loadMedicines]);

  // Current active allergy string depending on mode
  const currentAllergies = buyerMode === 'registered' 
    ? (selectedPatient?.allergies || 'Tidak Ada')
    : (walkinAllergies || 'Tidak Ada');

  const isContraindicated = (med) => {
    if (!currentAllergies || currentAllergies === 'Tidak Ada' || currentAllergies === '-' || !med.contraindications) {
      return false;
    }
    const allergyTokens = currentAllergies.toLowerCase().split(/[,/;|]+/).map(s => s.trim()).filter(Boolean);
    const contraTokens = med.contraindications.toLowerCase().split(/[,/;|]+/).map(s => s.trim()).filter(Boolean);

    for (const at of allergyTokens) {
      for (const ct of contraTokens) {
        if (at === ct) return true;
        const cleanAt = at.replace(/\b(alergi|golongan|obat|terhadap)\b/g, '').trim();
        const cleanCt = ct.replace(/\b(alergi|golongan|obat|terhadap)\b/g, '').trim();
        if (cleanAt && cleanCt && (cleanAt.includes(cleanCt) || cleanCt.includes(cleanAt))) {
          return true;
        }
      }
    }
    return false;
  };

  const handleAddMedicine = (med) => {
    if (isContraindicated(med)) {
      setActionError(`Obat '${med.name}' memiliki potensi kontraindikasi dengan riwayat alergi (${currentAllergies}).`);
      return;
    }
    if (med.total_stock <= 0) {
      setActionError(`Stok obat '${med.name}' sedang KOSONG (0 ${med.base_unit}). Tidak dapat ditambahkan.`);
      return;
    }

    const existingIndex = prescriptionItems.findIndex(i => i.medicine_id === med.id);
    if (existingIndex !== -1) {
      const updated = [...prescriptionItems];
      updated[existingIndex].quantity_input += 1;
      updated[existingIndex].quantity_base_unit = updated[existingIndex].quantity_input * updated[existingIndex].conversion_ratio;
      setPrescriptionItems(updated);
      return;
    }

    const defaultUnit = med.units && med.units.length > 1 ? med.units[1].unit_name : med.base_unit;
    const unitObj = med.units?.find(u => u.unit_name === defaultUnit) || { conversion_ratio: 1 };

    setPrescriptionItems([
      ...prescriptionItems,
      {
        medicine_id: med.id,
        medicine_name: med.name,
        medicine_code: med.code,
        base_unit: med.base_unit,
        unit_selected: defaultUnit,
        conversion_ratio: unitObj.conversion_ratio,
        quantity_input: 1,
        quantity_base_unit: 1 * unitObj.conversion_ratio,
        dosage_instruction: '3 x 1 Tablet Sesudah Makan',
        notes: '',
        availableUnits: med.units || [{ unit_name: med.base_unit, conversion_ratio: 1, is_base_unit: true }]
      }
    ]);
  };

  const handleQtyChange = (index, delta) => {
    const item = prescriptionItems[index];
    const newQty = Math.max(1, item.quantity_input + delta);
    const updated = [...prescriptionItems];
    updated[index] = {
      ...item,
      quantity_input: newQty,
      quantity_base_unit: newQty * item.conversion_ratio
    };
    setPrescriptionItems(updated);
  };

  const handleUnitChange = (index, newUnit) => {
    const item = prescriptionItems[index];
    const unitObj = item.availableUnits.find(u => u.unit_name === newUnit) || { conversion_ratio: 1 };
    const updated = [...prescriptionItems];
    updated[index] = {
      ...item,
      unit_selected: newUnit,
      conversion_ratio: unitObj.conversion_ratio,
      quantity_base_unit: item.quantity_input * unitObj.conversion_ratio
    };
    setPrescriptionItems(updated);
  };

  const handleRemoveItem = (index) => {
    setPrescriptionItems(prescriptionItems.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (directDispense = false) => {
    if (prescriptionItems.length === 0) {
      setActionError('Pilih minimal 1 obat untuk transaksi pembelian apotek.');
      return;
    }

    if (buyerMode === 'walkin' && !walkinName.trim()) {
      setActionError('Nama pembeli umum wajib diisi (misal: Pembeli Umum / Tn. Budi).');
      return;
    }

    if (buyerMode === 'registered' && !selectedPatient) {
      setActionError('Pilih pasien terdaftar klinik yang akan dilayani.');
      return;
    }

    setSubmitting(true);
    setActionError(null);

    try {
      const isRacikan = prescriptionType === 'racikan';
      const notesCombined = isRacikan 
        ? `[RACIKAN APOTEK: ${racikanName} (${racikanQty} Bungkus) - Signa: ${racikanSigna}] ${walkinNotes}`.trim()
        : (walkinNotes.trim() ? `[PENJUALAN BEBAS APOTEK] ${walkinNotes.trim()}` : '[PENJUALAN BEBAS APOTEK]');

      const payload = {
        prescription_type: 'otc',
        direct_dispense: directDispense,
        is_cito: isCito ? 1 : 0,
        notes: notesCombined,
        items: prescriptionItems.map(item => ({
          medicine_id: item.medicine_id,
          unit_selected: item.unit_selected,
          quantity_input: item.quantity_input,
          dosage_instruction: isRacikan ? racikanSigna : item.dosage_instruction,
          is_racikan: isRacikan ? 1 : 0,
          racikan_name: isRacikan ? `${racikanName} (${racikanQty} Bungkus)` : null,
          notes: item.notes
        }))
      };

      if (buyerMode === 'registered') {
        payload.patient_id = selectedPatient.id;
      } else {
        payload.patient_name = walkinName.trim();
        payload.patient_phone = walkinPhone.trim() || null;
        payload.patient_allergies = walkinAllergies.trim() || 'Tidak Ada';
      }

      const res = await api.createPrescription(payload);
      const created = res.data;

      if (directDispense && res.dispensed) {
        setActionSuccess(`Transaksi ${created.prescription_code} BERHASIL! Obat langsung diserahkan & stok terpotong FEFO.`);
        // Pre-fetch etiket data for immediate print option
        try {
          const etiketRes = await api.getEtiketData(created.id);
          setEtiketData(etiketRes.data);
        } catch {
          // silent
        }
      } else {
        setActionSuccess(`Resep Apotek ${created.prescription_code} berhasil dibuat dan masuk antrean farmasi.`);
      }

      // Reset form
      setPrescriptionItems([]);
      setWalkinNotes('');
      setIsCito(false);
      setMobileTab('catalog');

      setTimeout(() => setActionSuccess(null), 6000);
    } catch (err) {
      setActionError(err.message || 'Gagal memproses transaksi resep apotek.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredPatients = patients.filter(p => {
    if (!patientSearchQuery.trim()) return true;
    const q = patientSearchQuery.toLowerCase();
    return (
      (p.name && p.name.toLowerCase().includes(q)) ||
      (p.medical_record_number && p.medical_record_number.toLowerCase().includes(q))
    );
  });

  const filteredMeds = medicines.filter(m => {
    const matchSearch = m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        m.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        (m.rack_location && m.rack_location.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchCat = selectedCategory === 'Semua' || m.category?.toLowerCase() === selectedCategory.toLowerCase();
    return matchSearch && matchCat;
  });

  return (
    <div className="space-y-4 font-sans">
      {/* 1. Header Banner & Pharmacist Accountability */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#155ea3]/10 text-[#155ea3] border border-[#155ea3]/20 flex items-center justify-center shrink-0 shadow-xs">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-extrabold text-base sm:text-lg text-slate-900 tracking-tight">
                Penjualan Bebas & Resep Apotek
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                Layanan Langsung (OTC)
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Pelayanan penjualan obat bebas, obat bebas terbatas, dan resep mandiri farmasi tanpa pemeriksaan dokter.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-600 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <div className="font-bold text-slate-900 leading-tight">
              {currentUser?.name || 'Apoteker Penanggung Jawab'}
            </div>
            <div className="text-[10px] font-mono text-slate-500 mt-0.5">
              {currentUser?.sip_number || 'STRA Kemenkes RI'}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Customer / Buyer Selector Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-100 pb-3">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
            <span>Identitas Pembeli Obat:</span>
          </span>

          {/* Segmented Mode Switcher */}
          <div className="inline-flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs font-medium">
            <button
              type="button"
              onClick={() => setBuyerMode('walkin')}
              className={`px-3 py-1.5 rounded-md transition cursor-pointer font-semibold ${
                buyerMode === 'walkin'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pembeli Umum (Walk-in)
            </button>
            <button
              type="button"
              onClick={() => setBuyerMode('registered')}
              className={`px-3 py-1.5 rounded-md transition cursor-pointer font-semibold ${
                buyerMode === 'registered'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pilih Pasien Terdaftar
            </button>
          </div>
        </div>

        {buyerMode === 'walkin' ? (
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
            <div className="sm:col-span-4">
              <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                Nama Pembeli <span className="text-rose-500">*</span>:
              </label>
              <input
                type="text"
                value={walkinName}
                onChange={(e) => setWalkinName(e.target.value)}
                placeholder="Contoh: Tn. Budi Santoso / Pembeli Umum"
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-900 font-semibold focus:outline-hidden focus:border-[#155ea3] focus:bg-white"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                No. HP / WA (Opsional):
              </label>
              <input
                type="text"
                value={walkinPhone}
                onChange={(e) => setWalkinPhone(e.target.value)}
                placeholder="Contoh: 0812-3456-7890"
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800 focus:outline-hidden focus:border-[#155ea3] focus:bg-white"
              />
            </div>
            <div className="sm:col-span-5">
              <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                Riwayat Alergi Obat (Opsional):
              </label>
              <input
                type="text"
                value={walkinAllergies}
                onChange={(e) => setWalkinAllergies(e.target.value)}
                placeholder="Tidak Ada / Penisilin / Sulfa..."
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800 focus:outline-hidden focus:border-[#155ea3] focus:bg-white"
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs items-center">
            <div className="sm:col-span-5">
              <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                Cari & Pilih Pasien Rekam Medis:
              </label>
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <input
                    type="text"
                    placeholder="Cari nama / nomor RM..."
                    value={patientSearchQuery}
                    onChange={(e) => setPatientSearchQuery(e.target.value)}
                    className="w-full pl-7 pr-2.5 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-hidden focus:border-[#155ea3] focus:bg-white"
                  />
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-2.5 pointer-events-none" />
                </div>
                <select
                  value={selectedPatient?.id || ''}
                  onChange={(e) => {
                    const p = patients.find(x => x.id === Number(e.target.value));
                    if (p) setSelectedPatient(p);
                  }}
                  className="bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800 font-medium text-xs focus:outline-hidden focus:border-[#155ea3] flex-1 max-w-[200px]"
                >
                  {filteredPatients.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.medical_record_number})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="sm:col-span-7 bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-slate-900">{selectedPatient?.name || '-'}</span>
                  <span className="font-mono text-slate-500 bg-white px-1.5 py-0.5 rounded text-[11px] border border-slate-200">
                    {selectedPatient?.medical_record_number || '-'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-2">
                  <span>Usia: {calculateAge(selectedPatient?.date_of_birth) ?? '-'} Thn ({selectedPatient?.gender === 'L' ? 'L' : 'P'})</span>
                  <span>•</span>
                  <span>Gol: {selectedPatient?.blood_type || 'O+'}</span>
                  <span>•</span>
                  <span>Asuransi: {selectedPatient?.insurance_type || 'Umum'}</span>
                </div>
              </div>

              {selectedPatient?.allergies && selectedPatient.allergies !== 'Tidak Ada' && (
                <span className="px-2.5 py-1 bg-rose-50 border border-rose-300 text-rose-800 rounded font-semibold text-[11px]">
                  Alergi: {selectedPatient.allergies}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 3. Feedback Alerts */}
      {actionSuccess && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-300 rounded-xl text-xs font-medium text-emerald-900 flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{actionSuccess}</span>
            {onNavigateToQueue && (
              <button
                type="button"
                onClick={onNavigateToQueue}
                className="ml-2 font-bold text-emerald-800 hover:text-emerald-950 underline cursor-pointer"
              >
                Lihat di Antrean Farmasi →
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {etiketData && (
              <button
                type="button"
                onClick={() => setEtiketOpen(true)}
                className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition shadow-xs"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak Etiket</span>
              </button>
            )}
            <button 
              onClick={() => setActionSuccess(null)}
              className="text-emerald-700 hover:text-emerald-900 font-bold p-1 cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {actionError && (
        <div className="p-3.5 bg-rose-50 border border-rose-300 rounded-xl text-xs font-medium text-rose-900 flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button 
            onClick={() => setActionError(null)}
            className="text-rose-700 hover:text-rose-900 font-bold p-1 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* 4. Mobile Segmented Switcher (< lg) */}
      <div className="lg:hidden flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-semibold">
        <button
          type="button"
          onClick={() => setMobileTab('catalog')}
          className={`flex-1 py-2 text-center rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 ${
            mobileTab === 'catalog'
              ? 'bg-white text-slate-900 shadow-xs font-bold'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Pill className="w-3.5 h-3.5 shrink-0" />
          <span>Katalog Obat Apotek</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-200 text-slate-700">
            {filteredMeds.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('pad')}
          className={`flex-1 py-2 text-center rounded-lg transition relative cursor-pointer flex items-center justify-center gap-1.5 ${
            mobileTab === 'pad'
              ? 'bg-[#155ea3] text-white shadow-xs font-bold'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <FileText className="w-3.5 h-3.5 shrink-0" />
          <span>Lembar Pembelian</span>
          {prescriptionItems.length > 0 && (
            <span className={`px-1.5 py-0.2 text-[10px] rounded-full font-bold ${
              mobileTab === 'pad' ? 'bg-white text-[#155ea3]' : 'bg-[#155ea3] text-white'
            }`}>
              {prescriptionItems.length}
            </span>
          )}
        </button>
      </div>

      {/* 5. Main Workstation: Catalog on Left, Prescription Pad on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Catalog */}
        <div className={`lg:col-span-5 space-y-3 ${mobileTab === 'catalog' ? 'block' : 'hidden lg:block'}`}>
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="font-bold text-xs text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                <Pill className="w-3.5 h-3.5 text-[#155ea3]" />
                <span>Pilih Sediaan Obat Apotek</span>
              </span>
              <span className="text-[11px] font-mono text-slate-500">{filteredMeds.length} item</span>
            </div>

            <div className="relative">
              <input
                type="text"
                placeholder="Cari nama obat, kode, atau rak..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-hidden focus:border-[#155ea3] focus:bg-white"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-3 pointer-events-none" />
            </div>

            {/* Category pills */}
            <div className="flex items-center gap-1 flex-wrap">
              {['Semua', 'padat', 'cair', 'salep'].map(cat => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition ${
                    selectedCategory === cat
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat === 'Semua' ? 'Semua' : cat === 'padat' ? 'Tablet / Kapsul' : cat === 'cair' ? 'Sirup / Cair' : 'Salep'}
                </button>
              ))}
            </div>
          </div>

          {/* Medicines List */}
          <div className="space-y-2 max-h-[580px] overflow-y-auto pr-1">
            {loadingMeds ? (
              <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-xl border border-slate-200">
                Memuat katalog obat...
              </div>
            ) : filteredMeds.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-xl border border-dashed border-slate-200">
                Tidak ada obat yang cocok dengan pencarian.
              </div>
            ) : (
              filteredMeds.map(med => {
                const contra = isContraindicated(med);
                const isSelected = prescriptionItems.some(i => i.medicine_id === med.id);
                return (
                  <div
                    key={med.id}
                    className={`bg-white rounded-xl p-3.5 border text-xs transition shadow-xs ${
                      contra 
                        ? 'border-rose-300 bg-rose-50/40' 
                        : isSelected
                        ? 'border-[#155ea3]/40 bg-blue-50/20'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900 text-xs sm:text-sm">
                          {med.name}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          <span className="font-mono text-slate-400">{med.code}</span> • Lokasi: <span className="font-semibold text-slate-700">{med.rack_location || 'Rak Apotek'}</span>
                        </div>
                      </div>

                      <span className={`font-mono font-bold text-[11px] px-2 py-0.5 rounded-lg border ${
                        med.total_stock <= 0
                          ? 'bg-rose-50 text-rose-800 border-rose-200'
                          : med.total_stock <= (med.min_stock_alert || 10)
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-slate-100 text-slate-800 border-slate-200'
                      }`}>
                        {med.total_stock} {med.base_unit}
                      </span>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                      <span className="text-slate-500 font-medium">
                        {med.breakdownText || `${med.total_stock} ${med.base_unit}`}
                      </span>

                      {contra ? (
                        <span className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">
                          Kontraindikasi Alergi
                        </span>
                      ) : med.total_stock <= 0 ? (
                        <span className="text-[10px] font-bold text-slate-400 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full">
                          Stok Habis
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleAddMedicine(med)}
                          className="px-3 py-1 bg-slate-900 hover:bg-[#155ea3] text-white rounded-lg font-bold cursor-pointer transition text-xs shadow-xs active:scale-98"
                        >
                          + Masukkan
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Floating Mobile Tab Switcher Button */}
          {mobileTab === 'catalog' && prescriptionItems.length > 0 && (
            <div className="lg:hidden sticky bottom-20 z-30 pt-2 pb-1">
              <button
                type="button"
                onClick={() => setMobileTab('pad')}
                className="w-full py-3 px-4 bg-[#155ea3] hover:bg-[#0f3d6b] text-white font-bold text-xs rounded-xl shadow-lg flex items-center justify-between transition cursor-pointer active:scale-98"
              >
                <span className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-white text-[#155ea3] flex items-center justify-center font-bold text-[11px]">
                    {prescriptionItems.length}
                  </span>
                  <span>Obat di Lembar Resep</span>
                </span>
                <span className="flex items-center gap-1 font-semibold">
                  Buka Lembar Pembelian →
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Right Column: Prescription Pad */}
        <div className={`lg:col-span-7 space-y-3 ${mobileTab === 'pad' ? 'block' : 'hidden lg:block'}`}>
          {/* Mobile Back Button */}
          <div className="lg:hidden pb-1">
            <button
              type="button"
              onClick={() => setMobileTab('catalog')}
              className="w-full py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <span>← Tambah Obat Lain (Katalog)</span>
            </button>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-xs">
            {/* Pad Type Switcher (Standard vs Racikan) */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPrescriptionType('standard')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                    prescriptionType === 'standard'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Penjualan Obat Jadi ({prescriptionItems.length})
                </button>
                <button
                  type="button"
                  onClick={() => setPrescriptionType('racikan')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                    prescriptionType === 'racikan'
                      ? 'bg-purple-900 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Racikan Apotek
                </button>
              </div>

              <span className="text-[11px] font-mono text-slate-400">
                Kode: APT-{new Date().getFullYear()}
              </span>
            </div>

            {/* Racikan Configurator */}
            {prescriptionType === 'racikan' && (
              <div className="p-3.5 bg-purple-50/70 rounded-xl border border-purple-200 space-y-2.5 text-xs">
                <div className="flex items-center justify-between pb-1.5 border-b border-purple-100">
                  <span className="font-bold text-purple-900 uppercase tracking-wide">
                    Formula Racikan Apotek
                  </span>
                  <span className="text-[10px] text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full font-semibold">
                    Puyer / Salep / Campuran
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-8">
                    <label className="text-slate-600 block mb-1 font-medium">Nama Formula Racikan:</label>
                    <input
                      type="text"
                      value={racikanName}
                      onChange={(e) => setRacikanName(e.target.value)}
                      placeholder="Contoh: Puyer Flu & Batuk Dewasa"
                      className="w-full bg-white border border-purple-200 rounded-lg px-2.5 py-1.5 text-slate-900 font-semibold focus:outline-hidden focus:border-purple-500"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="text-slate-600 block mb-1 font-medium">Jumlah Bungkus / Wadah:</label>
                    <input
                      type="number"
                      min="1"
                      value={racikanQty}
                      onChange={(e) => setRacikanQty(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full bg-white border border-purple-200 rounded-lg px-2.5 py-1.5 font-bold text-center text-purple-900 focus:outline-hidden focus:border-purple-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-slate-600 block mb-1 font-medium">Aturan Pakai Racikan (Signa):</label>
                  <input
                    type="text"
                    value={racikanSigna}
                    onChange={(e) => setRacikanSigna(e.target.value)}
                    placeholder="Contoh: 3 x 1 Bungkus Sesudah Makan"
                    className="w-full bg-white border border-purple-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-hidden focus:border-purple-500"
                  />
                </div>
              </div>
            )}

            {/* List of Items */}
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                <span>Daftar Obat Yang Dibeli:</span>
                <span className="font-semibold text-slate-700">{prescriptionItems.length} item</span>
              </div>

              {prescriptionItems.length === 0 ? (
                <div className="py-12 text-center text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-xs space-y-1">
                  <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-500 mx-auto flex items-center justify-center">
                    <Pill className="w-4 h-4" />
                  </div>
                  <p className="font-semibold text-slate-600 mt-2">Belum ada obat yang dipilih</p>
                  <p className="text-[11px] text-slate-400">Pilih obat dari katalog di sebelah kiri untuk melayani pembeli.</p>
                </div>
              ) : (
                prescriptionItems.map((item, idx) => (
                  <div key={idx} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 font-bold text-[10px] flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <span className="font-bold text-slate-900 text-xs sm:text-sm">{item.medicine_name}</span>
                        <span className="font-mono text-[10px] text-slate-400">({item.medicine_code})</span>
                        {prescriptionType === 'racikan' && (
                          <span className="px-1.5 py-0.2 bg-purple-100 text-purple-800 text-[10px] font-bold rounded">
                            Bahan Racikan
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="text-slate-400 hover:text-rose-600 font-semibold cursor-pointer p-1"
                        title="Hapus item"
                      >
                        ✕
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                      <div className="sm:col-span-4">
                        <label className="text-[10px] font-semibold text-slate-500 block mb-1">Satuan Pembelian:</label>
                        <select
                          value={item.unit_selected}
                          onChange={(e) => handleUnitChange(idx, e.target.value)}
                          className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-800 text-xs font-semibold focus:outline-hidden focus:border-[#155ea3]"
                        >
                          {item.availableUnits.map(u => (
                            <option key={u.unit_name} value={u.unit_name}>
                              {u.unit_name} {u.conversion_ratio > 1 ? `(${u.conversion_ratio} ${item.base_unit})` : ''}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-4">
                        <label className="text-[10px] font-semibold text-slate-500 block mb-1">Jumlah Dibeli:</label>
                        <div className="flex items-center bg-white border border-slate-300 rounded-lg overflow-hidden">
                          <button
                            type="button"
                            onClick={() => handleQtyChange(idx, -1)}
                            className="px-2.5 py-1.5 bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer font-bold"
                          >
                            -
                          </button>
                          <input
                            type="number"
                            min="1"
                            value={item.quantity_input}
                            onChange={(e) => {
                              const val = Math.max(1, Number(e.target.value) || 1);
                              const updated = [...prescriptionItems];
                              updated[idx] = {
                                ...item,
                                quantity_input: val,
                                quantity_base_unit: val * item.conversion_ratio
                              };
                              setPrescriptionItems(updated);
                            }}
                            className="w-full text-center py-1 text-xs font-bold focus:outline-hidden"
                          />
                          <button
                            type="button"
                            onClick={() => handleQtyChange(idx, 1)}
                            className="px-2.5 py-1.5 bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer font-bold"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      <div className="sm:col-span-4">
                        <label className="text-[10px] font-semibold text-slate-500 block mb-1">Konversi FEFO:</label>
                        <div className="bg-white border border-slate-200 px-2.5 py-1.5 rounded-lg text-slate-800 font-bold text-center">
                          {item.quantity_base_unit} {item.base_unit}
                        </div>
                      </div>
                    </div>

                    {prescriptionType !== 'racikan' && (
                      <div className="pt-1">
                        <label className="text-[10px] font-semibold text-slate-500 block mb-1">Aturan Pakai (Signa Etiket):</label>
                        <input
                          type="text"
                          value={item.dosage_instruction}
                          onChange={(e) => {
                            const updated = [...prescriptionItems];
                            updated[idx].dosage_instruction = e.target.value;
                            setPrescriptionItems(updated);
                          }}
                          className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-800 text-xs focus:outline-hidden focus:border-[#155ea3]"
                        />
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {OTC_SIGNA_PRESETS.slice(0, 4).map((opt, oIdx) => (
                            <button
                              key={oIdx}
                              type="button"
                              onClick={() => {
                                const updated = [...prescriptionItems];
                                updated[idx].dosage_instruction = opt;
                                setPrescriptionItems(updated);
                              }}
                              className="text-[10px] bg-white border border-slate-200 text-slate-600 rounded-md px-1.5 py-0.5 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Transaction Notes */}
            <div>
              <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                Catatan Layanan Apotek (Opsional):
              </label>
              <input
                type="text"
                value={walkinNotes}
                onChange={(e) => setWalkinNotes(e.target.value)}
                placeholder="Misal: Pembeli minta kemasan blister utuh / keluhan batuk 2 hari..."
                className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800 focus:outline-hidden focus:border-[#155ea3] focus:bg-white"
              />
            </div>

            {/* Action Buttons */}
            <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setPrescriptionItems([]);
                  setWalkinNotes('');
                }}
                disabled={prescriptionItems.length === 0}
                className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer py-2 px-3 rounded-lg hover:bg-slate-100 transition disabled:opacity-40"
              >
                Kosongkan Lembar
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {/* 1. Send to Queue (Pending) */}
                <button
                  type="button"
                  onClick={() => handleSubmit(false)}
                  disabled={submitting || prescriptionItems.length === 0}
                  className="flex-1 sm:flex-initial px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl transition cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5 active:scale-98"
                  title="Simpan resep ini ke antrean penyiapan farmasi"
                >
                  <Clock className="w-3.5 h-3.5 text-slate-500" />
                  <span>Simpan ke Antrean</span>
                </button>

                {/* 2. Direct Dispense & Selesai (Completed with FEFO stock deduction) */}
                <button
                  type="button"
                  onClick={() => handleSubmit(true)}
                  disabled={submitting || prescriptionItems.length === 0}
                  className="flex-1 sm:flex-initial px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5 active:scale-98"
                  title="Langsung selesaikan penjualan, potong stok FEFO, dan cetak etiket"
                >
                  <Zap className="w-3.5 h-3.5 fill-current" />
                  <span>{submitting ? 'Memproses...' : 'Selesaikan & Serahkan Langsung'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Etiket Modal */}
      <EtiketModal
        isOpen={etiketOpen}
        onClose={() => setEtiketOpen(false)}
        etiketData={etiketData}
      />
    </div>
  );
}
