import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Pill,
  ClipboardList,
  Printer,
  PackageCheck,
  ShieldCheck,
  Store,
  ArrowLeft,
  ArrowRight
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/useAuth';
import { useSocket } from '../../context/useSocket';
import EtiketModal from './EtiketModal';
import FeedbackBanner from '../ui/FeedbackBanner';
import MedicineCatalogPicker from '../clinical/MedicineCatalogPicker';
import PrescriptionItemCard from '../clinical/PrescriptionItemCard';
import { usePrescriptionCart } from '../../hooks/usePrescriptionCart';
import { getCurrentLocalDateString } from '../../utils/dateUtils';
import { formatRupiah } from '../../utils/brandConfig';

const OTC_SIGNA_PRESETS = [
  '3 x 1 Tablet Sesudah Makan',
  '2 x 1 Tablet Sesudah Makan',
  '1 x 1 Tablet Malam Hari',
  'Bila Demam / Nyeri (PRN)'
];

const NO_CONTRAINDICATION = () => false;

export default function OtcPrescriptionView({
  onNavigateToQueue,
  medicines: propMedicines,
  loadingMedicines
}) {
  const { currentUser } = useAuth();
  const { socket } = useSocket();
  const hasParentMedicines = Array.isArray(propMedicines);

  const [walkinNotes, setWalkinNotes] = useState('');

  const [localMedicines, setLocalMedicines] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [localLoadingMeds, setLocalLoadingMeds] = useState(!hasParentMedicines);

  const medicines = hasParentMedicines ? propMedicines : localMedicines;
  const loadingMeds = hasParentMedicines ? Boolean(loadingMedicines) : localLoadingMeds;

  const [mobileTab, setMobileTab] = useState('catalog');

  const cart = usePrescriptionCart('3 x 1 Tablet Sesudah Makan');

  const [submitting, setSubmitting] = useState(false);
  const [actionSuccess, setActionSuccess] = useState(null);
  const [actionError, setActionError] = useState(null);

  const [etiketOpen, setEtiketOpen] = useState(false);
  const [etiketData, setEtiketData] = useState(null);
  const successTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (successTimerRef.current) clearTimeout(successTimerRef.current);
    };
  }, []);

  const fetchMedicines = useCallback(async () => {
    const res = await api.getMedicines();
    return Array.isArray(res.data) ? res.data : [];
  }, []);

  useEffect(() => {
    if (hasParentMedicines) return undefined;
    let active = true;
    fetchMedicines()
      .then((meds) => {
        if (!active) return;
        setLocalMedicines(meds);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLocalLoadingMeds(false);
      });

    return () => {
      active = false;
    };
  }, [hasParentMedicines, fetchMedicines]);

  useEffect(() => {
    if (hasParentMedicines || !socket) return undefined;
    let active = true;
    const handleStockUpdated = () => {
      fetchMedicines()
        .then((meds) => {
          if (active) setLocalMedicines(meds);
        })
        .catch(() => {});
    };
    socket.on('stock:updated', handleStockUpdated);
    return () => {
      active = false;
      socket.off('stock:updated', handleStockUpdated);
    };
  }, [hasParentMedicines, socket, fetchMedicines]);

  const handleAddMedicine = (med) => {
    setActionError(null);
    cart.addMedicine(med, {
      isContraindicated: false,
      onError: (msg) => setActionError(msg)
    });
  };

  const handleSubmit = async (directDispense = false) => {
    if (cart.items.length === 0) {
      setActionError('Pilih minimal 1 obat untuk transaksi pembelian umum.');
      return;
    }

    setSubmitting(true);
    setActionError(null);

    try {
      const notesCombined = walkinNotes.trim()
        ? `[PEMBELIAN UMUM] ${walkinNotes.trim()}`
        : '[PEMBELIAN UMUM]';

      const payload = {
        prescription_type: 'otc',
        direct_dispense: directDispense,
        patient_name: 'Pembeli Umum',
        notes: notesCombined,
        items: cart.items.map((item) => ({
          medicine_id: item.medicine_id,
          unit_selected: item.unit_selected,
          quantity_input: item.quantity_input,
          dosage_instruction: item.dosage_instruction,
          notes: item.notes
        }))
      };

      const res = await api.createPrescription(payload);
      const created = res.data;
      if (successTimerRef.current) {
        clearTimeout(successTimerRef.current);
        successTimerRef.current = null;
      }

      if (directDispense && res.dispensed) {
        setActionError(null);
        setActionSuccess(
          `Transaksi ${created.prescription_code} (Pembeli Umum) berhasil! Obat langsung diserahkan & stok terpotong FEFO.`
        );
        try {
          const etiketRes = await api.getEtiketData(created.id);
          setEtiketData(etiketRes.data);
        } catch {
          // Receipt fetch is best-effort
        }
        // Keep banner open while Cetak Struk is ready so the pharmacist never loses the print action
      } else if (directDispense && !res.dispensed) {
        setEtiketData(null);
        setActionSuccess(null);
        const warningDetail = Array.isArray(res.warnings) && res.warnings.length > 0
          ? res.warnings.join(' ')
          : res.message;
        setActionError(
          `Penyerahan langsung untuk ${created.prescription_code} GAGAL (stok tidak terpotong FEFO). ${warningDetail || 'Periksa stok dan selesaikan lewat Antrean Farmasi.'}`
        );
      } else {
        setEtiketData(null);
        setActionSuccess(
          `Transaksi ${created.prescription_code} (Pembeli Umum) berhasil masuk antrean farmasi.`
        );
        successTimerRef.current = setTimeout(() => {
          setActionSuccess(null);
          successTimerRef.current = null;
        }, 7000);
      }

      cart.resetCart();
      setWalkinNotes('');
      setMobileTab('catalog');
    } catch (err) {
      setActionError(err.message || 'Gagal memproses transaksi pembelian umum.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredMeds = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return medicines.filter((m) => {
      const matchSearch =
        m.name.toLowerCase().includes(q) ||
        m.code.toLowerCase().includes(q) ||
        (m.rack_location && m.rack_location.toLowerCase().includes(q));
      const matchCat =
        selectedCategory === 'Semua' ||
        m.category?.toLowerCase() === selectedCategory.toLowerCase();
      return matchSearch && matchCat;
    });
  }, [medicines, searchQuery, selectedCategory]);

  const priceByMedId = useMemo(
    () => new Map(medicines.map((m) => [m.id, Number(m.sell_price) || 0])),
    [medicines]
  );

  const { totalSellPrice, hasUnpricedItems } = useMemo(() => {
    let total = 0;
    let hasUnpriced = false;
    for (const item of cart.items) {
      const unitPrice = priceByMedId.has(item.medicine_id)
        ? priceByMedId.get(item.medicine_id)
        : Number(item.sell_price) || 0;
      if (unitPrice <= 0) hasUnpriced = true;
      total += unitPrice * (Number(item.quantity_base_unit) || 0);
    }
    return { totalSellPrice: total, hasUnpricedItems: hasUnpriced };
  }, [cart.items, priceByMedId]);

  return (
    <div className="space-y-3 sm:space-y-4 font-sans pb-8">
      {/* Slim Mobile OTC Status Strip (< lg) */}
      <div className="lg:hidden bg-white rounded-xl border border-slate-200 px-3 py-2 shadow-2xs flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#e8f2fc] text-[#155ea3] flex items-center justify-center shrink-0">
            <Store className="w-3.5 h-3.5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex items-center gap-1.5">
            <span className="text-xs font-bold text-[#0f3d6b] truncate">Pembeli Umum</span>
            <span className="text-[11px] text-slate-500 truncate">· Tanpa RM</span>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full shrink-0">
          <ShieldCheck className="w-3 h-3 text-slate-500" aria-hidden="true" />
          <span>FEFO</span>
        </span>
      </div>

      {/* Desktop Full OTC Banner (>= lg) */}
      <div className="hidden lg:flex bg-white rounded-2xl border border-slate-200 px-5 py-4 shadow-2xs items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 border border-slate-200 flex items-center justify-center shrink-0">
            <Store className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-bold text-[#0f3d6b]">
                Pembelian Umum Apotek
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold">
                Pembeli Umum
              </span>
            </div>
          </div>
        </div>

        <div className="inline-flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-700 shrink-0">
          <ShieldCheck className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
          <span className="font-semibold text-slate-900">
            {currentUser?.name || 'Apoteker Penanggung Jawab'}
          </span>
          {currentUser?.sip_number && (
            <>
              <span className="text-slate-500" aria-hidden="true">·</span>
              <span className="font-mono text-slate-600">{currentUser.sip_number}</span>
            </>
          )}
        </div>
      </div>

      {/* Feedback Alerts */}
      <FeedbackBanner
        type="success"
        message={actionSuccess}
        onDismiss={() => setActionSuccess(null)}
        actions={
          actionSuccess ? (
            <>
              {etiketData && (
                <button
                  type="button"
                  onClick={() => setEtiketOpen(true)}
                  className="min-h-[34px] px-3 py-1 bg-[#155ea3] hover:bg-[#0f3d6b] text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Cetak Struk</span>
                </button>
              )}
              {onNavigateToQueue && (
                <button
                  type="button"
                  onClick={onNavigateToQueue}
                  className="min-h-[34px] px-3 py-1 bg-white border border-emerald-300 text-emerald-900 hover:bg-emerald-100 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1 transition"
                >
                  <span>Lihat di Antrean Farmasi</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </>
          ) : null
        }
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
          aria-pressed={mobileTab === 'catalog'}
          onClick={() => setMobileTab('catalog')}
          className={`min-h-[42px] px-2 py-2 text-center rounded-lg transition-[background-color,color,transform] duration-150 active:scale-[0.98] cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
            mobileTab === 'catalog'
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
          aria-pressed={mobileTab === 'pad'}
          onClick={() => setMobileTab('pad')}
          className={`min-h-[42px] px-2 py-2 text-center rounded-lg transition-[background-color,color,transform] duration-150 active:scale-[0.98] cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
            mobileTab === 'pad'
              ? 'bg-[#155ea3] text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ClipboardList className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="sm:hidden">Keranjang</span>
          <span className="hidden sm:inline">Lembar Pembelian</span>
          {cart.items.length > 0 && (
            <span
              className={`px-1.5 py-0.5 text-[11px] rounded-full font-bold tabular-nums ${
                mobileTab === 'pad' ? 'bg-white text-[#155ea3]' : 'bg-[#155ea3] text-white'
              }`}
            >
              {cart.items.length}
            </span>
          )}
        </button>
      </div>

      {/* Main Workstation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
        <div className={`lg:col-span-5 ${mobileTab === 'catalog' ? 'block' : 'hidden lg:block'}`}>
          <MedicineCatalogPicker
            title="Pilih Sediaan Obat Apotek"
            medicines={filteredMeds}
            loading={loadingMeds}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedCategory={selectedCategory}
            onCategoryChange={setSelectedCategory}
            selectedItems={cart.items}
            isContraindicated={NO_CONTRAINDICATION}
            onAddMedicine={handleAddMedicine}
            addLabel="+ Masukkan"
            addedLabel="+ Tambah Lagi"
            showPrice
          />

          {mobileTab === 'catalog' && cart.items.length > 0 && (
            <div className="lg:hidden sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 pt-2">
              <button
                type="button"
                onClick={() => setMobileTab('pad')}
                className="w-full min-h-[48px] py-2.5 px-4 bg-[#155ea3] hover:bg-[#0f3d6b] text-white font-semibold text-sm rounded-2xl shadow-lg flex items-center justify-between transition-[background-color,transform] duration-150 active:scale-[0.98] cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-white text-[#155ea3] flex items-center justify-center font-bold text-xs tabular-nums">
                    {cart.items.length}
                  </span>
                  <span>Obat di Keranjang</span>
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  {totalSellPrice > 0 && (
                    <span className="font-bold">{formatRupiah(totalSellPrice)}</span>
                  )}
                  <span>Lanjut</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Right Column: Standard OTC Purchase Pad */}
        <div className={`lg:col-span-7 space-y-3 ${mobileTab === 'pad' ? 'block' : 'hidden lg:block'}`}>
          <div className="lg:hidden">
            <button
              type="button"
              onClick={() => setMobileTab('catalog')}
              className="w-full min-h-[42px] py-2 px-3 bg-white hover:bg-slate-50 border border-slate-200 shadow-2xs text-[#0f3d6b] rounded-xl text-sm font-semibold transition-[background-color,transform] duration-150 active:scale-[0.98] cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Tambah Obat Lain (Katalog)</span>
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <Pill className="w-4 h-4 text-[#155ea3] shrink-0" aria-hidden="true" />
                <h3 className="font-bold text-sm text-[#0f3d6b]">
                  Lembar Pembelian Obat ({cart.items.length})
                </h3>
              </div>

              <span className="text-xs font-mono text-slate-600 tabular-nums">
                Pembeli Umum · APT-{getCurrentLocalDateString().slice(0, 4)}
              </span>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-600 font-semibold">
                <span>Daftar Obat yang Dibeli</span>
                <span className="text-slate-800 tabular-nums">{cart.items.length} item</span>
              </div>

              {cart.items.length === 0 ? (
                <div className="py-10 px-4 text-center text-slate-600 bg-slate-50 rounded-xl border border-dashed border-slate-300 space-y-1.5">
                  <div className="w-9 h-9 rounded-full bg-slate-200 text-slate-600 mx-auto flex items-center justify-center">
                    <Pill className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <p className="font-semibold text-slate-800 text-sm">Belum ada obat yang dipilih</p>
                  <p className="text-xs text-slate-600">
                    Pilih obat dari katalog di sebelah kiri untuk transaksi Pembeli Umum.
                  </p>
                </div>
              ) : (
                cart.items.map((item, idx) => (
                  <PrescriptionItemCard
                    key={`${item.medicine_id}-${idx}`}
                    item={item}
                    index={idx}
                    unitLabel="Satuan Pembelian"
                    qtyLabel="Jumlah Dibeli"
                    conversionLabel="Konversi FEFO"
                    signaLabel="Aturan Pakai"
                    signaPresets={OTC_SIGNA_PRESETS}
                    showPrice
                    unitSellPrice={
                      priceByMedId.has(item.medicine_id)
                        ? priceByMedId.get(item.medicine_id)
                        : item.sell_price
                    }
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
              <label htmlFor="otc-notes" className="text-xs font-semibold text-slate-700 block mb-1">
                Catatan Layanan Apotek (Opsional)
              </label>
              <input
                id="otc-notes"
                type="text"
                value={walkinNotes}
                onChange={(e) => setWalkinNotes(e.target.value)}
                placeholder="Misal: Kemasan blister utuh / minum setelah makan..."
                className="w-full min-h-[40px] text-sm bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 placeholder:text-slate-500 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
              />
            </div>

            {cart.items.length > 0 && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-slate-700 block">
                    Total Harga Obat
                  </span>
                  {hasUnpricedItems && totalSellPrice > 0 && (
                    <span className="text-[11px] text-slate-500">
                      Sebagian obat belum diatur harganya
                    </span>
                  )}
                </div>
                <span className="text-base font-bold text-[#0f3d6b] tabular-nums">
                  {totalSellPrice > 0 ? formatRupiah(totalSellPrice) : 'Belum diatur'}
                </span>
              </div>
            )}

            <div className="pt-3 border-t border-slate-200 flex flex-col-reverse sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => {
                  cart.resetCart();
                  setWalkinNotes('');
                }}
                disabled={cart.items.length === 0 && !walkinNotes}
                className="w-full sm:w-auto min-h-[42px] sm:min-h-[40px] text-sm font-semibold text-slate-700 hover:text-slate-900 cursor-pointer py-2 px-3 rounded-xl hover:bg-slate-100 transition-colors disabled:opacity-40 whitespace-nowrap text-center"
              >
                Kosongkan
              </button>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => handleSubmit(false)}
                  disabled={submitting || cart.items.length === 0}
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-[42px] px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-semibold text-sm rounded-xl transition-[background-color,transform] duration-150 active:scale-[0.98] cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                  title="Simpan transaksi ke antrean penyiapan farmasi"
                >
                  <ClipboardList className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
                  <span>Simpan ke Antrean</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSubmit(true)}
                  disabled={submitting || cart.items.length === 0}
                  className="w-full sm:w-auto min-h-[46px] sm:min-h-[42px] px-4 py-2 bg-[#155ea3] hover:bg-[#0f3d6b] text-white font-semibold text-sm rounded-xl shadow-xs transition-[background-color,transform] duration-150 active:scale-[0.98] cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                  title="Langsung selesaikan penjualan, potong stok FEFO, dan cetak struk obat"
                >
                  <PackageCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{submitting ? 'Memproses...' : 'Serahkan Langsung (FEFO)'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <EtiketModal
        isOpen={etiketOpen}
        onClose={() => setEtiketOpen(false)}
        etiketData={etiketData}
      />
    </div>
  );
}
